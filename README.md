<p align="center"><img src="resources/logo.svg" width="74" alt=""></p>

# Argus Second Eye

**A Windows task manager with a second look at what connects.** Maintained by [Cahit Karahan](https://github.com/theomgdev) as an independent fork of [Ray-lea/Argus](https://github.com/Ray-lea/Argus).

[![Windows builds](https://github.com/theomgdev/Argus-Second-Eye/actions/workflows/second-eye.yml/badge.svg)](https://github.com/theomgdev/Argus-Second-Eye/actions/workflows/second-eye.yml) · [Review record](REVIEW.md) · [Wiki](https://github.com/theomgdev/Argus-Second-Eye/wiki) · [Discussions](https://github.com/theomgdev/Argus-Second-Eye/discussions) · [Report privately](https://github.com/theomgdev/Argus-Second-Eye/security/advisories/new)

**[Download Second Eye for Windows](https://github.com/theomgdev/Argus-Second-Eye/releases/latest)** · Choose the x64 or ARM64 installer for in-app updates. Standalone executables are available too. This is an early independent distribution. Updates have two signatures. Windows Authenticode signing is unavailable. Keep Windows security protections enabled.

## When a connection slows down

1. Look up the time in History to see which programs were sending and receiving data. Process traffic needs Windows ETW and elevation or the optional service.
2. Open **Settings → AI access** and allow a trusted local MCP client. Network sharing has a separate switch, off by default.
3. Ask which program owns a live socket, or which TCP ports listen on all interfaces. Filter by PID or port. A wildcard listener deserves context, not an automatic malware verdict.

| Read-only MCP tool | Evidence |
| --- | --- |
| `list_connections` | Current TCP peers and UDP bindings, state, PID, sampled process name and wildcard listeners |
| `get_history_processes` | Aggregate traffic by process over a time interval |
| `get_history_series` | Wi-Fi or Ethernet throughput over time |
| `find_history_events` | Busy intervals across CPU, GPU, memory, disks and network |

A live table cannot reconstruct a closed connection. Endpoint access never returns packet contents. A client may forward results to its model provider. See [privacy](PRIVACY.md).

## Capture a network timeline

Run PowerShell 7.2+ in the checkout. This example records 30 samples to a new local JSON Lines file. Keep the application open and allow AI access for program rates. Sharing IP addresses is optional.

```powershell
./scripts/second-eye-timeline.ps1 -Samples 30 -IntervalSeconds 5 -Internet -ArgusExe ./target/release/argus.exe
```

Omit `-Internet` to avoid the external ICMP and example.com resolver checks. Omit `-ArgusExe` to test the link independently. Use `-Gateway` to name your own modem when the default gateway is a range extender. Each row includes system-wide TCPv4 retransmission deltas and the top five sampled programs when ETW is available. Treat ICMP misses separately from application failures. Resolver timings include OS cache hits. The probe never signs into a modem.

Open [the offline viewer](docs-en/second-eye.html) in your local checkout, then drop the recording onto it. Click any point to compare all five tracks. **Try demo** works without a recording.

![Simulated slowdown in the offline timeline](docs-en/second-eye-demo.png)

## Build on Windows

Use Rustup, Visual Studio C++ build tools, the Windows SDK and Node.js 24 or later. The repository pins the Rust toolchain. Run these commands from the checkout.

```powershell
git clone https://github.com/theomgdev/Argus-Second-Eye.git
cd Argus-Second-Eye
cargo test --locked -p argus-app --lib
node scripts/build.mjs
```

The portable executable is `target/release/argus.exe`. With NSIS 3.13 installed, run `node scripts/build.mjs --bundle-only` to package it. Keep the application in a directory protected against standard-user writes before enabling privileged features. Use one Task Manager replacement per PC.

## What changes in this fork

English is the initial language. System language and Turkish remain selectable. Second Eye has a distinct application identifier, service, privileged folder and update keys. GitHub is the default source. Upstream changes enter through human-reviewed diffs. Passing main builds [publish automatically](RELEASING.md). Pull requests cannot publish.

The original [user guide](docs-en/guide/README.md) describes the upstream baseline. Fork policies and the network permission above take precedence. Original code and artwork remain credited to their authors. Distributed under [AGPL-3.0-or-later](LICENSE).
