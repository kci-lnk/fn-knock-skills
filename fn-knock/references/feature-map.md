# fn-knock Feature Map

Use this reference to translate a user request into the right concept, safety level, and OpenAPI tag. Always verify exact paths from `/docs/json`; tags guide discovery, not endpoint invention.

## Identity and Access

| User topic | Concept | Likely OpenAPI area |
| --- | --- | --- |
| login, TOTP, Passkey, OIDC, captcha | Authentication flow and identity proof | Auth metadata exists, but use auth service only when explicit |
| current IP trusted after login | Session and IP authorization | Whitelist, Session, Auth-related admin state |
| long-term trusted IP | Manual whitelist | Whitelist |
| "I logged in but raw port still fails" | Direct-mode whitelist/firewall sync | Whitelist, System, Gateway |
| logout or remember-me | Session lifecycle | Session/Auth state |

## Public Gateway and Routing

| User topic | Concept | Likely OpenAPI area |
| --- | --- | --- |
| 7999, public entrypoint, external access | Unified gateway | Gateway, System |
| path `/foo` routes to a service | Reverse-proxy path mapping | Reverse Proxy, Gateway |
| `service.example.com` routes to a service | Subdomain/host mapping | Subdomain, Host Mappings, Gateway |
| raw TCP/UDP port mapping | Protocol/stream mapping | Stream Mappings |
| service opens but assets break | Prefix stripping, HTML rewrite, root mode | Reverse Proxy |
| requests disappeared before logs | Throttle or early gateway blocking | Gateway, Scanner, Events |

## DNS, TLS, and Tunnels

| User topic | Concept | Likely OpenAPI area |
| --- | --- | --- |
| domain points to home IP | DDNS | DDNS |
| wildcard domain in subdomain mode | DDNS plus DNS provider state | DDNS, Subdomain |
| certificate upload/self-signed/current cert | TLS certificate library | SSL |
| DNS-01 certificate issuing | ACME application/job/cert issuance | ACME |
| no public IP | Tunnel | Tunnel - FRP, Tunnel - Cloudflared |
| EdgeOne/ESA/CDN fronting | trusted proxy and real-client-IP headers | Subdomain, Gateway, System |

## Security and Observability

| User topic | Concept | Likely OpenAPI area |
| --- | --- | --- |
| only certain regions/CIDRs may touch gateway | Gateway visibility | Gateway, IP Location |
| Web attack detection | WAF | WAF |
| scanner path blocked | Scanner blacklist | Scanner, Events |
| login failures or backoff | Auth protection | Backoff, Events |
| request reached gateway? | Structured request logs | Gateway Logs |
| what happened recently? | Event center | Events |
| push notifications | Notification providers/rules/deliveries | Notifications, Events |
| SSH brute-force protection | Host SSH log watcher and firewall chain | SSH Security |

## System and Operations

| User topic | Concept | Likely OpenAPI area |
| --- | --- | --- |
| backup/export/import/restore | Configuration backup lifecycle | Backup |
| update app or dashboard stats | Admin dashboard/system state | Dashboard, System |
| install/use Web Terminal | tmux-backed browser terminal | Web Terminal, System |
| IP geolocation inaccurate | CIDR/IP location provider | IP Location |
| fnOS app bypass/share behavior | fnOS integration | fnOS or feature-specific admin tags |

## Safety Defaults by Feature

- Read-only: health, config, dashboard, logs, events, status, lists, overview endpoints.
- Confirm first: config updates, feature toggles, mapping writes, DDNS writes, certificate activation/deletion, ACME job operations, tunnel start/stop, WAF enable/disable, notification provider writes.
- High-risk confirmation: backup import/restore, clearing logs, clearing certificate library, SSH firewall sync/clear, Web Terminal commands, run-mode changes, firewall/whitelist changes, deleting providers or credentials.

When in doubt, read `safety.md` and prefer a read-only state summary.
