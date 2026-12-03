---
name: spa-static-image
kind: recipe
summary: Serve a Vite SPA from a scratch static-web-server image with offline dependency install.
use_when: Tiny frontend container with SPA fallback.
tags: [docker, spa, static-web-server, vite, buildkit]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `SERVER_FALLBACK_PAGE`; `VITE_*` as build ARGs and a build secret via `--mount=type=secret`; deps through `bun pm fetch` then `bun i --offline --frozen-lockfile`.

## Example

```dockerfile
# syntax=docker/dockerfile:1.7
FROM oven/bun:1 AS deps
WORKDIR /app
COPY package.json bun.lock ./
# Cache downloads independently of workspace manifest changes.
RUN bun pm fetch
COPY app/package.json app/package.json
RUN bun i --offline --frozen-lockfile

FROM deps AS build
WORKDIR /app
ARG NODE_ENV=production
ENV NODE_ENV=${NODE_ENV}
# Vite inlines VITE_* at build time, so they must exist here.
ARG VITE_API_URL=http://localhost:3333
ENV VITE_API_URL=${VITE_API_URL}
COPY . .
RUN --mount=type=secret,id=DATABASE_URL \
    DATABASE_URL="$(cat /run/secrets/DATABASE_URL)" bunx turbo -F app build

FROM ghcr.io/static-web-server/static-web-server:2 AS runtime
COPY --from=build /app/app/dist /public
# Scratch-based static binary: no OS packages.
ENV SERVER_ROOT=/public
ENV SERVER_PORT=3000
# SPA fallback: client-side routing handles unknown paths.
ENV SERVER_FALLBACK_PAGE=/public/index.html
EXPOSE 3000
```
