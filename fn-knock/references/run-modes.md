# fn-knock Run Modes

Use this reference when choosing or diagnosing subdomain mode, reverse-proxy mode, or direct mode.

## Quick Decision

- Choose subdomain mode for public Web services when the user has a domain or can put multiple subdomains in front of the gateway. This is the preferred mainline for most Web access.
- Choose reverse-proxy mode when the user has no public IP, uses FRP/Cloudflared/another upstream reverse proxy, or needs multiple services under one external entry by path.
- Choose direct mode only when the user must expose raw original ports and is prepared to rely on firewall and whitelist synchronization.

If a user asks "which mode should I use?", recommend subdomain mode first for Web services with a domain, reverse-proxy mode for tunnel/no-public-IP cases, and direct mode for unavoidable raw-port services.

## Subdomain Mode

Core model:

- External requests use hosts such as `auth.example.com`, `fnos.example.com`, and `alist.example.com`.
- All hosts ultimately point at the fn-knock gateway, usually port `7999`.
- The gateway dispatches by Host, not by URL path.
- The auth service usually has its own auth subdomain.

Good for:

- multiple browser-accessible services
- cleaner public URLs
- EdgeOne/ESA/CDN fronting
- wildcard DNS and wildcard TLS certificates

Watch for:

- old path mappings left over from reverse-proxy mode
- wrong auth URL or parent domain
- real-client-IP headers when behind EdgeOne/ESA/CDN
- Passkey RP domain choices
- strict whitelist settings on a host mapping

## Reverse-Proxy Mode

Core model:

- External requests enter one gateway URL/port and dispatch by path prefix.
- Path mappings decide target, auth requirement, prefix stripping, HTML rewriting, and root behavior.
- Longest-prefix matching usually determines which mapping wins.

Good for:

- no public IP
- FRP or Cloudflared tunnel
- one external entry that fans out to several services
- services that tolerate path-prefix deployment

Watch for:

- path conflict and prefix order
- target URL/port mismatch
- `strip_path` and HTML rewrite mismatch
- root-mode collisions
- stale Go gateway route sync
- upstream app returning its own `4xx/5xx`

## Direct Mode

Core model:

- The user logs in through the fn-knock gateway, usually `7999`.
- Login can add the current source IP to the whitelist.
- After authorization, the user reaches original service ports directly.
- Firewall and whitelist synchronization are central.

Good for:

- unavoidable raw original ports
- legacy tools that cannot be reverse proxied
- temporary controlled exposure

Watch for:

- current source IP drift
- whitelist expiration
- firewall sync failure
- gateway visibility only affecting `7999`, not every raw service port
- Docker deployments where host firewall automation is limited

## Mode Switching Risks

Treat run-mode changes as high-risk writes:

- Reverse proxy to direct: verify firewall/whitelist behavior and make sure the user knows raw service ports become relevant.
- Reverse proxy to subdomain: clean old path mappings and confirm DNS/auth subdomain plan.
- Direct to subdomain: plan auth domain, business subdomains, DNS, certs, and whether original ports should be closed.
- Any tunnel-related mode change: verify FRP/Cloudflared state because tunnel pages and processes may depend on reverse-proxy mode.

Before changing mode, read current config and summarize: current mode, intended mode, public entrypoint, affected mappings, and rollback idea.
