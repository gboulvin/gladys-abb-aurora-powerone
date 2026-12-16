// Simulated Aurora inverter: a replacement for the TCP session, so the tests
// never open a socket. Not a test file (it only exports helpers).
import { COMMANDS, crc16, MEASURES } from '../src/aurora.js';

export const SIM_VALUES = {
  state: 6,
  [MEASURES.GRID_POWER]: 1234.56,
  [MEASURES.GRID_VOLTAGE]: 231.4,
  [MEASURES.GRID_CURRENT]: 5.35,
  [MEASURES.INVERTER_TEMPERATURE]: 41.25,
  daily: 7890,
  total: 12345678,
};

export function response(globalState, data, transmission = 0) {
  const frame = Buffer.alloc(8);
  frame[0] = transmission;
  frame[1] = globalState;
  data.copy(frame, 2);
  frame.writeUInt16LE(crc16(frame.subarray(0, 6)), 6);
  return frame;
}

const float = (value) => {
  const data = Buffer.alloc(4);
  data.writeFloatBE(value);
  return data;
};
const uint = (value) => {
  const data = Buffer.alloc(4);
  data.writeUInt32BE(value);
  return data;
};

export function simulatedExchange(values = SIM_VALUES) {
  return async (frame) => {
    assertValid(frame);
    const [, command, p1] = frame;
    if (command === COMMANDS.STATE) return response(values.state, Buffer.alloc(4));
    if (command === COMMANDS.MEASURE_DSP) return response(values.state, float(values[p1]));
    if (command === COMMANDS.CUMULATED_ENERGY) {
      return response(values.state, uint(p1 === 0 ? values.daily : values.total));
    }
    return response(0, Buffer.alloc(4), 255);
  };
}

function assertValid(frame) {
  if (frame.length !== 10 || frame.readUInt16LE(8) !== crc16(frame.subarray(0, 8))) {
    throw new Error('the client sent an invalid frame');
  }
}

/** A session opener for the `deps` of the integration. `calls` records them. */
export function simulatedOpen(exchange = simulatedExchange()) {
  const calls = [];
  const open = async (options) => {
    calls.push(options);
    return { exchange, close() {} };
  };
  open.calls = calls;
  return open;
}

export function unreachableOpen() {
  return async () => {
    throw new Error('connect ECONNREFUSED');
  };
}
