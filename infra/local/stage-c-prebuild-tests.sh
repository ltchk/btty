#!/bin/sh
# Compile backend in a disposable B image; run real C tests on a restored DB.
set -eu
cd /app
cp /btty-source/package.json /btty-source/pnpm-workspace.yaml /btty-source/tsconfig*.json .
cp -a /btty-source/apps /btty-source/libraries .
/app/node_modules/.bin/prisma generate --schema libraries/nestjs-libraries/src/database/prisma/schema.prisma
cd apps/backend
/app/node_modules/.bin/nest build
cd /app
exec node --experimental-require-module --test libraries/btty/test/compiled-master.test.cjs libraries/btty/test/compiled-editorial.test.cjs
