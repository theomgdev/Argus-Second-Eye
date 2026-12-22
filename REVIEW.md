# Review record

**Baseline** · [Ray-lea/Argus 0.9.2 at 44461eb](https://github.com/Ray-lea/Argus/tree/44461ebd2980238940e4406cdfa9691e69db6ed2) · 22 December 2026

This is a focused, AI-assisted source review maintained by Cahit Karahan. Coverage is listed by component. A successful build does not certify security.

## Upstream reviews

### 22 December 2026 · [44461eb to fe40cfc](https://github.com/Ray-lea/Argus/compare/44461ebd2980238940e4406cdfa9691e69db6ed2...fe40cfc07918d2ac4351ac3c384fc4f2dafc2396)

Reviewed the 20 changed files across two commits before merging.

- [095f46e](https://github.com/Ray-lea/Argus/commit/095f46e88d934e4e294f56c0af6cf0a379d9bf22) documents the original project’s scope. The four changes under `website/` register a documentation page and its icon. Second Eye serves its own site from the separate `web` branch.
- [fe40cfc](https://github.com/Ray-lea/Argus/commit/fe40cfc07918d2ac4351ac3c384fc4f2dafc2396) removes new language requests from the upstream translation form. Second Eye keeps its privacy notice and directs new language proposals to Discussions. All 14 existing translations remain available.

The upstream changes leave Windows code, dependencies, installer, signing keys, update destinations and workflows untouched. We kept our README and contributor guidance, refreshed [the upstream README](README.upstream.md) and marked upstream policy as background. Our [weekly comparison](.github/workflows/nightly.yml) now uses the common ancestor of the two projects. It reports unmerged commits for review without running their code.

## Review scope

| Boundary | What changed or was checked | Remaining exposure |
| --- | --- | --- |
| Updates | The fork reads its own trust file. Versioned installer URLs are pinned to this repository. Both Minisign and ML-DSA-65 signatures are required. | A compromised signing environment can still publish malicious code. Authenticode is a separate identity check. |
| Distribution | Build and test jobs are read-only. A main-only environment signs verified inputs. A separate publishing job has write access. Inherited workflows are inert. | Review each workflow and action revision before running it with privileged credentials. |
| MCP | Same-account pipe, no remote listener. Live IP disclosure and TCP history require separate grants. Revoking AI access resets both. Results are paged and read-only. | Programs under the same user can ask for data. PID reuse can make a sampled name stale. Saved IP addresses are sensitive. See [privacy](PRIVACY.md). |
| Service | Distinct identifier, pipe, service, runtime folder and installer entry. Elevated options remain explicit. | System-wide Task Manager interception and the PawnIO driver are shared Windows resources. Do not combine competing replacements. |
| Sensor recovery | Previously, a release change retried a probe following an unclean stop. The skip record now survives upgrades. Tests cover a direct upgrade after a simulated stop. | This mitigates repeat hangs. A first hardware lockup remains possible. Uninstalling the service removes its record. |

## Evidence and release criteria

Check the [build and test runs](https://github.com/theomgdev/Argus-Second-Eye/actions/workflows/second-eye.yml) for the exact commit. Compare artifacts only against checksums from that same run. The original publisher's signatures apply only to upstream binaries.

Before merging to main, review the dependency and workflow diff. Test rollback and Task Manager recovery on disposable hosts. Record hardware coverage separately. A passing main build publishes automatically. No claim of a full dependency audit, independent penetration test or malware detection certification is made.

### Preview checks at [19ff3ff](https://github.com/theomgdev/Argus-Second-Eye/commit/19ff3ff626c97ce05311c99a70d9d7923286910e)

Local Windows x64 checks passed for 2,444 Rust tests and 388 Node tests. The Rust harness skipped 88 tests including machine-dependent scenarios. The locale check covered 14 catalogs. The update rehearsal used disposable fixtures and rejected changed bytes and missing post-quantum signatures. No private traces are published here.

The [release checklist](RELEASING.md) separates these checks from publication. Consult the Windows jobs for hosted install and removal results. No live kernel stress test or router sign-in was performed on the development machine.

### Dependency check on 22 December 2026

Cargo Audit 0.23.0 scanned 893 locked Rust dependencies against a [RustSec snapshot](https://github.com/RustSec/advisory-db/tree/068bac9). It reported no matching known vulnerability and five maintenance warnings. Two affect the Windows x64 build graph.

| Dependency | Windows x64 path | Follow-up |
| --- | --- | --- |
| [paste 1.0.15](https://rustsec.org/advisories/RUSTSEC-2024-0436.html) | Compile-time macro through gpui-component | Check for a maintained replacement in gpui-component updates. |
| [ttf-parser 0.25.1](https://rustsec.org/advisories/RUSTSEC-2026-0192.html) | GPUI font handling | Track a maintained replacement and recheck font rendering before migration. |

The remaining warnings were for zbus_names, zvariant and zvariant_derive. These did not appear in the x64 application graph from the following command.

~~~powershell
cargo tree --locked --target x86_64-pc-windows-msvc -p argus -e normal,build
~~~

The production pnpm audit returned no known vulnerability. These checks cannot assess unknown defects, native installers, vendored modifications or hardware behavior.

### Windows history stress tests

A [parallel Windows run](https://github.com/theomgdev/Argus-Second-Eye/actions/runs/50976103707/job/157372842519) failed in five history storage tests. Four attempted to delete files still held open and one could not immediately reopen a store. The earlier [Windows run](https://github.com/theomgdev/Argus-Second-Eye/actions/runs/50971267288) and two local parallel runs passed. These tests deliberately simulate slow and stalled writes. CI now runs Rust test cases serially on shared Windows disks while preserving internal worker concurrency, timeouts and assertions. This reduces interference between workloads. It does not resolve or rule out delayed file release on a slow disk. Check that case separately before promotion.
