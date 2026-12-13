#!/bin/sh
set -eu
if [ "$#" -gt 0 ]; then
  exec "$@"
fi
: "${DATABASE_URL:?DATABASE_URL is required}"
: "${JWT_SECRET:?JWT_SECRET is required}"
mkdir -p /uploads
# Match upstream schema initialization using the already installed pinned Prisma.
pnpm exec prisma db push --skip-generate --schema ./libraries/nestjs-libraries/src/database/prisma/schema.prisma
exec pm2-runtime /app/infra/local/ecosystem.config.cjs
