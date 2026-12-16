import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { resetInverterStatus } from '../src/devices/inverter.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { simulatedOpen, unreachableOpen } from './sim.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ host: 'gw' });
const declared = manifest.scene_actions
  .find((action) => action.key === 'refresh_inverter')
  .outputs.map((output) => output.key);

test('refresh_inverter reads the inverter and returns only declared outputs', async () => {
  resetInverterStatus();
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.refresh_inverter(gladys, {
    fields: {},
    config,
    deps: { open: simulatedOpen() },
  });
  assert.deepEqual(outputs, { online: true, power: 1234.6, daily_energy: 7.89 });
  for (const key of Object.keys(outputs)) {
    assert.ok(declared.includes(key), `output "${key}" is not declared`);
  }
  assert.equal(gladys.fake.states.length, 6, 'the states are published too');
});

test('refresh_inverter reports an unreachable inverter through its output, not an error', async () => {
  resetInverterStatus();
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.refresh_inverter(gladys, {
    fields: {},
    config,
    deps: { open: unreachableOpen() },
  });
  assert.deepEqual(outputs, { online: false, power: 0, daily_energy: 0 });
});

test('inverter triggers only carry keys the manifest declares', async () => {
  const { refreshInverter } = await import('../src/devices/inverter.js');
  resetInverterStatus();
  const gladys = createFakeGladys();
  await refreshInverter(gladys, config, { open: simulatedOpen() });
  for (let i = 0; i < 2; i += 1) {
    await refreshInverter(gladys, config, { open: unreachableOpen() });
  }
  await refreshInverter(gladys, config, { open: simulatedOpen() });
  assert.equal(gladys.fake.sceneEvents.length, 2);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((entry) => entry.key === key);
    const keys = [...trigger.fields, ...trigger.variables].map((entry) => entry.key);
    for (const [name, value] of Object.entries(data)) {
      assert.ok(keys.includes(name), `${key}: data.${name} would be dropped by the core`);
      assert.ok(typeof value !== 'object');
    }
  }
});
