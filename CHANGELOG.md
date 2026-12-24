# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-16

### Added

- ABB Aurora / Power-One inverter support over an RS485-to-Ethernet gateway (local TCP): output power, grid voltage and current, energy of the day, total energy and temperature.
- Scene triggers `inverter_offline` and `inverter_online`, scene action `refresh_inverter`, dashboard widget `inverter_status`, and a "Test the inverter connection" button.
- Manifest texts and documentation in English, French, German and Spanish; new cover image.

### Changed

- The SDK `@gladysassistant/integration-sdk` is at its latest version (0.16.1), no bump was needed.

### Removed

- The template demo devices, the Open-Meteo example and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-abb-aurora-powerone/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-abb-aurora-powerone/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-abb-aurora-powerone/releases/tag/v1.1.0
