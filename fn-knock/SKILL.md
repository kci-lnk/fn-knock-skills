---
name: fn-knock
description: Understand, diagnose, and safely operate fn-knock / fknock / Knock 敲门, a self-hosted NAS/fnOS public-access security gateway. Use for questions about fn-knock concepts, run modes, admin OpenAPI, 7998/7999/7997 entrypoints, subdomain mode, reverse proxy mode, direct mode, auth, whitelist, WAF, DDNS, SSL/ACME, tunnels, SSH Security, gateway logs, events, and safe configuration changes.
version: 0.2.0
metadata:
  hermes:
    tags: [fn-knock, fknock, fnos, nas, gateway, openapi, devops]
    category: devops
    config:
      - key: fn_knock.admin_base_url
        description: Base URL for the local fn-knock server-admin API.
        default: http://127.0.0.1:7998
        prompt: fn-knock admin base URL
      - key: fn_knock.admin_openapi_url
        description: OpenAPI JSON URL for the fn-knock admin API.
        default: http://127.0.0.1:7998/docs/json
        prompt: fn-knock admin OpenAPI URL
      - key: fn_knock.auth_base_url
        description: Base URL for the fn-knock auth service; use only for explicit auth-flow work.
        default: http://127.0.0.1:7997
        prompt: fn-knock auth service base URL
      - key: fn_knock.confirm_mutations
        description: Require user confirmation before non-read-only fn-knock operations.
        default: true
        prompt: Confirm fn-knock mutations before execution
---

# fn-knock Hermes Agent Skill

Use this skill to understand what fn-knock is, decide how to diagnose it, and operate a local fn-knock instance through the documented admin API.

## Core Model

fn-knock is not just a reverse-proxy panel. Treat it as a public-access security layer for self-hosted NAS/fnOS services: one gateway, pre-authentication, session/IP authorization, source visibility controls, optional WAF, SSH protection, request logs, and events/notifications.

Load `references/product-model.md` when the user asks what fn-knock is, why it exists, which port matters, or how the safety layers fit together.

## Default Workflow

1. Identify the user's target: concept explanation, diagnosis, read-only inspection, or configuration change.
2. If run mode matters, load `references/run-modes.md` before choosing an API workflow.
3. If the feature area is unclear, load `references/feature-map.md` to map the concept to OpenAPI tags and docs.
4. Read the admin OpenAPI document from `fn_knock.admin_openapi_url` before selecting endpoints.
5. Prefer the documented admin API under `fn_knock.admin_base_url`; use auth APIs only for explicit auth-flow work.
6. Use `references/api-workflows.md` to choose the smallest read or write workflow.
7. Use `references/safety.md` before any write, delete, import, install, restart, certificate, tunnel, firewall, WAF, terminal, or SSH Security action.
8. For mutations, show the method, path, and JSON body, explain the likely effect, and wait for user confirmation when `fn_knock.confirm_mutations` is true.

## Reference Routing

- Product identity, trust boundary, entrypoints, and safety layers: `references/product-model.md`.
- Subdomain vs reverse proxy vs direct mode decisions and mode-specific risks: `references/run-modes.md`.
- Feature-to-API-tag map for auth, whitelist, SSL/ACME, DDNS, tunnels, WAF, logs, events, SSH Security, stream mappings, and Web Terminal: `references/feature-map.md`.
- Troubleshooting by symptom: `references/troubleshooting.md`.
- API calling patterns and verification loops: `references/api-workflows.md`.
- Mutation confirmation and sensitive data handling: `references/safety.md`.

## API Helpers

### Single-endpoint client

The optional helper at `scripts/fn-knock-api.mjs` can fetch the spec and call local APIs:

```bash
node scripts/fn-knock-api.mjs spec
node scripts/fn-knock-api.mjs tags
node scripts/fn-knock-api.mjs paths
node scripts/fn-knock-api.mjs find waf
node scripts/fn-knock-api.mjs schema /api/admin/config/host_mappings   # inspect request body schema
node scripts/fn-knock-api.mjs get /api/admin/health
node scripts/fn-knock-api.mjs post /api/admin/system/time/check
node scripts/fn-knock-api.mjs post-file /api/admin/config/host_mappings /tmp/body.json  # large body from file
```

### Full-system scan

`scripts/fn-knock-scan.sh` — calls 15+ read-only endpoints in one shot, produces a concise status report:

```bash
bash scripts/fn-knock-scan.sh
```

Override defaults with:

- `FN_KNOCK_ADMIN_BASE_URL`
- `FN_KNOCK_ADMIN_OPENAPI_URL`
- `FN_KNOCK_AUTH_BASE_URL`
- `FN_KNOCK_HMAC_SECRET`
- `FN_KNOCK_COOKIE`
- `FN_KNOCK_DOCS_DIR`

`FN_KNOCK_HMAC_SECRET` is only used when explicitly provided. Do not fetch runtime-injected secrets from the auth UI or from `__fn-knock/runtime-hmac-secret`.

## Important Boundaries

- Treat `http://127.0.0.1:7998/docs/json` as the source of truth for admin endpoints.
- Treat `7998` as the management/admin entrypoint, `7999` as the public gateway, `7997` as auth service internals, and `7996` as local Go management API unless the user's deployment explicitly differs.
- Do not assume auth endpoints are part of the admin OpenAPI surface. Use auth APIs only when the user explicitly asks for authentication flow work.
- Do not expose HMAC secrets, session cookies, tokens, certificate private keys, or provider credentials in replies.
- Prefer read-only endpoints for diagnosis. Escalate to mutation only after the user confirms the intended change.
- Do not invent endpoints. If the OpenAPI spec does not contain the operation, ask to inspect source code or use a documented alternative.
