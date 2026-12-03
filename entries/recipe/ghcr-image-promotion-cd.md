---
name: ghcr-image-promotion-cd
kind: recipe
summary: Build images once per commit, promote beta to stable by retagging, migrate service gates the app.
use_when: CD for Docker images and Tauri apps with beta/stable channels and deploy-time migrations.
tags: [cd, ci, github-actions, ghcr, docker, compose, migrate, beta, stable, release, turbo, affected, caddy]
status: seen-in-use
checked: 2026-12-01
source: https://docs.github.com/packages/working-with-a-github-packages-registry/working-with-the-container-registry
---
- Pushes to main publish `sha-<commit>` and `beta` images; a `vX.Y.Z` tag retags them `stable` and `X.Y.Z` with no rebuild, and there is no `latest`. Workflows: CI, beta, stable, apps. CI builds only affected packages (Turbo `--affected`) through composite actions.
- Production compose runs a one-shot `migrate` service; `api` and `worker` `depends_on` it with `service_completed_successfully`. Migrations must be backward compatible; pin the same `sha-` tag for app and migrate. Hardening seen: `read_only`, `cap_drop: ALL`, `no-new-privileges`. Caddy-docker-proxy labels and external networks front it.
- `VITE_API_URL`/`VITE_APP_URL` are inlined at build time (beta and stable share one backend). Tauri: beta versions `X.Y.Z-beta.<run>`, `tauri.conf.json` holds the upcoming version, Google Play upload is separate. Nothing deploys to servers automatically.
- Hand-written SQL migrator variant: files in a transaction, a `schema_migrations` table, advisory lock, `MIGRATE_BASELINE` on first run. An `IMAGE_TAG` env selects the channel in compose.

## Example

```yaml
# beta.yml: build once per commit
on: { push: { branches: [main] } }
jobs:
  build:
    runs-on: ubuntu-latest
    permissions: { contents: read, packages: write }
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with: { registry: ghcr.io, username: "${{ github.actor }}", password: "${{ secrets.GITHUB_TOKEN }}" }
      - uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: |
            ghcr.io/${{ github.repository }}_api:sha-${{ github.sha }}
            ghcr.io/${{ github.repository }}_api:beta
# stable.yml (on tag v*): promote without rebuilding
#   docker buildx imagetools create -t ghcr.io/OWNER/app_api:stable -t ghcr.io/OWNER/app_api:${VERSION} ghcr.io/OWNER/app_api:sha-${SHA}
# ---- compose.production.yaml ----
services:
  migrate:
    image: ghcr.io/owner/app_migrate:${IMAGE_TAG}
    restart: "no"
  api:
    image: ghcr.io/owner/app_api:${IMAGE_TAG}
    depends_on: { migrate: { condition: service_completed_successfully } }
    read_only: true
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
```
