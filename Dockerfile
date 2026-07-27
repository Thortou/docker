# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Stage 1 — production dependencies, with the Prisma client generated in place
#
# The Prisma CLI is a real runtime dependency of this image (the entrypoint
# applies migrations), which is why it sits in `dependencies` rather than
# `devDependencies` — cherry-picking it out of a dev tree cannot work, because
# its own transitive dependencies come with it.
#
# Generating the client *here* rather than overlaying it later means the whole
# node_modules tree is copied into the runtime image exactly once. Copying it
# twice would duplicate ~95 MB of Prisma engines across two layers.
# ---------------------------------------------------------------------------
FROM oven/bun:1-alpine AS deps

WORKDIR /app

RUN apk add --no-cache openssl

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY prisma ./prisma
RUN bunx prisma generate


# ---------------------------------------------------------------------------
# Stage 2 — build
#
# `@prisma/client` is marked external: it loads a platform-specific query
# engine at runtime and does not survive bundling. Everything else (hono, zod,
# jose) ends up inside dist/server.js.
# ---------------------------------------------------------------------------
FROM oven/bun:1-alpine AS build

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY src ./src

RUN bun build src/server.ts --target=bun --outdir dist --minify --external @prisma/client


# ---------------------------------------------------------------------------
# Stage 3 — runtime
#
# Every COPY sets ownership inline. A trailing `chown -R /app` would rewrite
# every file and so duplicate the entire application — ~266 MB — into an extra
# layer, which is the single easiest way to triple a Docker image by accident.
# ---------------------------------------------------------------------------
FROM oven/bun:1-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production

# openssl: required by the Prisma query engine on Alpine.
# curl: what the compose healthcheck calls.
RUN apk add --no-cache openssl curl

COPY --from=deps --chown=bun:bun /app/node_modules ./node_modules
COPY --from=deps --chown=bun:bun /app/prisma ./prisma
COPY --from=build --chown=bun:bun /app/dist ./dist
COPY --chown=bun:bun package.json ./
COPY --chown=bun:bun --chmod=755 docker-entrypoint.sh ./

# oven/bun images ship a non-root `bun` user. Running as root in a container is
# a needless privilege escalation if the app is ever compromised.
USER bun

EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["bun", "dist/server.js"]
