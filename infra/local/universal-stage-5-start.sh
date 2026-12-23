#!/bin/sh
set -eu
if [ -f /tmp/stage5-api.pid ] && kill -0 $(cat /tmp/stage5-api.pid) 2>/dev/null && grep -Fq '/app/infra/local/universal-stage-5-preview.cjs' /proc/$(cat /tmp/stage5-api.pid)/cmdline 2>/dev/null; then
 api_pid=$(cat /tmp/stage5-api.pid)
else
 node --experimental-require-module -r /app/infra/local/universal-stage-5-overlay.cjs /app/infra/local/universal-stage-5-preview.cjs &
 api_pid=$!
fi
echo "$api_pid" > /tmp/stage5-api.pid
cd /app/apps/frontend
/app/node_modules/.bin/next start -H 0.0.0.0 -p 4200 &
frontend_pid=$!
nginx -c /stage5-nginx.conf -g 'daemon off;' &
nginx_pid=$!
trap 'kill "$api_pid" "$frontend_pid" "$nginx_pid" 2>/dev/null || true' EXIT INT TERM
while kill -0 "$api_pid" 2>/dev/null && kill -0 "$frontend_pid" 2>/dev/null && kill -0 "$nginx_pid" 2>/dev/null; do sleep 2; done
exit 1
