#!/bin/sh
set -eu
mkdir /tmp/btty-check
cd /tmp/btty-check
cp /btty-source/package.json /btty-source/tsconfig*.json .
cp -a /btty-source/apps /btty-source/libraries .
ln -s /app/node_modules node_modules
/app/node_modules/.bin/prisma generate --schema libraries/nestjs-libraries/src/database/prisma/schema.prisma
exec /app/node_modules/.bin/tsc --noEmit --incremental false --project apps/backend/tsconfig.build.json
