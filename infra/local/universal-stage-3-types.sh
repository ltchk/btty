#!/bin/sh
set -eu
cd /app
cp -a /btty-source/libraries/btty /app/libraries/
cp /btty-source/libraries/nestjs-libraries/src/database/prisma/schema.prisma libraries/nestjs-libraries/src/database/prisma/schema.prisma
mkdir -p apps/backend/src/btty
cp /btty-source/apps/backend/src/btty/*.ts apps/backend/src/btty/
node_modules/.bin/prisma generate --schema libraries/nestjs-libraries/src/database/prisma/schema.prisma
node_modules/.bin/tsc --project libraries/btty/tsconfig.stage3.json
node_modules/.bin/tsc --project libraries/btty/tsconfig.content.json
if [ "${STAGE3_TYPE_ONLY:-0}" = "1" ]; then exit 0; fi
exec node_modules/.bin/jest --config jest.config.btty.cjs --runInBand libraries/btty/test/content-contracts.spec.ts libraries/btty/test/snapshot-envelope.spec.ts
