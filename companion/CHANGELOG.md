# Changelog

All notable changes to this module are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this module uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.0.0]

Requires Companion 5.1 or later. Existing buttons keep working.

### Added

- Hostnames can be used as the address.
- MAC addresses, preset numbers and names can contain variables.

### Changed

- Moved to the current Companion module API.
- The password is stored as a secret.

### Fixed

- The module connects again by itself after the Network Controller was unavailable.
- Several connections no longer mix up their devices.
- The log shows when a single device refuses a command.

## [1.0.1]

- Last release for Companion 2.
