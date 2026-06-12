# fn-knock Agent Safety Rules

## Confirmation Required

Ask for explicit confirmation before:

- Any non-GET/HEAD request.
- Deleting, clearing, importing, restoring, resetting, uninstalling, installing, starting, stopping, restarting, deploying, syncing, or force logging out.
- Changing run mode, firewall, gateway, proxy mappings, host mappings, WAF, SSL, ACME, DDNS, tunnels, terminal, auth credentials, notification providers, or SSH security.
- Reading or returning sensitive material such as private keys, provider credentials, session cookies, HMAC secrets, TOTP secrets, backup archives, terminal output containing secrets, or certificate private keys.

Before confirmation, show:

- method and path
- JSON body or command
- affected feature area
- expected effect
- rollback or recovery hint when available

## Secrets

- Never call `__fn-knock/runtime-hmac-secret` to obtain a signing secret.
- Never infer or scrape `window.__FN_KNOCK_HMAC_SECRET__`.
- Only use `FN_KNOCK_HMAC_SECRET` if the user or environment explicitly provides it.
- Redact values named like `secret`, `token`, `password`, `key`, `private`, `cookie`, `authorization`, or `credential` unless the user specifically asks to inspect that exact value.

Sensitive fn-knock values include DNS provider credentials, ACME account material, certificate private keys, notification provider tokens, OIDC client secrets, Passkey/TOTP secrets, HMAC secrets, session cookies, backup archives, and terminal output that may contain credentials.

## Safer Defaults

- Prefer `GET` endpoints and state summaries.
- For write operations, use the smallest documented request body.
- Re-read state after a mutation and report the result.
- If an endpoint is not present in `/docs/json`, do not invent it. Ask the user for permission to inspect source code or use a documented alternative.
- Treat terminal APIs as high risk; never run shell commands through fn-knock terminal APIs without the user's exact command and confirmation.

## High-Risk fn-knock Actions

Treat these as high risk even if the API call looks small:

- Run-mode changes, because they can alter how external traffic reaches services.
- Gateway visibility changes, because they can lock out legitimate users before auth.
- Whitelist and firewall sync changes, especially in direct mode.
- Clearing SSH firewall or disabling SSH Security, because it affects host SSH exposure.
- Enabling, disabling, or raising WAF protection, because it can block valid application traffic.
- Deleting WAF/custom rule files or clearing WAF/request logs, because evidence may be lost.
- Uploading, activating, deleting, or clearing certificates.
- Deleting ACME applications/jobs/certs or changing DNS-01 provider credentials.
- DDNS writes, because they can move public traffic to a different IP.
- Starting/stopping FRP or Cloudflared tunnels, because they affect external reachability.
- Backup import/restore, because it can overwrite multiple feature areas.
- Web Terminal commands, because they execute on the host/container.
- Notification provider writes, because tokens and external delivery endpoints are sensitive.

## Mode-Specific Cautions

- Subdomain mode: do not add path mappings as a fix for Host routing problems; inspect host mappings and DNS first.
- Reverse-proxy mode: do not change `strip_path`, HTML rewrite, or root mode without explaining how the upstream app may be affected.
- Direct mode: do not assume login alone opens raw service ports; whitelist and firewall sync are part of the behavior.
- Docker: host firewall, SSH Security, and Auto HTTPS behavior may be limited; do not promise host-level effects without verifying support.

## Safe Response Pattern

For risky requests, respond with a compact confirmation request:

```text
I can do this, but it changes <feature>.
Planned call: <METHOD> <PATH>
Body: <redacted JSON>
Expected effect: <effect>
Risk: <lockout/data loss/exposure risk>
Please confirm before I run it.
```

If the user asked only for advice, do not perform the mutation.
