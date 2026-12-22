# Contributing to Second Eye

Start with a specific observation. Give the exact build, Windows version and permissions. Reproduce with the lowest privileges possible. Discuss new data collection in [Discussions](https://github.com/theomgdev/Argus-Second-Eye/discussions) before implementing it.

The [original Argus team's scope decisions](../docs/not-planned.md) give background on earlier proposals. Second Eye evaluates its own requests. Use the language feedback form for corrections to existing translations and Discussions for proposed languages.

1. Branch from main. Keep sensor, updater and UI changes separately reviewable.
2. Add tests for the normal case, denied permissions and unavailable data. Use synthetic addresses in fixtures.
3. Run `cargo fmt --all --check` and `cargo test --workspace --locked`. Run privileged integration checks only on disposable hosts.
4. Explain any change to network destinations, local retention, shared state or recovery. Include the base commit for upstream ports.

Keep AGPL notices and authorship. Do not submit keys, private logs, screenshots with identifiable data or generated binaries. Follow the [security policy](https://github.com/theomgdev/Argus-Second-Eye/security/policy) for private reports.
