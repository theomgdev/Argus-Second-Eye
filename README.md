<p align="center"><a href="https://argussecondeye.cahitkarahan.com/"><img src="resources/logo.svg" width="74" alt="Argus Second Eye website"></a></p>

# Argus Second Eye

**[Website](https://argussecondeye.cahitkarahan.com/)** · **[Download for Windows](https://github.com/theomgdev/Argus-Second-Eye/releases/latest)** · [Installation](https://github.com/theomgdev/Argus-Second-Eye/wiki/Installation) · [Wiki](https://github.com/theomgdev/Argus-Second-Eye/wiki) · [Türkçe](https://argussecondeye.cahitkarahan.com/tr/)

**The upload spike ended before you opened Task Manager. Which app was it?**

Argus Second Eye is a native Windows task manager that lets you go back to the busy minute, find the process that sent the most data and inspect its activity. With TCP history enabled, you can also ask an AI assistant which IPs and ports Argus saw for that process.

[![Argus Second Eye showing the process tree, resource graphs and details for Microsoft Edge](docs/images/second-eye-processes.png)](https://argussecondeye.cahitkarahan.com/)

*The Processes view in Argus Second Eye 0.10.7, using sample data.*

## Why I built Second Eye

I wanted [Argus](https://github.com/Ray-lea/Argus) to start with Windows and run as administrator on my own PC. Before granting that access, I had a question. **Who gets to put the next version on my machine?**

I traced the update path through the source code. With AI assistance, I also reviewed the privileged service and what a local assistant could read. I built my own copy with separate update keys and published [what I checked and where risks remain](REVIEW.md).

This is the version I use every day. I review changes from the original project before merging them here. You can follow the same trail from [a Windows download to its exact source and test run](https://argussecondeye.cahitkarahan.com/#download).

— [Cahit Karahan](https://cahitkarahan.com/), independent maintainer in Türkiye

## Get started

Choose **x64** for most Intel and AMD PCs or **ARM64** for Windows on Arm. The installer supports in-app updates with your approval. The portable executable lets you try the app without installing it and tells you when a new version is available.

Since 0.10.8, the app follows your Windows language preferences. If none of the 14 translations match, it opens in English. You can change this in Settings. [Türkçe kurulum ve kullanım rehberi](https://github.com/theomgdev/Argus-Second-Eye/wiki/Türkçe)

| To investigate | Open |
| --- | --- |
| Which program is using the GPU or writing to disk | **Processes** to sort by resource and inspect the process tree |
| Whether a slowdown affected the whole PC | **Performance** for live graphs or **History** to revisit an earlier interval |
| Which program owns a connection or listening port | **Connections** to check the process ID, address and port |
| What runs at sign-in or in the background | **Startup** and **Services** to inspect those entries |

You can inspect live connections as a standard user. Measuring traffic per process requires Windows Event Tracing (ETW) through the optional service or an elevated session. Kernel sensors are optional. See [permissions and removal](https://github.com/theomgdev/Argus-Second-Eye/wiki/Installation#choose-a-permission-level).

## Ask about a connection, live or later

Second Eye adds two network permissions to Argus’s read-only [Model Context Protocol (MCP) interface](https://github.com/theomgdev/Argus-Second-Eye/wiki/Network-access). Both start off. Enable **Settings → AI access** and choose what to share.

| Ask your assistant | What to enable |
| --- | --- |
| “Which program is listening on port 8080 right now?” | **Share live network endpoints** |
| “Which remote addresses did Argus see for that program between 14:20 and 14:35?” | Also enable **Record and share TCP history**, history recording and per-process network readings before the event |

[Try the example](https://argussecondeye.cahitkarahan.com/#network) · [Set up MCP](https://github.com/theomgdev/Argus-Second-Eye/wiki/Network-access) · [Privacy and retention](PRIVACY.md)

Five-second samples can miss brief connections. Traffic totals belong to the process. You cannot infer what it sent to a specific IP. Other compatible clients under your Windows account can query permitted data and may forward results to a model provider.

## How updates reach your PC

This fork has its own application identity, service and update keys. GitHub Actions tests and builds code changes on `main` for x64 and ARM64, then signs and publishes successful builds. Each release includes `SOURCE.txt` and `SHA256SUMS.txt`.

The updater checks this repository’s GitHub releases and requires both Minisign and ML-DSA-65 signatures. Choose **GitHub only** to avoid third-party proxies. Installation requires your approval. Windows may show an unknown publisher warning because Authenticode signing is unavailable.

Updates also preserve sensor recovery decisions. If Argus blocked a hardware probe after an unclean shutdown, upgrading keeps it blocked.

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

Argus Second Eye builds on the work of [Ray-lea and the Argus contributors](https://github.com/Ray-lea/Argus). Their [user guide](docs-en/guide/README.md) covers the original application. For Second Eye, visit the [wiki](https://github.com/theomgdev/Argus-Second-Eye/wiki), [join the discussion](https://github.com/theomgdev/Argus-Second-Eye/discussions) or [contribute](.github/CONTRIBUTING.md).

Licensed under [AGPL-3.0-or-later](LICENSE). See [third-party notices](THIRD-PARTY-NOTICES.txt).
