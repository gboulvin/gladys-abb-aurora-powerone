import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AuroraClient, buildRequest, crc16, parseResponse, readInverter } from '../src/aurora.js';
import { response, simulatedExchange } from './sim.js';

test('crc16 is the CRC-16/X-25 of the Aurora protocol', () => {
  // Standard check value of CRC-16/X-25 for "123456789".
  assert.equal(crc16(Buffer.from('123456789')), 0x906e);
});

test('buildRequest lays out address, command, parameters and a low-first CRC', () => {
  const frame = buildRequest(2, 60, [3, 0]);
  assert.equal(frame.length, 10);
  assert.deepEqual([...frame.subarray(0, 4)], [2, 60, 3, 0]);
  assert.equal(frame.readUInt16LE(8), crc16(frame.subarray(0, 8)));
});

test('parseResponse rejects a short frame, a bad CRC and a refused command', () => {
  assert.throws(() => parseResponse(Buffer.alloc(3)), /length/);
  const good = response(6, Buffer.alloc(4));
  const corrupted = Buffer.from(good);
  corrupted[3] ^= 0xff;
  assert.throws(() => parseResponse(corrupted), /CRC/);
  assert.throws(() => parseResponse(response(6, Buffer.alloc(4), 51)), /refused/);
  assert.equal(parseResponse(good).globalState, 6);
});

test('readInverter converts the raw values to W, V, A, °C and kWh', async () => {
  const reading = await readInverter(new AuroraClient(simulatedExchange(), 2));
  assert.deepEqual(reading, {
    state: 6,
    running: true,
    power: 1234.6,
    voltage: 231.4,
    current: 5.35,
    temperature: 41.3,
    dailyEnergy: 7.89,
    totalEnergy: 12345.678,
  });
});

test('a small negative power (standby consumption) is published as 0 W', async () => {
  const values = { ...(await import('./sim.js')).SIM_VALUES, 3: -1.5, state: 0 };
  const reading = await readInverter(new AuroraClient(simulatedExchange(values), 2));
  assert.equal(reading.power, 0);
  assert.equal(reading.running, false);
});
