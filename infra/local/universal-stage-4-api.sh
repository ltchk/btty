#!/bin/sh
set -eu
cd /app
cp /btty-source/libraries/nestjs-libraries/src/database/prisma/schema.prisma libraries/nestjs-libraries/src/database/prisma/schema.prisma
node_modules/.bin/prisma generate --schema libraries/nestjs-libraries/src/database/prisma/schema.prisma
exec node --experimental-require-module /btty-source/libraries/btty/test/delivery-content-api-db.cjs
