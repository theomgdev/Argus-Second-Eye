# Privacy in Argus Second Eye

The task manager reads Windows processes, services, startup entries, hardware metrics and endpoint tables. History records utilization and process traffic totals locally. Default retention is 30 days or 2 GB. Turn off recording under **Settings → Data and history** to stop writing new samples. Existing records remain until deleted.

## Access by permission

| Permission | Access |
| --- | --- |
| AI access off | No MCP data pipe |
| AI access on | Local clients under the same Windows user can query readings, process details including window titles, history, services and startup items. A model provider may receive the results. |
| Share live network endpoints | Adds current address pairs, ports, connection state, PID and the latest sampled process name. Turning off AI access clears this grant. Importing settings cannot enable it. |
| Record and share TCP history | Allows the same clients to read previously sampled TCP peers. Requires both switches above and a separate opt-in. Disabling either parent switch clears this grant. Settings import cannot enable it. |
| Privileged service | Grants a Windows account a set of privileged operations. Other eligible applications under that account can use the same service. |
| Administrator startup | Runs the UI with elevated privileges, exposing additional system information. MCP stays read-only. |

There is no per-client allowlist. Command lines, account fields, MAC addresses and packet payloads are excluded from these MCP tools. Other values such as a window title may still contain private information. A client can forward results to a model provider.

## TCP connection history

Live sharing alone saves no addresses. To record peers, enable **Record and share TCP history**, history recording and per-process network readings. While Argus is running, it samples TCP sockets every five seconds. It saves UTC timestamps, PIDs, sampled process names and start times when available, local ports, remote IP addresses and ports, and TCP state. Files are readable by accounts with access to the history folder. Use a private folder.

New and changed sockets are sampled, with unchanged rows repeated after a minute. Each sample considers up to 4,096 distinct peer rows. A separate 16 MiB daily cap limits this data within the normal history budget. Brief connections can be missed. UDP peers are unavailable. A TCP observation does not establish who initiated it, what was sent or how many bytes went to a specific IP.

Turning off recording stops new samples. Turning off the TCP history permission also blocks queries. Existing records remain available if permission is enabled again. **Clear history** deletes these records along with other performance history. It cannot remove copies already shared with clients.

## Network requests

By default the updater checks GitHub for Second Eye releases. The download host can see request timing, IP and version. Automatic or manually configured proxy routes can involve third parties. Choose **GitHub only** to avoid these fallback proxies. Installed builds may download updates after a successful check. Installation requires confirmation. Disable automatic checks for manual control.

Kernel sensors can download the separately maintained PawnIO installer after authorization. Community and help links open in your browser. Remove machine names, paths, addresses, credentials and window titles before sharing logs. Report sensitive concerns [privately](https://github.com/theomgdev/Argus-Second-Eye/security/advisories/new).
