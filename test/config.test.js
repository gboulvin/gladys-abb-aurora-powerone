import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and trims the host', () => {
  const config = normalizeConfig({ host: ' 192.168.1.50 ', port: 23, inverter_address: 5 });
  assert.equal(config.host, '192.168.1.50');
  assert.equal(config.port, 23);
  assert.equal(config.inverter_address, 5);
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  const config = normalizeConfig({ port: '8899', inverter_address: '3', poll_frequency: '600' });
  assert.equal(config.port, 8899);
  assert.equal(config.inverter_address, 3);
  assert.equal(config.poll_frequency, 600);
});

test('normalizeConfig falls back to the default for an empty or invalid number', () => {
  const config = normalizeConfig({ port: '', poll_frequency: 'abc' });
  assert.equal(config.port, DEFAULT_CONFIG.port);
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
});
