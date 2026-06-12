# fn-knock API Workflows

Always load the OpenAPI spec before selecting an endpoint. Tags and examples in these references are routing hints; the live spec is the source of truth.

```bash
node scripts/fn-knock-api.mjs spec
node scripts/fn-knock-api.mjs tags
node scripts/fn-knock-api.mjs find tunnel
```

## Mode-Aware Start

Before touching endpoints, decide which layer the user is asking about:

1. Product or design question: answer from `product-model.md` and `run-modes.md`; no API call required unless the user asks for local state.
2. Diagnosis: read current config/health/logs before suggesting changes.
3. Configuration change: read current state, show the exact intended change, then ask for confirmation.
4. Auth-flow work: use auth APIs only when explicitly requested; otherwise stay on the admin OpenAPI surface.

If the run mode is unknown and the task depends on it, first read current configuration from the documented config/system endpoints.

## Read-Only Checks

- Runtime health: `GET /api/admin/health`.
- Full admin configuration: `GET /api/admin/config`.
- Dashboard summary: use the `Dashboard` tag, usually `GET /api/admin/dashboard/stats` or `GET /api/admin/dashboard/realtime`.
- OpenAPI discovery: use `tags`, `paths`, and `find <keyword>` from the helper before choosing unfamiliar endpoints.
- Current run mode and gateway state: use `System`, `Gateway`, or config endpoints from the spec.
- Reverse-proxy path mapping: use `Reverse Proxy` and `Gateway` read/list endpoints.
- Subdomain/host mapping: use `Subdomain`, `Host Mappings`, or `Gateway` read/list endpoints.
- Whitelist/session/IP authorization: use `Whitelist`, `Session`, and related read endpoints.
- SSL state: use the `SSL` tag and prefer status/list endpoints before any upload, activation, or delete endpoint.
- ACME state: use the `ACME` tag and prefer `/api/admin/acme/status`, `/overview`, `/config`, `/applications`, and `/jobs` style endpoints from the spec.
- Tunnel state: use `Tunnel - FRP` or `Tunnel - Cloudflared` read endpoints before start/stop/update calls.
- Security review: use `WAF`, `Gateway Logs`, `Events`, `Backoff`, `SSH Security`, and `Scanner` read endpoints.

## Configuration Updates

For config changes:

1. Read the current config or feature-specific state.
2. Present the exact field-level change.
3. Ask for confirmation.
4. Send the documented write request.
5. Read back the affected state to verify.

Common write areas include run mode, gateway, captcha, auth credential settings, auto HTTPS, default route, host mappings, protocol mappings, subdomain mode, notification rules, DDNS, WAF, SSL, ACME, tunnels, and SSH security.

### Host Mappings Write Pattern

`POST /api/admin/config/host_mappings` — pitfalls discovered in the field:

- **Body must be `{"mappings": [...]}`**, not a bare host-mapping object. Wrap the array in a `mappings` property.
- **Do NOT include `favicon` in the request body** even though `GET /api/admin/config/host_mappings` returns it. The API rejects it with `"Property 'favicon' should not be provided"`.
- **For large payloads** (base64 favicon can be 90K+), use the `post-file` subcommand instead of inline JSON:

```bash
node scripts/fn-knock-api.mjs get /api/admin/config/host_mappings > /tmp/current.json
# edit /tmp/current.json, remove favicon, wrap in {"mappings": [...]}
node scripts/fn-knock-api.mjs post-file /api/admin/config/host_mappings /tmp/mappings_update.json
```

### Quick Schema Inspection

Before constructing a POST/PUT/PATCH body, inspect the expected fields with the `schema` subcommand:

```bash
node scripts/fn-knock-api.mjs schema /api/admin/config/host_mappings
node scripts/fn-knock-api.mjs schema /api/admin/config/gateway
node scripts/fn-knock-api.mjs schema /api/admin/acme
```

This reads the live OpenAPI spec and prints required/properties for the matching path's request body.

### Gateway Host Response Pattern

`POST /api/admin/config/gateway/host-response` — to enable/disable host-specific response:

- **Body format:** `{"disabled_hosts": ["fnos.r.wxlnk.com"]}` — list the hosts to opt out of gateway host response.
- Read current state first with `GET /api/admin/config/gateway/host-response`.
- After update, verify `disabled_count` changed in the response.

## Common Diagnosis Patterns

### 7998 works but public access fails

1. Read health/config to identify deployment and run mode.
2. Inspect gateway status and mappings for the relevant mode.
3. Inspect request logs/events for whether the external request reached `7999`.
4. If no request reached the gateway, check DNS/DDNS/tunnel/firewall outside API state.
5. If a request reached the gateway, inspect auth result, route type, upstream target, WAF markers, and status.

### Subdomain service fails

1. Read run mode and subdomain/host mappings.
2. Confirm auth host and business host are configured.
3. Inspect request logs by Host and client IP.
4. Inspect SSL/DDNS/trusted proxy state if the request comes through a CDN or Edge platform.
5. Avoid creating path mappings; subdomain mode dispatches by Host.

### Reverse-proxy path fails

1. Read path mappings and default route.
2. Check longest-prefix conflict, target, auth requirement, `strip_path`, HTML rewrite, and root mode.
3. Inspect request logs for route type and upstream target.
4. Sync route only after confirmation if state suggests the gateway is stale.

### Direct raw-port access fails

1. Verify the user logged in through the gateway first.
2. Inspect whitelist/IP authorization and firewall sync state.
3. Check whether the current source IP drifted.
4. Do not treat gateway visibility as a replacement for raw-port firewall/whitelist rules.

## Backups and Restores

- Prefer export/read/list operations before import.
- Treat local backup import and directory backup import as destructive until the user confirms the source and intended restore target.
- After import, read `/api/admin/config` and the relevant feature state to verify.

## Auth APIs

Auth APIs are served from `FN_KNOCK_AUTH_BASE_URL` or `metadata.hermes.config.auth_base_url`, typically `http://127.0.0.1:7997`.

Use them only for explicit authentication-flow tasks. If an auth request requires HMAC headers, sign it only with `FN_KNOCK_HMAC_SECRET` supplied by the user.

## After Any Mutation

1. Re-read the affected state through the documented endpoint.
2. Summarize what changed and what remains unverified.
3. For gateway-facing changes, recommend checking request logs/events after a real access attempt.
4. For certs, tunnels, DDNS, SSH Security, WAF, or backup restore, explicitly report whether verification was read-only or only inferred.
