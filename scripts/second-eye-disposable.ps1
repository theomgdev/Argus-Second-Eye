# A fresh GitHub-hosted runner only. No hardware probes.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:GITHUB_REF -ne 'refs/heads/main') { throw 'Disposable runner required' }
$dir = Join-Path $env:ProgramFiles 'Argus Second Eye'
$exe = Join-Path $dir 'argus.exe'
$svc = Join-Path $env:ProgramFiles 'Argus Second Eye Privileged'
$id = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
if ((Test-Path $dir) -or (Test-Path $svc)) { throw 'Expected a fresh runner' }
function Invoke-ReviewBinary([string]$Path, [string[]]$Options) {
    $child = Start-Process -FilePath $Path -ArgumentList $Options -WindowStyle Hidden -PassThru
    if (!$child.WaitForExit(90000)) { throw "Timeout for $Path" }
    if ($child.ExitCode -ne 0) { throw "$Path $Options failed ($($child.ExitCode))" }
}
$setup = @(Get-ChildItem 'target/release/bundle/nsis/*-setup.exe')
if ($setup.Count -ne 1) { throw 'Expected one installer' }
Invoke-ReviewBinary $setup[0].FullName @('/S',"/D=$dir")
try {
    $hash = (Get-FileHash 'target/release/argus.exe').Hash
    if ((Get-FileHash $exe).Hash -ne $hash) { throw 'Installed binary differs' }
    Invoke-ReviewBinary $exe @('--argus-service-manage','install',$id)
    try {
        Invoke-ReviewBinary $exe @('--argus-admin-manage','enable',$id)
        try {
            foreach ($relative in @('argus-service.exe',"runtime\dev.theomgdev.argus.second-eye\$id\argus-admin.exe")) {
                if ((Get-FileHash (Join-Path $svc $relative)).Hash -ne $hash) { throw "Unexpected runtime copy $relative" }
            }
        } finally { Invoke-ReviewBinary $exe @('--argus-admin-manage','disable',$id) }
    } finally { Invoke-ReviewBinary $exe @('--argus-service-remove') }
} finally { Invoke-ReviewBinary (Join-Path $dir 'uninstall.exe') @('/S',"_?=$dir") }
if ((Test-Path $exe) -or (Get-Service 'ArgusSecondEyePrivileged' -ErrorAction SilentlyContinue)) { throw 'Incomplete removal' }

