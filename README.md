# fn-knock Skills

Hermes Agent skills for operating and understanding fn-knock / fknock / Knock 敲门.

This repository currently contains one skill:

- `fn-knock`: a self-contained runbook for diagnosing and safely operating a local fn-knock instance through its admin OpenAPI surface.

## What the Skill Teaches

The `fn-knock` skill helps an AI agent understand that fn-knock is not only a reverse-proxy panel. It models fn-knock as a self-hosted NAS/fnOS public-access security gateway with:

- unified public gateway access
- TOTP, Passkey, OIDC, captcha, sessions, and IP authorization
- subdomain, reverse-proxy, and direct run modes
- whitelist, gateway visibility, WAF, scanner defense, and SSH Security
- DDNS, SSL/ACME, FRP, Cloudflared, request logs, events, and notifications

The skill is designed to prefer read-only diagnosis first, then require confirmation before mutations such as changing run mode, firewall/whitelist state, WAF, certificates, ACME, DDNS, tunnels, backups, Web Terminal, or SSH Security.

## Layout

```text
fn-knock-skills/
├── fn-knock/
│   ├── SKILL.md
│   ├── references/
│   └── scripts/
├── LICENSE
└── README.md
```

Point Hermes at the repository root as an external skill directory. The skill folder itself is `fn-knock/`.

## Install for Hermes

Add this repository to `~/.hermes/config.yaml`:

```yaml
skills:
  external_dirs:
    - /Users/edgeware/Local/fn-knock-skills
```

Restart Hermes or reload skills, then trigger the skill with `/fn-knock` or with natural language such as:

```text
帮我检查 fn-knock 为什么 7998 后台能打开，但外网服务打不开
```

## Default Local Endpoints

The skill assumes these local defaults unless Hermes config or environment variables override them:

- Admin base URL: `http://127.0.0.1:7998`
- Admin OpenAPI URL: `http://127.0.0.1:7998/docs/json`
- Auth base URL: `http://127.0.0.1:7997`

The public gateway is usually `7999`, but deployment packages may remap host ports. For example, Docker Compose often maps admin to host `7991`, and Docker FPK may expose the gateway on host `8999`.

## Helper Script

The skill includes a local helper:

```bash
node fn-knock/scripts/fn-knock-api.mjs spec
node fn-knock/scripts/fn-knock-api.mjs tags
node fn-knock/scripts/fn-knock-api.mjs paths
node fn-knock/scripts/fn-knock-api.mjs find waf
node fn-knock/scripts/fn-knock-api.mjs get /api/admin/health
```

Optional environment variables:

- `FN_KNOCK_ADMIN_BASE_URL`
- `FN_KNOCK_ADMIN_OPENAPI_URL`
- `FN_KNOCK_AUTH_BASE_URL`
- `FN_KNOCK_HMAC_SECRET`
- `FN_KNOCK_COOKIE`
- `FN_KNOCK_DOCS_DIR`

`FN_KNOCK_HMAC_SECRET` is only used if explicitly provided. The skill instructs agents not to scrape or disclose runtime HMAC secrets, session cookies, certificate private keys, DNS provider credentials, tokens, or backup contents.

## Optional Local Docs Search

If you have the fn-knock docs repository locally, set:

```bash
export FN_KNOCK_DOCS_DIR=/Users/edgeware/Local/fn-knock-docs/docs
```

Then run:

```bash
node fn-knock/scripts/fn-knock-api.mjs docs-list
node fn-knock/scripts/fn-knock-api.mjs docs-find 子域
```

The skill itself is self-contained; local docs search is only an extra convenience.

## Development Checks

```bash
node --check fn-knock/scripts/fn-knock-api.mjs
ruby -e 'require "yaml"; s=File.read("fn-knock/SKILL.md"); y=s.split(/^---\s*$/,3)[1]; data=YAML.safe_load(y, permitted_classes: [], aliases: false); abort("bad config") unless data.dig("metadata","hermes","config").is_a?(Array); puts "frontmatter ok"'
```

When a local fn-knock server is running:

```bash
node fn-knock/scripts/fn-knock-api.mjs spec
node fn-knock/scripts/fn-knock-api.mjs tags
```

## License

MIT. See `LICENSE`.
