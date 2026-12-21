#!/bin/sh
set -eu
cd /app
cp -a /btty-source/libraries/btty /app/libraries/
cp /btty-source/jest.config.btty.cjs /app/jest.config.btty.cjs
cp /btty-source/apps/frontend/src/components/btty/time.ts /app/apps/frontend/src/components/btty/time.ts
cp /btty-source/apps/frontend/src/components/layout/set.timezone.tsx /app/apps/frontend/src/components/layout/set.timezone.tsx
cp /btty-source/libraries/nestjs-libraries/src/database/prisma/schema.prisma libraries/nestjs-libraries/src/database/prisma/schema.prisma
cp /btty-source/libraries/nestjs-libraries/src/database/prisma/posts/posts.repository.ts libraries/nestjs-libraries/src/database/prisma/posts/posts.repository.ts
cp /btty-source/apps/backend/src/btty/*.ts apps/backend/src/btty/
node_modules/.bin/prisma generate --schema libraries/nestjs-libraries/src/database/prisma/schema.prisma
node_modules/.bin/tsc --project libraries/btty/tsconfig.stage3.json
node_modules/.bin/tsc --project libraries/btty/tsconfig.content.json
exec node_modules/.bin/jest --config jest.config.btty.cjs --runInBand --json --outputFile=/stage5-report/units.json
