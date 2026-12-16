// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the action `key`;
// index.js registers each one with `gladys.onSceneAction`.
//
// Scene TRIGGERS are fired by the device when the status changes, see
// src/devices/inverter.js. Never fire a trigger as a consequence of a received
// action: a scene bound to it would loop through the integration.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { refreshInverter } from './devices/inverter.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read the inverter now instead of waiting for the next poll. A scene action
  // is never a condition: an unreachable inverter is reported by `online`.
  async refresh_inverter(gladys, { fields, config, deps }) {
    logger.info(`Scene action refresh_inverter <- ${fields.device ?? 'default device'}`);
    const result = await refreshInverter(gladys, config, deps);
    return {
      online: result.ok,
      power: result.ok ? result.reading.power : 0,
      daily_energy: result.ok ? result.reading.dailyEnergy : 0,
    };
  },
};
