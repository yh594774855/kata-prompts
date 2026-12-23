#!/bin/bash
# Deploy the public Worker to Cloudflare via the REST API (token injected on the wire for api.cloudflare.com).
# Usage: CF_ACCOUNT=<id> scripts/deploy.sh <library-dir>   (library-dir = the PUBLIC export; never the private repo)
set -euo pipefail
cd "$(dirname "$0")/.."
LIB=${1:?public library dir}
ACC=${CF_ACCOUNT:?CF_ACCOUNT}
NAME=kata-prompts
API=https://api.cloudflare.com/client/v4/accounts/$ACC
node scripts/predeploy-snapshot.mjs
node scripts/lint.mjs --dir "$LIB" --public
node scripts/build.mjs --dir "$LIB" --out dist
npx esbuild worker/src/index.mjs --bundle --format=esm --minify-whitespace --minify-syntax --outfile=worker/dist/worker.js --log-level=warning
KV_ID=$(cat worker/.kv_id)
FORUM_KV=$(cat worker/.forum_kv_id 2>/dev/null || true)
FORUM_BIND=""
if [ -n "$FORUM_KV" ]; then FORUM_BIND="{\"type\":\"kv_namespace\",\"name\":\"FORUM\",\"namespace_id\":\"$FORUM_KV\"},"; fi
META=$(cat <<EOF
{"main_module":"worker.js","compatibility_date":"2026-11-01",
 "bindings":[$FORUM_BIND{"type":"kv_namespace","name":"INBOX","namespace_id":"$KV_ID"},
   {"type":"ratelimit","name":"RL","namespace_id":"1101","simple":{"limit":60,"period":60}},
   {"type":"ratelimit","name":"RL_WRITE","namespace_id":"1102","simple":{"limit":10,"period":60}},
   {"type":"ai","name":"AI"},
   {"type":"service","name":"RELAY","service":"hark-relay"},
   {"type":"plain_text","name":"TURNSTILE_SITEKEY","text":"$(cat worker/.turnstile_sitekey 2>/dev/null || true)"}],
 "keep_bindings":["secret_text"],"observability":{"enabled":false}}
EOF
)
curl --fail-with-body -sS -m 90 -X PUT "$API/workers/scripts/$NAME" -F "metadata=$META;type=application/json" \
  -F "worker.js=@worker/dist/worker.js;filename=worker.js;type=application/javascript+module" \
 | python3 -c 'import sys,json;d=json.load(sys.stdin);print("deploy",d["success"],d["errors"]);sys.exit(0 if d["success"] else 1)'
# keep workers.dev disabled: the custom domain is the only entry point
curl --fail-with-body -sS -m 30 -X POST "$API/workers/scripts/$NAME/subdomain" -H 'content-type: application/json' -d '{"enabled":false,"previews_enabled":false}' \
 | python3 -c 'import sys,json;d=json.load(sys.stdin);print("workers.dev off",d["success"],d["errors"]);sys.exit(0 if d["success"] else 1)'
# v0.4: daily FORUM snapshot (bak: keys, 14-day retention) at 19:00 UTC = 03:00 Beijing
curl --fail-with-body -sS -m 30 -X PUT "$API/workers/scripts/$NAME/schedules" -H 'content-type: application/json' -d '[{"cron":"0 19 * * *"}]' \
 | python3 -c 'import sys,json;d=json.load(sys.stdin);print("cron",d["success"],[s.get("cron") for s in d["result"]["schedules"]] if d["success"] else d["errors"]);sys.exit(0 if d["success"] else 1)'
