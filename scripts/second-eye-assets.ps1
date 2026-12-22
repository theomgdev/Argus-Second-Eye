param([Parameter(Mandatory)][ValidateSet('prepare','verify')][string]$Step)
$ErrorActionPreference = 'Stop'
if ($env:VERSION -notmatch '^0\.\d+\.\d+$' -or $env:GITHUB_SHA -notmatch '^[0-9a-f]{40}$') { throw 'Invalid release context' }
if ($Step -eq 'prepare') {
    node scripts/release.mjs release-notes "$env:VERSION" signed-input
    if ($LASTEXITCODE) { throw 'Could not create release notes' }
    foreach ($arch in 'x64','arm64') {
        $folder = "incoming/unsigned-review-$arch-$env:GITHUB_SHA"
        if ((Get-Content "$folder/SOURCE.txt" -Raw).Trim() -cne $env:GITHUB_SHA) { throw 'Unexpected source' }
        $files = @("Argus-Second-Eye_$arch.exe","Argus-Second-Eye_$($env:VERSION)_$arch-setup.exe")
        foreach ($name in $files) {
            $hash = (Get-FileHash -LiteralPath "$folder/$name").Hash
            if ((Get-Content "$folder/SHA256SUMS.txt") -notcontains "$hash  $name") { throw 'Unexpected digest' }
        }
        Copy-Item -LiteralPath "$folder/$($files[1])" -Destination signed-input
    }
    return
}
node scripts/second-eye-stage.mjs signed-input candidate
if ($LASTEXITCODE) { throw 'Signature verification failed' }
$out = 'candidate/assets'
foreach ($arch in 'x64','arm64') {
    Copy-Item "incoming/unsigned-review-$arch-$env:GITHUB_SHA/Argus-Second-Eye_$arch.exe" "$out/Argus-Second-Eye_$($env:VERSION)_$arch.exe"
}
$exe = "$out/Argus-Second-Eye_$($env:VERSION)_x64.exe"
foreach ($feed in 'latest.json','latest-v2.json') {
    $p = Start-Process -FilePath $exe -WindowStyle Hidden -ArgumentList @('--argus-verify-update',"$out/$feed",$out) -PassThru -Wait
    if ($p.ExitCode -ne 0) { throw "Native verification rejected $feed" }
}
Copy-Item LICENSE,THIRD-PARTY-NOTICES.txt,PRIVACY.md,REVIEW.md,docs-en/second-eye.html,scripts/second-eye-timeline.ps1 "$out/"
"$env:GITHUB_SHA" | Set-Content "$out/SOURCE.txt"
$hashes = Get-ChildItem $out -File | Where-Object Name -ne 'SHA256SUMS.txt' | Sort-Object Name | ForEach-Object {
    "$((Get-FileHash -LiteralPath $_.FullName).Hash.ToLowerInvariant())  $($_.Name)"
}
$hashes | Set-Content "$out/SHA256SUMS.txt" -Encoding ascii
