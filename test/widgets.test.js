import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { inverterStatus, resetInverterStatus } from '../src/devices/inverter.js';
import { INVERTER_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { simulatedOpen, unreachableOpen } from './sim.js';

const gladys = createFakeGladys();
const config = normalizeConfig({ host: 'gw' });
const widget = WIDGETS[INVERTER_STATUS_WIDGET];

const getContent = () =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });
const statusOf = (content) => content.components.find((c) => c.type === 'status').items[0];

test('the inverter_status content is rendered exactly as sent, in every status', async () => {
  for (const status of [null, 'online', 'offline']) {
    resetInverterStatus();
    inverterStatus.status = status;
    assert.deepEqual(validateWidgetContent(await getContent()), [], `status ${status}`);
  }
});

test('the status row follows the inverter status', async () => {
  resetInverterStatus();
  assert.equal(statusOf(await getContent()).color, 'neutral');
  inverterStatus.status = 'online';
  assert.equal(statusOf(await getContent()).color, 'success');
  inverterStatus.status = 'offline';
  assert.equal(statusOf(await getContent()).color, 'warning');
});

test('the live tiles reference features the integration publishes', async () => {
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((device) =>
      device.features.map((feature) => feature.external_id),
    ),
  );
  const liveTiles = (await getContent()).components.filter((c) => c.device_feature);
  assert.ok(liveTiles.length >= 3);
  for (const tile of liveTiles) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('the refresh button reads the inverter and answers a short toast in 4 languages', async () => {
  resetInverterStatus();
  const buttons = (await getContent()).components.filter((c) => c.type === 'button' && c.action);
  assert.equal(buttons.length, 1);
  for (const open of [simulatedOpen(), unreachableOpen()]) {
    const message = await widget.action(gladys, {
      actionKey: buttons[0].action.key,
      params: {},
      settings: {},
      config,
      deps: { open },
    });
    for (const lang of ['en', 'fr', 'de', 'es']) {
      assert.ok(message[lang] && message[lang].length <= 200, `toast ${lang}`);
    }
  }
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
