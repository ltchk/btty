# syntax=docker/dockerfile:1.7@sha256:a57df69d0ea827fb7266491f2813635de6f17269be881f696fbfdf2d83dda33e
# Source runtime derived from upstream Dockerfile.dev; application source stays unchanged.
FROM node:22.23.4-bookworm-slim@sha256:5ec23b7c622b00547753bc6ffd78085dd868a68aeb41c8e0a1418f033e13d96d
# Freeze the Debian package indexes to the original local bootstrap date.
RUN sed -i \
    -e 's|^URIs: http://deb.debian.org/debian$|URIs: https://snapshot.debian.org/archive/debian/20261213T204500Z/|' \
    -e 's|^URIs: http://deb.debian.org/debian-security$|URIs: https://snapshot.debian.org/archive/debian-security/20261213T204500Z/|' \
    -e '/^Signed-By:/a Check-Valid-Until: no' /etc/apt/sources.list.d/debian.sources \
    && apt-get update && apt-get install -y --no-install-recommends \
    g++ make python3-pip bash nginx ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN addgroup --system www \
    && adduser --system --ingroup www --home /www --shell /usr/sbin/nologin www \
    && mkdir -p /www /uploads \
    && chown -R www:www /www /var/lib/nginx
RUN npm --no-update-notifier --no-fund --global install pnpm@10.6.1 pm2@7.1.4
WORKDIR /app
ARG BTTY_PUBLIC_ORIGIN
ENV NEXT_TELEMETRY_DISABLED=1 NX_DAEMON=false CI=true \
    NEXT_PUBLIC_VERSION=v2.26.4 STORAGE_PROVIDER=local \
    FRONTEND_URL=${BTTY_PUBLIC_ORIGIN} MAIN_URL=${BTTY_PUBLIC_ORIGIN} \
    NEXT_PUBLIC_BACKEND_URL=${BTTY_PUBLIC_ORIGIN}/api \
    BACKEND_INTERNAL_URL=http://127.0.0.1:3000 \
    NEXT_PUBLIC_UPLOAD_STATIC_DIRECTORY=/uploads UPLOAD_DIRECTORY=/uploads \
    IS_GENERAL=true NODE_OPTIONS=--max-old-space-size=3072
COPY . /app
RUN --mount=type=cache,id=btty-pnpm-v10,target=/pnpm/store \
    pnpm config set store-dir /pnpm/store \
    && DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build pnpm install --frozen-lockfile --network-concurrency=4 --child-concurrency=2 --fetch-timeout=60000 --fetch-retries=1 --reporter=ndjson
RUN NODE_ENV=production pnpm run build:backend
RUN NODE_ENV=production pnpm run build:orchestrator
ARG NEXT_PUBLIC_BTTY_PHOTON_URL
ARG NEXT_PUBLIC_BTTY_TILE_URL
RUN test -n "$NEXT_PUBLIC_BTTY_PHOTON_URL" && test -n "$NEXT_PUBLIC_BTTY_TILE_URL" \
    && BTTY_LOCAL_BUILD_NO_SOURCEMAPS=1 NODE_ENV=production \
       DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build \
       JWT_SECRET=build-placeholder-not-a-runtime-secret pnpm run build:frontend
COPY infra/local/nginx.conf /etc/nginx/nginx.conf
COPY infra/local/gateway-source.conf /etc/nginx/btty-gateway.conf
RUN chmod +x /app/infra/local/entrypoint.sh
ENV NODE_ENV=production
ARG BTTY_BUILD_REVISION
LABEL org.opencontainers.image.revision=$BTTY_BUILD_REVISION
ENTRYPOINT ["/app/infra/local/entrypoint.sh"]
