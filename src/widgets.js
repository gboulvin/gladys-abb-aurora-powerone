// -----------------------------------------------------------------------------
// Dashboard widgets. The manifest `widgets` field declares the identity; at
// runtime the integration returns a declarative content that the core renders
// with its own theme and translations. Each WIDGETS entry exposes
// `get(gladys, { settings, language, units, config })` and optionally
// `action(gladys, { actionKey, params, settings, config })`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, inverter, inverterStatus, refreshInverter } from './devices/inverter.js';

const logger = createLogger({ name: 'widgets' });

export const INVERTER_STATUS_WIDGET = 'inverter_status';

const ACTIONS = { REFRESH: 'refresh' };

const STATUS_LABELS = {
  online: {
    value: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
    color: WIDGET_COLORS.SUCCESS,
  },
  offline: {
    value: {
      en: 'Offline (asleep?)',
      fr: 'Hors ligne (en veille ?)',
      de: 'Offline (im Schlafmodus?)',
      es: 'Sin conexión (¿dormido?)',
    },
    color: WIDGET_COLORS.WARNING,
  },
  unknown: {
    value: {
      en: 'Not read yet',
      fr: 'Pas encore lu',
      de: 'Noch nicht gelesen',
      es: 'Aún sin leer',
    },
    color: WIDGET_COLORS.NEUTRAL,
  },
};

function featureId(gladys, key) {
  return gladys.externalIds(inverter.key, 'inverter').feature(key);
}

export const WIDGETS = {
  [INVERTER_STATUS_WIDGET]: {
    async get(gladys) {
      logger.debug(`onWidgetGet <- ${INVERTER_STATUS_WIDGET}`);
      const { value, color } = STATUS_LABELS[inverterStatus.status ?? 'unknown'];
      return {
        ttl_seconds: 120,
        components: [
          // Device-bound tiles follow the published states live.
          {
            type: 'value',
            label: { en: 'Power', fr: 'Puissance', de: 'Leistung', es: 'Potencia' },
            icon: 'zap',
            device_feature: featureId(gladys, FEATURE.POWER),
          },
          {
            type: 'value',
            label: {
              en: 'Energy today',
              fr: "Énergie aujourd'hui",
              de: 'Energie heute',
              es: 'Energía hoy',
            },
            icon: 'sun',
            device_feature: featureId(gladys, FEATURE.DAILY_ENERGY),
          },
          {
            type: 'value',
            label: { en: 'Temperature', fr: 'Température', de: 'Temperatur', es: 'Temperatura' },
            icon: 'thermometer',
            device_feature: featureId(gladys, FEATURE.TEMPERATURE),
          },
          {
            type: 'status',
            items: [
              {
                label: { en: 'Inverter', fr: 'Onduleur', de: 'Wechselrichter', es: 'Inversor' },
                icon: 'activity',
                value,
                color,
              },
            ],
          },
          {
            type: 'button',
            label: {
              en: 'Refresh now',
              fr: 'Actualiser',
              de: 'Jetzt aktualisieren',
              es: 'Actualizar ahora',
            },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(gladys, { actionKey, config, deps }) {
      logger.info(`onWidgetAction <- ${INVERTER_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        const result = await refreshInverter(gladys, config, deps);
        return result.ok
          ? {
              en: `Updated: ${result.reading.power} W`,
              fr: `Actualisé : ${result.reading.power} W`,
              de: `Aktualisiert: ${result.reading.power} W`,
              es: `Actualizado: ${result.reading.power} W`,
            }
          : {
              en: 'The inverter does not answer (asleep at night?).',
              fr: "L'onduleur ne répond pas (en veille la nuit ?).",
              de: 'Der Wechselrichter antwortet nicht (nachts im Schlafmodus?).',
              es: 'El inversor no responde (¿dormido por la noche?).',
            };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Ask the core to re-pull every widget now instead of waiting for the TTL.
 * The nudges are fire-and-forget: call it after every (re)connection too.
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
