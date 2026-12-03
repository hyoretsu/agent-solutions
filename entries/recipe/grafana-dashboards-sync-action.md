---
name: grafana-dashboards-sync-action
kind: recipe
summary: GitHub Action pushing dashboard JSON from git to the Grafana HTTP API on merge.
use_when: Dashboards as code with an external Grafana.
tags: [grafana, github-actions, dashboards, as-code]
status: seen-in-use
checked: 2026-12-01
source: https://grafana.com/docs/grafana/latest/developers/http_api/dashboard/
---
- `jq` deletes `.id`, adds `overwrite:true` and optional `folderUid`; `GRAFANA_URL` optional (missing skips), `GRAFANA_TOKEN` service-account token with dashboard write, `GRAFANA_FOLDER_UID` variable; concurrency `cancel-in-progress: false`; `paths:` filter on the dashboards directory; `curl --fail-with-body`. See [[otel-observability]].

## Example

```yaml
name: Grafana dashboards
on:
  push:
    branches: [main]
    paths: [observability/grafana/dashboards/**]
  workflow_dispatch:
permissions:
  contents: read
concurrency:
  group: grafana-dashboards
  cancel-in-progress: false
jobs:
  sync:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v5
      - name: Sync dashboards through the Grafana API
        env:
          GRAFANA_URL: ${{ vars.GRAFANA_URL || secrets.GRAFANA_URL }}
          GRAFANA_TOKEN: ${{ secrets.GRAFANA_TOKEN }}
          GRAFANA_FOLDER_UID: ${{ vars.GRAFANA_FOLDER_UID }}
        run: |
          set -euo pipefail
          if [ -z "${GRAFANA_URL:-}" ] || [ -z "${GRAFANA_TOKEN:-}" ]; then
            echo "::notice::Grafana not configured; skipping."; exit 0
          fi
          shopt -s nullglob
          for file in observability/grafana/dashboards/*.json; do
            payload="$(jq --arg folder "${GRAFANA_FOLDER_UID:-}" \
              'del(.id) | {dashboard: ., overwrite: true, message: "Sync from CI"} + (if $folder != "" then {folderUid: $folder} else {} end)' \
              "$file")"
            curl -sS --fail-with-body --max-time 30 -X POST "${GRAFANA_URL%/}/api/dashboards/db" \
              -H "Authorization: Bearer $GRAFANA_TOKEN" \
              -H "Content-Type: application/json" \
              -d "$payload"
          done
```
