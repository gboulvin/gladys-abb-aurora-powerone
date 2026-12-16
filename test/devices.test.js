import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import {
  INVERTER_OFFLINE_TRIGGER,
  INVERTER_ONLINE_TRIGGER,
  inverter,
  inverterStatus,
  readFromGateway,
  refreshInverter,
  resetInverterStatus,
} from '../src/devices/inverter.js';
import { simulatedOpen, unreachableOpen } from './sim.js';
import { normalizeConfig } from '../src/config.js';

const gladys = createFakeGladys();
const config = normalizeConfig();

test('every blueprint exposes the required shape', () => {
  for (const bp of DEVICE_BLUEPRINTS) {
    assert.equal(typeof bp.key, 'string', 'key must be a string');
    assert.equal(typeof bp.deviceExternalId, 'function', 'deviceExternalId must be a function');
    assert.equal(typeof bp.buildDevice, 'function', 'buildDevice must be a function');
  }
});

test('buildDiscoveredDevices returns one payload per blueprint', () => {
  const devices = buildDiscoveredDevices(gladys, config);
  assert.equal(devices.length, DEVICE_BLUEPRINTS.length);
  for (const device of devices) {
    assert.equal(typeof device.name, 'string');
    assert.ok(device.external_id, 'each device has an external_id');
    assert.ok(Array.isArray(device.features) && device.features.length > 0);
  }
});

test('Gladys accepts the discovery payload', async () => {
  // The SDK fake checks the payload like the host API does: external_id
  // prefix, known category/type/unit, poll_frequency... A refusal is a 400
  // for the WHOLE list, so no device would show up in the Discovery tab.
  // Since SDK 0.16.1 it also refuses a feature missing a column Gladys needs
  // to create it (see the next test).
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, config));
  assert.equal(fresh.fake.discoveredDevices.length, DEVICE_BLUEPRINTS.length);
});

test('every feature carries the columns Gladys needs to create it', () => {
  // Gladys stores these columns NOT NULL, without a default. The discovery
  // publication does not check them on every core: a missing one then fails
  // only when the user clicks "Add", with an HTTP 422 such as
  // "t_device_feature.min cannot be null". The SDK fake refuses it on
  // publication (previous test); this one names the faulty feature, and also
  // checks that min does not exceed max, which the fake leaves alone.
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name ?? feature.external_id}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min must be a finite number`);
      assert.ok(Number.isFinite(feature.max), `${where}: max must be a finite number`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('Gladys polls the inverter once a minute', () => {
  const device = inverter.buildDevice(gladys, config);
  assert.equal(device.should_poll, true);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
});

test('the poller reads a device at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const fresh = createFakeGladys();
  const pollDevice = createPoller({ open: simulatedOpen() });
  const device = { external_id: inverter.deviceExternalId(fresh) };
  const everyFiveMinutes = normalizeConfig({ host: 'gw', poll_frequency: 300 });
  resetInverterStatus();

  assert.equal(await pollDevice(fresh, device, everyFiveMinutes), true, 'the first poll reads');
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(
      await pollDevice(fresh, device, everyFiveMinutes),
      false,
      `skipped at ${minute} min`,
    );
  }
  // Gladys' tick may land a little early: the read is still due.
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await pollDevice(fresh, device, everyFiveMinutes), true, 'read again at 5 min');
});

test('the poller ignores an unknown device', async () => {
  const pollDevice = createPoller();
  assert.equal(await pollDevice(gladys, { external_id: 'does-not-exist' }, config), false);
});

test('findBlueprintByDevice routes an external_id back to the inverter', () => {
  const device = { external_id: inverter.deviceExternalId(gladys) };
  assert.equal(findBlueprintByDevice(gladys, device), inverter);
  assert.equal(findBlueprintByDevice(gladys, { external_id: 'nope' }), undefined);
});

test('a read publishes the six states and goes online without firing a trigger', async () => {
  resetInverterStatus();
  const fresh = createFakeGladys();
  const open = simulatedOpen();
  const cfg = normalizeConfig({ host: '10.0.0.9', port: 23, inverter_address: 4 });
  const result = await refreshInverter(fresh, cfg, { open });
  assert.equal(result.ok, true);
  assert.deepEqual(open.calls, [{ host: '10.0.0.9', port: 23 }]);
  const ids = fresh.externalIds('aurora-inverter', 'inverter');
  assert.equal(fresh.fake.lastState(ids.feature('power')), 1234.6);
  assert.equal(fresh.fake.lastState(ids.feature('daily-energy')), 7.89);
  assert.equal(fresh.fake.lastState(ids.feature('temperature')), 41.3);
  assert.equal(inverterStatus.status, 'online');
  assert.equal(fresh.fake.sceneEvents.length, 0, 'the first read fires nothing');
});

test('two failed reads put the inverter offline and fire inverter_offline once', async () => {
  resetInverterStatus();
  const fresh = createFakeGladys();
  await refreshInverter(fresh, normalizeConfig({ host: 'gw' }), { open: simulatedOpen() });

  const failing = { open: unreachableOpen() };
  const first = await refreshInverter(fresh, normalizeConfig({ host: 'gw' }), failing);
  assert.equal(first.ok, false);
  assert.equal(inverterStatus.status, 'online', 'one failure is tolerated');
  await refreshInverter(fresh, normalizeConfig({ host: 'gw' }), failing);
  await refreshInverter(fresh, normalizeConfig({ host: 'gw' }), failing);
  assert.equal(inverterStatus.status, 'offline');
  assert.equal(fresh.fake.sceneEvents.length, 1);
  assert.equal(fresh.fake.sceneEvents[0].key, INVERTER_OFFLINE_TRIGGER);
  assert.equal(fresh.fake.sceneEvents[0].data.daily_energy, 7.89);
});

test('the inverter answering again fires inverter_online with the power', async () => {
  resetInverterStatus();
  const fresh = createFakeGladys();
  const cfg = normalizeConfig({ host: 'gw' });
  await refreshInverter(fresh, cfg, { open: unreachableOpen() });
  await refreshInverter(fresh, cfg, { open: unreachableOpen() });
  assert.equal(inverterStatus.status, 'offline');
  assert.equal(fresh.fake.sceneEvents.length, 0, 'never online before: no offline event');

  await refreshInverter(fresh, cfg, { open: simulatedOpen() });
  assert.equal(fresh.fake.sceneEvents.length, 1);
  assert.equal(fresh.fake.sceneEvents[0].key, INVERTER_ONLINE_TRIGGER);
  assert.equal(fresh.fake.sceneEvents[0].data.power, 1234.6);
});

test('an unconfigured gateway is reported, never queried', async () => {
  await assert.rejects(readFromGateway(normalizeConfig()), /not configured/);
});

test('the test_connection action answers in the four languages', async () => {
  const message = await inverter.actions.test_connection(gladys, {
    config: normalizeConfig({ host: 'gw' }),
    deps: { open: simulatedOpen() },
  });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(message[lang], /1234\.6/);
  }
});

test('device external_ids are unique and every feature id is prefixed by its device', () => {
  const [device] = buildDiscoveredDevices(gladys, config);
  const ids = device.features.map((feature) => feature.external_id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(id.startsWith(device.external_id));
});
