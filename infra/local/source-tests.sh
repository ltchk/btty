#!/bin/sh
# Run inside the existing source image, network=none, with the checkout mounted
# read-only at /btty-source. Never copy .local/.secrets/.git into the test layer.
set -eu
mkdir -p /tmp/btty-source/infra/local
cd /tmp/btty-source
cp /btty-source/package.json /btty-source/tsconfig*.json /btty-source/jest.config.btty.cjs .
cp -a /btty-source/libraries .
ln -s /app/node_modules node_modules
exec /app/node_modules/.bin/jest --config jest.config.btty.cjs --runInBand
