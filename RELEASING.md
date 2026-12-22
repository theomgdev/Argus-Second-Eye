# Automated Second Eye releases

A code push to main is the release decision. The [Windows workflow](https://github.com/theomgdev/Argus-Second-Eye/actions/workflows/second-eye.yml) also accepts manual dispatch from main for recovery. Pull requests build and test without signing or publishing. Documentation-only pushes are ignored. Closely spaced pushes can replace a pending run with the newer source.

## What runs

1. The disposable build checkouts use the workflow run number to stamp version `0.10.N` with the release helper. A rerun keeps the same version. Gaps are normal. The source commit stays unchanged. Reproduce a release version from a clean checkout of the tag using `node scripts/release.mjs second-eye-version 0.10.N` with the actual version.
2. Rust, Node, locale, MCP, x64 and ARM64 build checks must pass. Disposable Windows hosts install and remove the program, check the service and exercise the administrator startup grant. Physical kernel sensor coverage remains separate.
3. A dedicated job uses the main-only GitHub environment `second-eye-release`. Its signing process receives separate environment secrets for Minisign and ML-DSA-65. Only the public trust roots in `resources/second-eye-trust.json` go into the desktop client. This identity starts with the first automated distribution. Replace earlier developer previews manually.
4. Node verifies the signed files, versions and architecture. The x64 native verifier checks both feeds and the localized notes. Windows Authenticode is separate and is not enabled.
5. Only the publishing job receives repository write access. It checks hashes, prepares a draft and uploads assets before publishing the complete release. Published versions are never replaced. The installer can fetch future updates. Installation requires consent. Standalone copies offer notifications.

## Recovery

A failed run leaves the previous public version in place. Inspect the first failing job in Actions. Re-run failed jobs for transient failures or push a fix to main. Correct a faulty public release by reverting the source change and pushing a higher version. Keep a known-good installer for manual recovery.

Treat every push to main as trusted executable code. Review workflow permissions, the signer, build helpers, public keys and dependency changes before merging upstream changes. A compromised main branch or signing environment can compromise an automated update. Never post credentials, private logs or key backups to the repository or issues. Keep a tested offline backup and plan key rotation before changing public keys.
