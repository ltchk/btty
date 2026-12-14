#!/bin/sh
set -eu
cd /app
cp /btty-source/package.json /btty-source/pnpm-workspace.yaml /btty-source/tsconfig*.json /btty-source/jest.config.btty*.cjs .
cp -a /btty-source/apps /btty-source/libraries .
cp /btty-source/infra/local/frontend-style-mock.cjs infra/local/
export NODE_ENV=test
export NODE_OPTIONS=--max-old-space-size=3072
NODE_OPTIONS="--max-old-space-size=3072 --require /btty-source/infra/local/frontend-dom.cjs" /app/node_modules/.bin/jest --config jest.config.btty-frontend.cjs --runInBand
/app/node_modules/.bin/jest --config jest.config.btty.cjs --runInBand
printf '%s\n' 'Checking frontend types'
/app/node_modules/.bin/tsc --project apps/frontend/tsconfig.json --noEmit --incremental --tsBuildInfoFile /btty-check-cache/frontend.tsbuildinfo
printf '%s\n' 'Compiling backend'
cd apps/backend
/app/node_modules/.bin/nest build
cd /app
exec node --experimental-require-module --test libraries/btty/test/compiled-workspace.test.cjs libraries/btty/test/compiled-canonical.test.cjs libraries/btty/test/compiled-master.test.cjs libraries/btty/test/compiled-editorial.test.cjs libraries/btty/test/compiled-delivery.test.cjs libraries/btty/test/compiled-safety.test.cjs
