# ABB Aurora PowerOne

Reads ABB Aurora / Power-One solar inverters over RS485: power, energy, temperature.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **ABB Aurora PowerOne** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Prerequisites

The integration talks to the inverter through an **RS485-to-Ethernet adapter** (TCP server mode) wired to the inverter's RS485 port and connected to your network. The container has no serial port, so a USB RS485 dongle is not supported. Set the adapter to 19200 baud, 8 data bits, no parity, 1 stop bit (the Aurora defaults).

## Configuration

Open the **Configuration** tab and fill in:

- **Gateway address** and **port** (often 8899 or 23) of the adapter;
- **Inverter RS485 address**, shown on the inverter display (2 by default);
- **Refresh interval**, in seconds (60 minimum).

Use the **Test the inverter connection** button to check the link.

## Usage

Add the **ABB Aurora inverter** device from the Discovery tab. It publishes the output power (W), grid voltage (V), grid current (A), energy of the day and total energy (kWh) and the inverter temperature (°C). One inverter is supported per integration.

At night the inverter sleeps and stops answering: this is normal. After two failed reads the integration marks it offline, and reads it again at sunrise.

## Scenes and dashboards

- Triggers: **Inverter offline** (provides the energy produced that day) and **Inverter back online** (provides the power).
- Scene action: **Read the inverter now** (outputs: answered, power, energy of the day).
- Widget **Solar inverter**: live power, energy of the day, temperature, status and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-abb-aurora-powerone/issues).
