#!/bin/sh
set -eu
if [ "$#" -gt 0 ]; then
  exec "$@"
fi
: "${DATABASE_URL:?DATABASE_URL is required}"
: "${JWT_SECRET:?JWT_SECRET is required}"
mkdir -p /uploads
# A failed migration, edited history or schema drift must prevent all workers.
node /app/infra/local/migrate.cjs
exec pm2-runtime /app/infra/local/ecosystem.config.cjs
