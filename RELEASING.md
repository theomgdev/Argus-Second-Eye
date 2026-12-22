# Second Eye release checklist

The GitHub workflow compiles unsigned review builds. It cannot publish an update. This fork has no stable channel assets until an approved release is manually published. Never re-enable an upstream workflow or publish a test tag to fill that gap.

## Select a candidate

1. Record the source commit, upstream comparison and review findings in [REVIEW.md](REVIEW.md). Check the lockfiles, workflow permissions, privileged paths, downloaded binaries, driver versions and public keys separately. Make sure the history and dialogs describe the fork.
2. Use `cargo fetch --locked` before the offline release checks. Run `node scripts/release.mjs bump --dry-run`. After reviewing the proposed version, use the release helper on a clean local main. It creates a local commit and tag. The inherited instructions about automatic publication on tag push do not apply here.
3. Review the actual text in every language. `node scripts/release.mjs verify vX.Y.Z` checks structure and version consistency. It cannot assess translation quality.
4. Test the candidate under both Windows architectures. Include installation, upgrade, clean removal, restoring Windows Task Manager, revoking access, network permissions and an unexpected stop during a sensor probe. Record unsupported hardware separately. Confirm the user and service binaries came from the same commit.

## Build and sign outside CI

Build native x64 and ARM64 packages from the exact reviewed tag. Check the file versions and installed bytes, then finish any Windows Authenticode signing before update signing. Use `node scripts/release.mjs release-notes X.Y.Z signed-input` to produce the combined and localized notes. Include these two installers in that folder.

- `Argus-Second-Eye_X.Y.Z_x64-setup.exe`
- `Argus-Second-Eye_X.Y.Z_arm64-setup.exe`

Use a trusted offline signer for every installer and notes file, with the same version. Each file needs both a `.sig` and a `.pqsig` sidecar. Use the public trust roots in `resources/second-eye-trust.json`. Original publisher keys in upstream metadata are excluded. Never put private keys in the checkout, GitHub, an issue, a build artifact or a model prompt. Verify recovery and rotation procedures before accepting the first public update.

## Verify the candidate

Run the following from the reviewed checkout with a fresh output path and a trusted release-profile verifier. This staging operation never uploads files. It accepts stable versions only.

```powershell
node scripts/second-eye-stage.mjs ./signed-input ./candidate
if ($LASTEXITCODE) { throw 'Staging failed' }
foreach ($feed in 'latest-v2.json', 'latest.json') {
    $check = Start-Process -FilePath ./target/release/argus.exe -WindowStyle Hidden -Wait -PassThru -ArgumentList @('--argus-verify-update', "./candidate/assets/$feed", './candidate/assets')
    if ($check.ExitCode) { throw "Rejected $feed" }
}
```

Check the candidate with the last released build as well. Verify that altered files, the wrong version and absent signatures fail. Test rollback and recovery on disposable machines. The signature tests authenticate bytes and version. They cannot prove the behavior of a signed program.

## Publish deliberately

Review the contents of `candidate/assets` against the source and the expected repository URL. The working copy in `candidate/signed` is not a release asset. Provide source, licensing notices and a review report. For portable downloads, verify that the standalone executable matches the signed installer's contents and include it in the final checksums. Never advertise a portable download that is absent.

After explicit release approval, publish the approved assets at the corresponding version tag in **theomgdev/Argus-Second-Eye**. Confirm the public feed on a clean installation. The portable app offers notifications only. The installed app can download and verify an update. Keep a known-good installer and documented recovery steps.
