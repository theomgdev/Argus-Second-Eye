#requires -Version 7.2
<#
.SYNOPSIS
  Sample local link health alongside Second Eye process rates. No packet payloads.
.DESCRIPTION
  The default mode measures only your local gateway. -Internet adds an ICMP
  probe to 1.1.1.1 and a system resolver lookup for example.com. No login
  or router configuration. -ArgusExe starts the chosen trusted --mcp bridge.
#>
[CmdletBinding()]
param(
    [ValidateRange(1, 43200)][int]$Samples = 30,
    [ValidateRange(2, 600)][int]$IntervalSeconds = 5,
    [ipaddress]$Gateway,
    [switch]$Internet,
    [string]$ArgusExe,
    [string]$OutputPath = (Join-Path (Get-Location) ("second-eye-{0:yyyyMMdd-HHmmss}.jsonl" -f (Get-Date)))
)
$ErrorActionPreference = "Stop"
if (!$Gateway) {
    $route = Get-NetRoute -AddressFamily IPv4 -DestinationPrefix '0.0.0.0/0' |
        Where-Object { $_.NextHop -ne '0.0.0.0' } |
        Sort-Object { $_.RouteMetric + $_.InterfaceMetric } | Select-Object -First 1
    if (!$route) { throw "No IPv4 default route. Supply -Gateway for your router." }
    $Gateway = [ipaddress]$route.NextHop
}
function Invoke-SecondEyeRpc([int]$RequestId,[string]$Method,[hashtable]$Parameters) {
    $message = @{jsonrpc='2.0'; id=$RequestId; method=$Method; params=$Parameters}
    $bridge.StandardInput.WriteLine(($message | ConvertTo-Json -Depth 8 -Compress))
    $read = $bridge.StandardOutput.ReadLineAsync()
    if (!$read.Wait(4000)) { throw 'MCP response timed out.' }
    if (!$read.Result) { throw 'The MCP bridge closed.' }
    $reply = ConvertFrom-Json -InputObject $read.Result
    if ($reply.id -ne $RequestId -or $reply.error) { throw 'Invalid MCP response.' }
    return $reply.result
}
function Read-SecondEyePing($Task) {
    if (!$Task) { return $null }
    try {
        $reply = $Task.GetAwaiter().GetResult()
        return @{status=$reply.Status.ToString(); ms=$(if ($reply.Status -eq 'Success') { $reply.RoundtripTime })}
    } catch { return @{status='Unavailable';ms=$null} }
}
$bridge = $null
$writer = $null
$localPing = [Net.NetworkInformation.Ping]::new()
$outsidePing = [Net.NetworkInformation.Ping]::new()
$ip = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()
$dnsProbe = $null
try {
    if ($ArgusExe) {
        $info = [Diagnostics.ProcessStartInfo]::new((Resolve-Path -LiteralPath $ArgusExe).Path,'--mcp')
        $info.UseShellExecute=$false
        $info.CreateNoWindow=$true
        $info.RedirectStandardInput=$true
        $info.RedirectStandardOutput=$true
        $info.StandardOutputEncoding=[Text.Encoding]::UTF8
        $bridge=[Diagnostics.Process]::Start($info)
        $hello=Invoke-SecondEyeRpc 1 'initialize' @{protocolVersion='2025-03-26';capabilities=@{};clientInfo=@{name='second-eye-timeline';version='1.0'}}
        if ($hello.serverInfo.name -ne 'argus-second-eye') { throw 'Expected the Second Eye MCP bridge.' }
        $bridge.StandardInput.WriteLine('{"jsonrpc":"2.0","method":"notifications/initialized"}')
    }
    $file=[IO.File]::Open($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath),'CreateNew','Write','Read')
    $writer=[IO.StreamWriter]::new($file,[Text.UTF8Encoding]::new($false))
    $writer.AutoFlush=$true
    $previous=$null
    $sent=0
    $lost=0
    for ($i=0; $i -lt $Samples; $i++) {
        $watch=[Diagnostics.Stopwatch]::StartNew()
        $stamp=[DateTimeOffset]::Now
        $local=$localPing.SendPingAsync($Gateway,1000)
        $counter=$ip.GetTcpIPv4Statistics().SegmentsResent
        $line=[ordered]@{
            at=$stamp.ToString('o');gateway=$null;external=$null
            resolverMs=$null;resolverState='Off'
            tcpV4Retransmits=$(if($null -ne $previous -and $counter -ge $previous){ $counter-$previous })
            processSampleAt=$null;processState='Off';programs=@()
        }
        $previous=$counter
        if ($Internet) {
            $remote=$outsidePing.SendPingAsync([ipaddress]'1.1.1.1',1000)
            $line.resolverState='Pending'
            if (!$dnsProbe -or $dnsProbe.IsCompleted) {
                $dnsTimer=[Diagnostics.Stopwatch]::StartNew()
                $dnsProbe=[Net.Dns]::GetHostAddressesAsync('example.com')
                try {
                    if ($dnsProbe.Wait(1200)) {
                        $line.resolverMs=[Math]::Round($dnsTimer.Elapsed.TotalMilliseconds,2)
                        $line.resolverState='Resolved'
                    } else { $line.resolverState='Timeout' }
                } catch { $line.resolverState='Failed' }
            }
            $line.external=Read-SecondEyePing $remote
            $sent++
            if ($line.external.status -ne 'Success') { $lost++ }
            $line.externalMissPercent=[Math]::Round(100*$lost/$sent,2)
        }
        $line.gateway=Read-SecondEyePing $local
        if ($bridge) {
            $answer=Invoke-SecondEyeRpc ($i+2) 'tools/call' @{name='list_processes';arguments=@{sortBy='network';byName=$true;limit=5}}
            if ($answer.isError) { $line.processState='Unavailable' }
            else {
                $data=ConvertFrom-Json -InputObject $answer.content[0].text
                $line.processSampleAt=$data.sampledAt
                $line.programs=@($data.programs | Where-Object { $null -ne $_.networkKiBps } | Select-Object name,networkKiBps)
                $line.processState=if ($line.programs.Count) {'Measured'} else {'NoCounters'}
            }
        }
        $writer.WriteLine(($line | ConvertTo-Json -Depth 6 -Compress))
        if ($i+1 -lt $Samples) { Start-Sleep -Milliseconds ([Math]::Max(0,1000*$IntervalSeconds-$watch.ElapsedMilliseconds)) }
    }
    Write-Output "Recorded $Samples samples in $OutputPath"
} finally {
    if ($bridge) {
        $bridge.StandardInput.Close()
        if (!$bridge.WaitForExit(1500)) { $bridge.Kill() }
        $bridge.Dispose()
    }
    if ($writer) { $writer.Dispose() }
    $localPing.Dispose()
    $outsidePing.Dispose()
}
