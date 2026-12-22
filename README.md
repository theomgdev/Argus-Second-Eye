<p align="center"><img src="resources/logo.svg" width="74" alt=""></p>

# Argus Second Eye

A native Windows task manager for tracing resource use and network connections back to the programs responsible. An independent fork of [Argus](https://github.com/Ray-lea/Argus), maintained by [Cahit Karahan](https://github.com/theomgdev).

**[Download for Windows](https://github.com/theomgdev/Argus-Second-Eye/releases/latest)** · [Installation](https://github.com/theomgdev/Argus-Second-Eye/wiki/Installation) · [Wiki](https://github.com/theomgdev/Argus-Second-Eye/wiki) · [Türkçe](https://github.com/theomgdev/Argus-Second-Eye/wiki/Türkçe) · [Discussions](https://github.com/theomgdev/Argus-Second-Eye/discussions)

![Argus Second Eye showing the process tree, resource graphs and details for Microsoft Edge](docs/images/second-eye-processes.png)

*The Processes view in Argus Second Eye 0.10.7, using sample data.*

## Get started

Choose **x64** for most Intel and AMD PCs or **ARM64** for Windows on Arm. The installer supports in-app updates with your approval. The portable executable lets you try the app without installing it and tells you when a new version is available.

The app follows your Windows display language and preferred languages. If none of the 14 translations match, it opens in English. You can choose a language in Settings. Automatic language selection and TCP connection history are available in builds after 0.10.7.

| To investigate | Open |
| --- | --- |
| Which program is using the GPU or writing to disk | **Processes** to sort by resource and inspect the process tree |
| Whether a slowdown affected the whole PC | **Performance** for live graphs or **History** to revisit an earlier interval |
| Which program owns a connection or listening port | **Connections** to check the process ID, address and port |
| What runs at sign-in or in the background | **Startup** and **Services** to inspect those entries |

You can inspect live connections as a standard user. Measuring traffic per process requires Windows Event Tracing (ETW) through the optional service or an elevated session. Kernel sensors are optional. See [permissions and removal](https://github.com/theomgdev/Argus-Second-Eye/wiki/Installation#choose-a-permission-level).

## What Second Eye changes

- **Live connections.** Enable **Settings → AI access** and **Share live network endpoints** to ask a local MCP client which process is listening on a specific port.
- **TCP connection history.** With **Record and share TCP history** enabled, you can ask which remote IP addresses and ports Argus observed for a process during an earlier slowdown. Five-second samples can miss brief connections. Traffic totals are per process. Both network permissions are off by default. See [query examples](https://github.com/theomgdev/Argus-Second-Eye/wiki/Network-access) and [privacy](PRIVACY.md).
- **Sensor recovery across upgrades.** If a hardware probe is blocked after an unclean shutdown, installing an update keeps that block in place.
- **Independent updates.** This fork has its own application identity, service and update keys. Upstream changes are reviewed before merging. Code changes on `main` publish automatically after the Windows checks pass.

The updater requires both Minisign and ML-DSA-65 signatures. Windows Authenticode signing is unavailable. The [review record](REVIEW.md) lists what was checked and the remaining risks.

[![Windows builds](https://github.com/theomgdev/Argus-Second-Eye/actions/workflows/second-eye.yml/badge.svg)](https://github.com/theomgdev/Argus-Second-Eye/actions/workflows/second-eye.yml) · [Release process](RELEASING.md) · [Report a security issue privately](https://github.com/theomgdev/Argus-Second-Eye/security/advisories/new)

## Build on Windows

Use Rustup, Visual Studio C++ build tools, the Windows SDK and Node.js 24 or later. The repository pins the Rust toolchain. Run these commands from the checkout.

```powershell
git clone https://github.com/theomgdev/Argus-Second-Eye.git
cd Argus-Second-Eye
cargo test --locked -p argus-app --lib
node scripts/build.mjs
```

The portable executable is `target/release/argus.exe`. With NSIS 3.13 installed, run `node scripts/build.mjs --bundle-only` to package it. Keep the application in a directory protected against standard-user writes before enabling privileged features. Use one Task Manager replacement per PC.

## Credits and license

Argus Second Eye builds on the work of [Ray-lea and the Argus contributors](https://github.com/Ray-lea/Argus). Their [user guide](docs-en/guide/README.md) covers the original application. For Second Eye permissions and updates, see the [wiki](https://github.com/theomgdev/Argus-Second-Eye/wiki).

Licensed under [AGPL-3.0-or-later](LICENSE). See [third-party notices](THIRD-PARTY-NOTICES.txt).
