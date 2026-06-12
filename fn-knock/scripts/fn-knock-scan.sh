#!/usr/bin/env bash
# fn-knock Full System Scan
# Calls all key read-only diagnostic endpoints and produces a concise status report.
# Requires: node (for fn-knock-api.mjs), python3 (for formatting).
# Usage:  bash scripts/fn-knock-scan.sh
# Override defaults: export FN_KNOCK_ADMIN_BASE_URL=http://127.0.0.1:7998

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API="$SCRIPT_DIR/fn-knock-api.mjs"
ADMIN="${FN_KNOCK_ADMIN_BASE_URL:-http://127.0.0.1:7998}"

echo "=== fn-knock System Scan ==="
echo "Admin: $ADMIN"
echo ""

# 1. Health
echo "--- Health ---"
node "$API" get /api/admin/healthz 2>/dev/null && echo "" || echo "(healthz unavailable)"

# 2. Config overview
echo "--- Config Overview ---"
node "$API" get /api/admin/config 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
print(f\"  Mode: {d.get('run_type','?')}  Submode: {d.get('reverse_proxy_submode','?')}\")
print(f\"  Root domain: {d.get('subdomain_mode',{}).get('root_domain','?')}\")
print(f\"  Default route: {d.get('default_route','?')}\")
print(f\"  Default tunnel: {d.get('default_tunnel','?')}\")
" 2>/dev/null || echo "(config unavailable)"

# 3. Dashboard stats
echo "--- Dashboard ---"
node "$API" get /api/admin/dashboard/stats 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
now = d.get('now', {}); totals = d.get('totals', {})
print(f\"  Online: {now.get('online','?')}  Traffic in/out: {totals.get('inBytes',0)}/{totals.get('outBytes',0)}  Errors(1d/1w): {d.get('errors',{}).get('error5xx1d','?')}/{d.get('errors',{}).get('error5xx1w','?')}\")
" 2>/dev/null || echo "(dashboard unavailable)"

# 4. SSL
echo "--- SSL ---"
node "$API" get /api/admin/ssl/status 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
print(f\"  Enabled: {d.get('enabled','?')}  Active: {d.get('active_cert_id','none')[:40]}  Mode: {d.get('deployment_mode','?')}\")
" 2>/dev/null || echo "(ssl unavailable)"

# 5. ACME
echo "--- ACME ---"
node "$API" get /api/admin/acme/status 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
print(f\"  Installed: {d.get('installed','?')}  Version: {d.get('version','?')}  Email: {d.get('account_email','?')}\")
" 2>/dev/null || echo "(acme unavailable)"

# 6. DDNS
echo "--- DDNS ---"
node "$API" get /api/admin/ddns/status 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
print(f\"  Enabled: {d.get('enabled','?')}  Provider: {d.get('provider','?')}  Interval: {d.get('updateIntervalMinutes','?')}m  Scope: {d.get('updateScope','?')}\")
last = d.get('lastCheck', {})
print(f\"  Last check: {last.get('outcome','?')} - {str(last.get('message',''))[:80]}\")
" 2>/dev/null || echo "(ddns unavailable)"

# 7. WAF
echo "--- WAF Gateway Status ---"
node "$API" get /api/admin/waf/status 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
print(f\"  Enabled: {d.get('enabled','?')}  Mode: {d.get('mode','?')}  Loaded: {d.get('loaded','?')}  Pending events: {d.get('pending_events',0)}\")
" 2>/dev/null || echo "(waf unavailable)"

# 8. SSH Security
echo "--- SSH Security ---"
node "$API" get /api/admin/ssh-security/config 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
cfg = d.get('config', {}); summary = d.get('summary', {})
print(f\"  Enabled: {cfg.get('enabled','?')}  Threshold: {cfg.get('failed_login_threshold','?')} failures/{cfg.get('window_minutes','?')}min  Block: {cfg.get('block_duration_value','?')}{cfg.get('block_duration_unit','?')}\")
blocks = summary.get('active_block_count', summary.get('activeBlockCount', '?'))
print(f\"  Active blocks: {blocks}\")
" 2>/dev/null || echo "(ssh-security unavailable)"

# 9. Whitelist
echo "--- IP Whitelist ---"
node "$API" get /api/admin/whitelist/ 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', [])
if isinstance(d, list):
    for item in d:
        print(f\"  {item.get('ip','?')}  ({item.get('comment','')}) source={item.get('source','?')} expires={item.get('expireAt','?')}\")
    if not d:
        print('  (empty)')
elif isinstance(d, dict):
    items = d.get('items', d.get('list', d.get('data', [])))
    if isinstance(items, list):
        for item in items:
            print(f\"  {item.get('ip','?')}  ({item.get('comment','')}) source={item.get('source','?')}\")
        if not items:
            print('  (empty)')
" 2>/dev/null || echo "(whitelist unavailable)"

# 10. Scanner blacklist
echo "--- Scanner Blacklist ---"
node "$API" get /api/admin/scanner/blacklist 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
items = d.get('items', d.get('list', d.get('data', [])))
if isinstance(items, list):
    for item in items:
        if isinstance(item, dict):
            print(f\"  {item.get('ip','?')}\")
        else:
            print(f\"  {item}\")
    print(f\"  Total: {len(items)}\")
" 2>/dev/null || echo "(scanner blacklist unavailable)"

# 11. Backoff
echo "--- Login Backoff ---"
node "$API" get /api/admin/backoff/list 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', [])
if isinstance(d, list):
    print(f\"  Banned IPs: {len(d)}\")
    for item in d:
        if isinstance(item, dict):
            print(f\"    {item.get('ip','?')}  until={item.get('until','?')}\")
elif isinstance(d, dict):
    items = d.get('items', d.get('list', []))
    print(f\"  Banned IPs: {len(items)}\")
" 2>/dev/null || echo "(backoff unavailable)"

# 12. Tunnels
echo "--- FRP ---"
node "$API" get /api/admin/frpc/status 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
print(f\"  Initialized: {d.get('initialized','?')}  Running: {d.get('running','?')}  Instances: {d.get('total','?')}  Running: {d.get('running_count','?')}\")
" 2>/dev/null || echo "(frp unavailable)"

echo "--- Cloudflared ---"
node "$API" get /api/admin/system/cloudflared/status 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
print(f\"  Downloaded: {d.get('downloaded','?')}  Platform: {d.get('platform','?')}\")
" 2>/dev/null || echo "(cloudflared unavailable)"

# 13. Host Mappings count
echo "--- Host Mappings ---"
node "$API" get /api/admin/config/host_mappings 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', [])
if isinstance(d, list):
    print(f\"  Total host mappings: {len(d)}\")
    for item in d:
        title = item.get('title', item.get('host', '?'))
        host = item.get('host', '?')
        auth = 'auth' if item.get('use_auth') else 'no-auth'
        print(f\"    {host}  ->  {item.get('target','?')}  [{auth}]  ({title})\")
elif isinstance(d, dict):
    items = d.get('host_mappings', d.get('items', []))
    print(f\"  Total host mappings: {len(items)}\")
    for item in items:
        print(f\"    {item.get('host','?')}  ->  {item.get('target','?')}\")
" 2>/dev/null || echo "(host mappings unavailable)"

# 14. Events count
echo "--- Events ---"
node "$API" get '/api/admin/events/?page=1&pageSize=1' 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
total = d.get('total', d.get('totalCount', '?'))
print(f\"  Total events: {total}\")
" 2>/dev/null || echo "(events unavailable)"

# 15. Gateway logs count
echo "--- Gateway Logs ---"
node "$API" get '/api/admin/gateway-logs/entries?page=1&pageSize=1' 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin).get('data', {})
total = d.get('total', '?')
dates = d.get('available_dates', [])
print(f\"  Today: {total} entries  Available dates: {len(dates)}\")
" 2>/dev/null || echo "(gateway logs unavailable)"

echo ""
echo "=== Scan Complete ==="
