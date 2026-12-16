// -----------------------------------------------------------------------------
// Device type: ABB Aurora / Power-One solar inverter, read over RS485 through
// a TCP gateway (see src/aurora.js).
//
// An inverter sleeps at night and then stops answering: that is normal, so a
// failed read never throws from the poll. It flips the status to "offline"
// (after two failures in a row) and fires the `inverter_offline` scene trigger.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { AuroraClient, openTcpSession, readInverter } from '../aurora.js';

const DEVICE_TYPE = 'aurora-inverter';
const logger = createLogger({ name: DEVICE_TYPE });

// The integration drives ONE inverter (the one behind the configured gateway).
// The Aurora protocol exposes the serial number only through a separate
// command, so a constant id keeps the device stable when the user changes the
// gateway address or the RS485 address.
const PLATFORM_DEVICE_ID = 'inverter';

export const INVERTER_ONLINE_TRIGGER = 'inverter_online';
export const INVERTER_OFFLINE_TRIGGER = 'inverter_offline';

const FAILURES_BEFORE_OFFLINE = 2;

export const FEATURE = {
  POWER: 'power',
  VOLTAGE: 'voltage',
  CURRENT: 'current',
  DAILY_ENERGY: 'daily-energy',
  TOTAL_ENERGY: 'total-energy',
  TEMPERATURE: 'temperature',
};

// What the integration knows about the inverter, shared with the scene
// actions and the widget. `status` is null until the first read.
export const inverterStatus = {
  status: null, // 'online' | 'offline'
  failures: 0,
  lastReading: null,
  lastReadAt: null,
  lastError: null,
};

export function resetInverterStatus() {
  Object.assign(inverterStatus, {
    status: null,
    failures: 0,
    lastReading: null,
    lastReadAt: null,
    lastError: null,
  });
}

function energyFeature(ids, key, name, category, type, unit, min, max, extra = {}) {
  return {
    name,
    external_id: ids.feature(key),
    category,
    type,
    unit,
    min,
    max,
    read_only: true,
    has_feedback: false,
    keep_history: true,
    ...extra,
  };
}

export const inverter = {
  key: DEVICE_TYPE,

  deviceExternalId(gladys) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).device;
  },

  buildDevice(gladys) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    const { ENERGY_SENSOR } = DEVICE_FEATURE_CATEGORIES;
    const sensor = DEVICE_FEATURE_TYPES.ENERGY_SENSOR;
    return {
      name: 'ABB Aurora inverter',
      external_id: ids.device,
      // The user's own interval is applied by createPoller (./index.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        energyFeature(
          ids,
          FEATURE.POWER,
          'Output power',
          ENERGY_SENSOR,
          sensor.POWER,
          DEVICE_FEATURE_UNITS.WATT,
          0,
          20000,
        ),
        energyFeature(
          ids,
          FEATURE.VOLTAGE,
          'Grid voltage',
          ENERGY_SENSOR,
          sensor.VOLTAGE,
          DEVICE_FEATURE_UNITS.VOLT,
          0,
          500,
        ),
        energyFeature(
          ids,
          FEATURE.CURRENT,
          'Grid current',
          ENERGY_SENSOR,
          sensor.CURRENT,
          DEVICE_FEATURE_UNITS.AMPERE,
          0,
          100,
        ),
        energyFeature(
          ids,
          FEATURE.DAILY_ENERGY,
          'Energy today',
          ENERGY_SENSOR,
          sensor.ENERGY,
          DEVICE_FEATURE_UNITS.KILOWATT_HOUR,
          0,
          1000,
        ),
        energyFeature(
          ids,
          FEATURE.TOTAL_ENERGY,
          'Total energy',
          ENERGY_SENSOR,
          sensor.ENERGY,
          DEVICE_FEATURE_UNITS.KILOWATT_HOUR,
          0,
          10000000,
        ),
        energyFeature(
          ids,
          FEATURE.TEMPERATURE,
          'Inverter temperature',
          DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
          DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
          DEVICE_FEATURE_UNITS.CELSIUS,
          -40,
          150,
        ),
      ],
    };
  },

  // Manifest actions (buttons of the Configuration screen).
  actions: {
    async test_connection(gladys, { config, deps }) {
      const reading = await readFromGateway(config, deps);
      return {
        en: `Inverter reached: ${reading.power} W now, ${reading.dailyEnergy} kWh today.`,
        fr: `Onduleur joint : ${reading.power} W actuellement, ${reading.dailyEnergy} kWh aujourd'hui.`,
        de: `Wechselrichter erreicht: aktuell ${reading.power} W, heute ${reading.dailyEnergy} kWh.`,
        es: `Inversor alcanzado: ${reading.power} W ahora, ${reading.dailyEnergy} kWh hoy.`,
      };
    },
  },

  sceneTriggers: [INVERTER_ONLINE_TRIGGER, INVERTER_OFFLINE_TRIGGER],

  async onPoll(gladys, config, deps) {
    await refreshInverter(gladys, config, deps);
  },
};

/**
 * Read the inverter through the gateway. Throws on any failure.
 * @param {object} config normalized config
 * @param {{ open?: Function }} [deps] `open` replaces the TCP session (tests)
 */
export async function readFromGateway(config, { open = openTcpSession } = {}) {
  if (!config.host) {
    throw new Error('The gateway host is not configured.');
  }
  const session = await open({ host: config.host, port: config.port });
  try {
    return await readInverter(new AuroraClient(session.exchange, config.inverter_address));
  } finally {
    session.close();
  }
}

/**
 * Read the inverter, publish the states and fire the status triggers.
 * Resolves `{ ok, reading, error }`: it never throws on a read failure.
 */
export async function refreshInverter(gladys, config, deps) {
  const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
  let reading;
  try {
    reading = await readFromGateway(config, deps);
  } catch (err) {
    return handleFailure(gladys, ids, err);
  }

  const previous = inverterStatus.status;
  Object.assign(inverterStatus, {
    status: 'online',
    failures: 0,
    lastReading: reading,
    lastReadAt: new Date().toISOString(),
    lastError: null,
  });
  await gladys.publishStates([
    { device_feature_external_id: ids.feature(FEATURE.POWER), state: reading.power },
    { device_feature_external_id: ids.feature(FEATURE.VOLTAGE), state: reading.voltage },
    { device_feature_external_id: ids.feature(FEATURE.CURRENT), state: reading.current },
    { device_feature_external_id: ids.feature(FEATURE.DAILY_ENERGY), state: reading.dailyEnergy },
    { device_feature_external_id: ids.feature(FEATURE.TOTAL_ENERGY), state: reading.totalEnergy },
    { device_feature_external_id: ids.feature(FEATURE.TEMPERATURE), state: reading.temperature },
  ]);
  // No event on the very first read: the integration just started.
  if (previous === 'offline') {
    await fireTrigger(gladys, INVERTER_ONLINE_TRIGGER, {
      device: ids.device,
      power: reading.power,
    });
  }
  return { ok: true, reading };
}

async function handleFailure(gladys, ids, err) {
  logger.warn(`Inverter read failed: ${err.message}`);
  inverterStatus.failures += 1;
  inverterStatus.lastError = err.message;
  if (inverterStatus.failures >= FAILURES_BEFORE_OFFLINE && inverterStatus.status !== 'offline') {
    const wasOnline = inverterStatus.status === 'online';
    inverterStatus.status = 'offline';
    if (wasOnline) {
      await fireTrigger(gladys, INVERTER_OFFLINE_TRIGGER, {
        device: ids.device,
        daily_energy: inverterStatus.lastReading?.dailyEnergy ?? 0,
      });
    }
  }
  return { ok: false, error: err.message };
}

async function fireTrigger(gladys, key, data) {
  try {
    await gladys.publishSceneEvent(key, data);
  } catch (err) {
    logger.error(`Scene event ${key} failed`, err);
  }
}
