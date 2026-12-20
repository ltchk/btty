#!/bin/sh
# Targeted generation/typecheck/tests only; no application or image build.
set -eu
cd /app
cp -a /btty-source/libraries/btty /app/libraries/
cp /btty-source/libraries/nestjs-libraries/src/database/prisma/schema.prisma libraries/nestjs-libraries/src/database/prisma/schema.prisma
node_modules/.bin/prisma generate --schema libraries/nestjs-libraries/src/database/prisma/schema.prisma
node_modules/.bin/tsc --project libraries/btty/tsconfig.stage2.json
node_modules/.bin/tsc --project libraries/btty/tsconfig.content.json
node_modules/.bin/jest --config jest.config.btty.cjs --runInBand

exec node --experimental-require-module /btty-source/libraries/btty/test/content-snapshot-db.cjs
