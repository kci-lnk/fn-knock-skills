# fn-knock Troubleshooting

Use this reference when the user reports something is inaccessible, blocked, misrouted, or confusing.

## Contents

- First classify the symptom
- Admin works but external access fails
- Request reaches gateway but service fails
- Subdomain mode checks
- Reverse-proxy mode checks
- Direct mode checks
- DNS, SSL, and tunnel checks
- Security block checks

## First Classify the Symptom

Ask which layer is failing only if the user did not provide enough evidence. Otherwise infer it:

- Admin problem: `7998` or admin UI/API cannot be reached.
- Gateway problem: public entrypoint `7999` cannot be reached.
- Auth problem: login, TOTP, Passkey, OIDC, remember-me, captcha, or session/IP authorization fails.
- Routing problem: request reaches gateway but wrong path/host/upstream behavior appears.
- DNS/DDNS/SSL problem: domain resolution, certificate, HTTPS, ACME, CDN, or trusted proxy behavior is wrong.
- Tunnel problem: FRP/Cloudflared/no-public-IP path is down.
- Security block: gateway visibility, whitelist, WAF, throttling, scanner blacklist, or SSH Security blocks access.

## Admin Works but External Access Fails

Do not conclude fn-knock is healthy just because `7998` works.

Check:

1. Which run mode is active.
2. Whether the user is testing the public gateway port (`7999`, or deployment-specific host mapping such as Docker FPK `8999`).
3. DNS or tunnel path to the gateway.
4. Certificate/HTTPS state if using browser HTTPS.
5. Gateway visibility, throttling, WAF, and scanner rules.
6. Request logs and events for evidence that the request reached the gateway.

## Request Reaches Gateway but Service Fails

Use request logs first:

1. Match by time, Host, path, client IP, and status.
2. Check authenticated/logged-in state and auth result.
3. Check route type and upstream target.
4. If upstream returned `4xx/5xx`, inspect target service availability.
5. If WAF markers are present, inspect WAF logs by trace ID.

## Subdomain Mode Checks

Check:

- parent domain and auth domain are configured
- service hostname points to the gateway
- gateway sees the expected Host
- host mapping exists and points to the correct local target
- access mode is login-first vs strict whitelist
- trusted proxy and real-client-IP headers are correct behind EdgeOne/ESA/CDN
- TLS cert covers the host, often via wildcard certificate

If assets or redirects are wrong, verify whether the upstream app expects its own canonical host.

## Reverse-Proxy Mode Checks

Check:

- path mapping exists and no longer prefix shadows it unexpectedly
- target is reachable from the fn-knock host
- `strip_path`, HTML rewrite, and root mode match the upstream app
- route changes have synced to the Go gateway
- request log route type and upstream target match the intended mapping

If using FRP or Cloudflared, confirm the tunnel points to the local gateway, not directly to a business service.

## Direct Mode Checks

Check:

- user logged in through gateway first
- current source IP is authorized or manually whitelisted
- whitelist has not expired
- firewall sync succeeded
- the raw target port is open only as intended
- current source IP has not drifted since login

If the user can reach `7999` but not the raw service port, inspect whitelist/firewall state before changing gateway visibility.

## DNS, SSL, and Tunnel Checks

DDNS:

- provider credentials and target records exist
- update range matches IPv4/IPv6 needs
- wildcard record is present for subdomain mode when needed
- recent DDNS events show success or failure

SSL/ACME:

- cert library contains the expected cert
- current cert is activated
- ACME DNS-01 provider and application/job state are healthy
- wildcard cert covers business subdomains
- Cloudflared HTTPS origin expects fn-knock HTTPS if configured that way

Tunnel:

- reverse-proxy mode is normally expected
- FRP local target should be the gateway, usually `127.0.0.1:7999`
- Cloudflared domain/origin protocol should match local gateway HTTP/HTTPS
- events should show connected/disconnected state

## Security Block Checks

Gateway visibility:

- current source IP must be in allowed region/CIDR
- in direct mode it mainly controls access to `7999`, not every raw service port

Whitelist:

- direct mode depends heavily on whitelist and firewall sync
- strict whitelist can also affect subdomain mappings

WAF:

- request logs may show WAF marks and trace IDs
- WAF logs explain rule IDs and block/record decisions
- lower strength or disable a specific rule only after identifying the trace and rule

SSH Security:

- protects host SSH by reading SSH logs and synchronizing firewall rules
- not the same as protocol mappings
- Docker deployments often cannot use it
- clearing SSH firewall is high risk and needs explicit confirmation
