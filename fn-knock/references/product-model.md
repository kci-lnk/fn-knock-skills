# fn-knock Product Model

Use this reference when the user asks what fn-knock is, why it exists, which entrypoint to use, or how its security layers relate.

## What It Is

fn-knock / fknock / Knock 敲门 is a public-access security gateway for self-hosted NAS and fnOS services. Its goal is to reduce direct public exposure by putting identity and source checks in front of internal services.

Do not treat it as only:

- a generic reverse-proxy panel
- a WAF product
- a VPN replacement
- a DNS/DDNS tool
- an SSH proxy

The central model is: external traffic should hit a controlled gateway first, then pass authentication, session/IP authorization, visibility rules, routing rules, and optional security checks before reaching a private service.

## Core Safety Layers

Think in this order:

1. Exposure consolidation: use one public gateway instead of many raw service ports.
2. Gateway visibility: decide which regions or CIDRs can touch the gateway at all.
3. Authentication: TOTP, Passkey, OIDC, captcha, and session management prove user identity.
4. IP authorization and whitelist: decide whether the current source IP may continue.
5. Routing: path, host, direct-port, or protocol mapping sends traffic to the right local target.
6. Request logging and events: explain what happened after a request reached the gateway.
7. WAF, throttling, scanner blacklist, and SSH Security: add defense and audit layers for specific threats.

These layers are complementary. WAF does not replace login. Whitelist does not replace gateway visibility. SSH Security is separate from protocol mappings.

## Entrypoints and Ports

- `7998`: management/admin UI and admin API. The Hermes admin OpenAPI usually lives at `http://127.0.0.1:7998/docs/json`.
- `7999`: unified public gateway. This is the important external entry in most deployments.
- `7997`: auth service. Do not use by default; use only for explicit auth-flow work.
- `7996`: local Go management API. Treat as internal/local unless the user says otherwise.

Deployment variants may remap host ports:

- Docker Compose often maps host `7991` to container `7998` and host `7999` to gateway `7999`.
- Docker FPK may use host `7991` for admin and `8999` for the gateway.

Always distinguish "admin works" from "public gateway works". A healthy `7998` management UI does not prove `7999` external access, DNS, certs, or routing are correct.

## Authentication Model

Authentication protects both admin workflows and service access:

- TOTP is the base credential.
- Passkey and OIDC bind to the authenticated identity; they are not a reason to ignore TOTP/session policy.
- Successful login can authorize the current source IP depending on policy.
- Remember-me duration affects how long a session may continue and can affect IP authorization when it follows the session.
- Logout clears the current session and related automatic IP authorization.

Use auth APIs only when the user explicitly asks to debug or implement an auth flow. For normal operation, prefer admin OpenAPI state and gateway/request logs.

## Deployment Notes

- Subdomain and reverse-proxy modes are the normal choices for Web services.
- Direct mode is mainly for raw ports and depends heavily on firewall and whitelist behavior.
- Docker deployments usually have reduced host-level control. Auto HTTPS on host port `80`, SSH Security, and host firewall automation may be unavailable or limited.
- Tunnel features matter when the user has no public IP and still wants to expose the gateway.

## Agent Heuristics

- First ask: is the user talking about admin management, public gateway access, auth/session, routing, DNS/cert/tunnel, or security blocking?
- Prefer read-only inspection before proposing changes.
- Explain mode boundaries before changing mappings or ports.
- Treat any operation touching firewall, certificates, ACME, DDNS, tunnels, WAF, SSH Security, backup restore, or terminal as high risk.
