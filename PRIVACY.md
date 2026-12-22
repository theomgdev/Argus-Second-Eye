# Privacy in Argus Second Eye

The task manager reads Windows processes, services, startup entries, hardware metrics and endpoint tables. History records utilization and process traffic totals locally. Default retention is 30 days or 2 GB. Turn off recording under **Settings → Data and history** to stop writing new samples. Existing records remain until deleted.

## Access by permission

| Permission | Access |
| --- | --- |
| AI access off | No MCP data pipe |
| AI access on | Local clients under the same Windows user can query readings, process details including window titles, history, services and startup items. A model provider may receive the results. |
| Share live network endpoints | Adds current address pairs, ports, connection state, PID and the latest sampled process name. Turning off AI access clears this grant. Importing settings cannot enable it. |
| Privileged service | Grants a Windows account a set of privileged operations. Other eligible applications under that account can use the same service. |
| Administrator startup | Runs the UI with elevated privileges, exposing additional system information. MCP stays read-only. |

There is no per-client allowlist. Command lines, account fields, MAC addresses and packet payloads are excluded from these MCP tools. Other values such as a window title may still contain private information. Endpoint results are generated on request. This tool writes no endpoint history.

## Network requests

By default the updater checks GitHub for Second Eye releases. The download host can see request timing, IP and version. Automatic or manually configured proxy routes can involve third parties. Choose **GitHub only** to avoid these fallback proxies. Installed builds may download updates after a successful check. Installation requires confirmation. Disable automatic checks for manual control.

Kernel sensors can download the separately maintained PawnIO installer after authorization. Community and help links open in your browser. Remove machine names, paths, addresses, credentials and window titles before sharing logs. Report sensitive concerns [privately](https://github.com/theomgdev/Argus-Second-Eye/security/advisories/new).
