// -----------------------------------------------------------------------------
// Aurora (Power-One / ABB) inverter protocol, spoken over a TCP gateway
// (RS485-to-Ethernet adapter) because the integration container has no access
// to a serial port.
//
// Frame layout (Aurora communication protocol):
//   request  (10 bytes): address, command, 6 parameter bytes, CRC (low, high)
//   response  (8 bytes): transmission state, global state, 4 data bytes, CRC
// The CRC is CRC-16/X-25 (poly 0x8408 reflected, init 0xFFFF, final
// complement), sent low byte first.
//
// The exchange with the wire is injected (`exchange(frame) => Promise<Buffer>`)
// so the tests drive a simulated inverter without any socket.
// -----------------------------------------------------------------------------

import net from 'node:net';

export const COMMANDS = { STATE: 59, MEASURE_DSP: 60, CUMULATED_ENERGY: 78 };

// DSP measure types (command 60).
export const MEASURES = {
  GRID_VOLTAGE: 1,
  GRID_CURRENT: 2,
  GRID_POWER: 3,
  INVERTER_TEMPERATURE: 21,
};

// Cumulated energy periods (command 78).
export const ENERGY_PERIODS = { TODAY: 0, TOTAL: 5 };

// Global state byte: 6 means the inverter is feeding the grid.
export const GLOBAL_STATE_RUNNING = 6;

const REQUEST_LENGTH = 10;
const RESPONSE_LENGTH = 8;

export function crc16(buffer) {
  let crc = 0xffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >> 1) ^ 0x8408 : crc >> 1;
    }
  }
  return ~crc & 0xffff;
}

export function buildRequest(address, command, params = []) {
  const frame = Buffer.alloc(REQUEST_LENGTH);
  frame[0] = address;
  frame[1] = command;
  params.slice(0, 6).forEach((value, index) => {
    frame[2 + index] = value;
  });
  frame.writeUInt16LE(crc16(frame.subarray(0, 8)), 8);
  return frame;
}

export function parseResponse(frame) {
  if (frame.length !== RESPONSE_LENGTH) {
    throw new Error(`Unexpected response length: ${frame.length} bytes`);
  }
  if (frame.readUInt16LE(6) !== crc16(frame.subarray(0, 6))) {
    throw new Error('Invalid CRC in the inverter response');
  }
  if (frame[0] !== 0) {
    throw new Error(`The inverter refused the command (transmission state ${frame[0]})`);
  }
  return { globalState: frame[1], data: frame.subarray(2, 6) };
}

export class AuroraClient {
  constructor(exchange, address) {
    this.exchange = exchange;
    this.address = address;
  }

  async request(command, params) {
    return parseResponse(await this.exchange(buildRequest(this.address, command, params)));
  }

  async globalState() {
    return (await this.request(COMMANDS.STATE)).globalState;
  }

  // Float32, big endian.
  async measure(type) {
    const { data } = await this.request(COMMANDS.MEASURE_DSP, [type, 0]);
    return data.readFloatBE(0);
  }

  // Watt-hours, unsigned 32 bits big endian.
  async cumulatedEnergy(period) {
    const { data } = await this.request(COMMANDS.CUMULATED_ENERGY, [period]);
    return data.readUInt32BE(0);
  }
}

const round = (value, digits) => Number(value.toFixed(digits));

/**
 * Read every value of the inverter in one session.
 * Resolves `{ state, running, power, voltage, current, temperature,
 * dailyEnergy, totalEnergy }` (W, V, A, °C, kWh).
 */
export async function readInverter(client) {
  const state = await client.globalState();
  const [power, voltage, current, temperature, daily, total] = [
    await client.measure(MEASURES.GRID_POWER),
    await client.measure(MEASURES.GRID_VOLTAGE),
    await client.measure(MEASURES.GRID_CURRENT),
    await client.measure(MEASURES.INVERTER_TEMPERATURE),
    await client.cumulatedEnergy(ENERGY_PERIODS.TODAY),
    await client.cumulatedEnergy(ENERGY_PERIODS.TOTAL),
  ];
  return {
    state,
    running: state === GLOBAL_STATE_RUNNING,
    power: round(Math.max(power, 0), 1),
    voltage: round(voltage, 1),
    current: round(current, 2),
    temperature: round(temperature, 1),
    dailyEnergy: round(daily / 1000, 3),
    totalEnergy: round(total / 1000, 3),
  };
}

/**
 * Open a TCP session on the RS485 gateway. Resolves `{ exchange, close }`.
 */
export function openTcpSession({ host, port, timeoutMs = 5000 }) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    socket.setTimeout(timeoutMs);
    socket.once('timeout', () => socket.destroy(new Error('Timeout talking to the gateway')));
    socket.once('error', reject);
    socket.once('connect', () => {
      socket.removeListener('error', reject);
      const exchange = (frame) =>
        new Promise((done, fail) => {
          let received = Buffer.alloc(0);
          const cleanup = () => {
            socket.removeListener('data', onData);
            socket.removeListener('error', onError);
            socket.removeListener('close', onClose);
          };
          const onData = (chunk) => {
            received = Buffer.concat([received, chunk]);
            if (received.length >= RESPONSE_LENGTH) {
              cleanup();
              done(received.subarray(0, RESPONSE_LENGTH));
            }
          };
          const onError = (err) => {
            cleanup();
            fail(err);
          };
          const onClose = () => {
            cleanup();
            fail(new Error('Gateway connection closed'));
          };
          socket.on('data', onData);
          socket.on('error', onError);
          socket.on('close', onClose);
          socket.write(frame);
        });
      resolve({ exchange, close: () => socket.destroy() });
    });
  });
}
