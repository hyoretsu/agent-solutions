---
name: dev-container-selfheal-compose
kind: recipe
summary: One dev container (API, worker, frontend) that restarts itself when migrations or health fail.
use_when: A dev compose with hot migrations, no Docker socket and no host watcher.
tags: [docker, compose, dev, healthcheck, migracao, caddy, restart]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- A watcher script polls the migration/schema files every 5 s and, after two identical observations of a change, signals PID 1 (TERM) so `restart: unless-stopped` reruns startup and migrations. Polling works where inotify is unreliable (bind mounts, atomic saves). Env `DEV_WATCH_ROOT`, `DEV_WATCH_INTERVAL`, `DEV_WATCH_PID`.
- The compose healthcheck runs a probe (API, frontend, Postgres, Redis, RabbitMQ; 5 s timeout, `redirect: "error"`) and kills PID 1 after 3 consecutive failures past a 300 s start grace period. Caddy labels on an external `proxy` network; the container runs as the host user.

## Example

```sh
#!/bin/sh
# migration-watch.sh: run inside the container
set -eu
cd "${DEV_WATCH_ROOT:-/app}"
interval=${DEV_WATCH_INTERVAL:-5}
target=${DEV_WATCH_PID:-1}

fingerprint() {
  find migrations schema.prisma -type f -exec sha256sum {} \; | LC_ALL=C sort | sha256sum
}

baseline=$(fingerprint); previous=$baseline
while sleep "$interval"; do
  current=$(fingerprint)
  # two identical observations let multi-file writes settle
  if [ "$current" != "$baseline" ] && [ "$current" = "$previous" ]; then
    echo 'Migration files changed; restarting container.'
    kill -TERM "$target"; exit 0
  fi
  previous=$current
done

# healthcheck.sh (compose: healthcheck.test = ["CMD", "/app/healthcheck.sh"])
#   if probe passes: echo 0 > /tmp/failures; exit 0
#   if now - started < 300: exit 1
#   failures=$((failures+1)); echo $failures > /tmp/failures
#   [ "$failures" -ge 3 ] && kill -TERM 1
#   exit 1
```
