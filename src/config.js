// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides the defaults and normalizes the
// received object so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  host: '',
  port: 8899,
  inverter_address: 2,
  // Seconds between two reads. Gladys polls at most once a minute: slower
  // intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
};

const numberOr = (value, fallback) => {
  const parsed = Number(value);
  return value === undefined || value === null || value === '' || Number.isNaN(parsed)
    ? fallback
    : parsed;
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    host: String(raw.host ?? DEFAULT_CONFIG.host).trim(),
    port: numberOr(raw.port, DEFAULT_CONFIG.port),
    inverter_address: numberOr(raw.inverter_address, DEFAULT_CONFIG.inverter_address),
    poll_frequency: numberOr(raw.poll_frequency, DEFAULT_CONFIG.poll_frequency),
  };
}
