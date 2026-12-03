---
name: turbo-affected-ci-matrix
kind: recipe
summary: Detect job computes affected packages per task via turbo --affected --dry-run=json and emits dynamic matrices.
use_when: Monorepo CI running type-check, build and tests only where changes landed.
tags: [turborepo, github-actions, matrix, affected, monorepo-ci]
status: seen-in-use
checked: 2026-12-01
source: https://turborepo.com/docs/reference/run#--affected
---
- Diff base is the last successful beta run's SHA so superseded pushes lose nothing; an empty matrix fails a job, so guard with `if: != '[]'`; on main image builds replace package builds; turbo dry-run JSON needs a large `maxBuffer`; actions pinned by SHA; CI is a `workflow_call` reused by the beta workflow; a script asks turbo `--affected --dry=json` which packages define each task. See [[monorepo-agent-tooling]].

## Example

```yaml
jobs:
  detect:
    runs-on: ubuntu-latest
    outputs:
      tasks: ${{ steps.affected.outputs.tasks }}
    steps:
      - uses: actions/checkout@v5
        with: { fetch-depth: 0 }
      - name: Resolve diff base
        id: base
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          PR_BASE: ${{ github.event.pull_request.base.sha }}
        run: |
          base=$PR_BASE
          if [ -z "$base" ]; then
            base=$(gh run list --workflow beta.yml --branch "$GITHUB_REF_NAME" --event push               --status success --limit 1 --json headSha --jq '.[0].headSha // empty' || true)
          fi
          echo "sha=$base" >> "$GITHUB_OUTPUT"
      - name: Compute affected packages
        id: affected
        env:
          TURBO_SCM_BASE: ${{ steps.base.outputs.sha }}
        run: |
          # script runs `turbo run <task> --affected --dry=json` per task and prints
          # tasks={"build":["pkg-a"],"check-types":["pkg-a","pkg-b"]}
          bun run scripts/affected-packages.ts check-types build >> "$GITHUB_OUTPUT"

  build:
    needs: detect
    if: toJSON(fromJSON(needs.detect.outputs.tasks).build) != '[]'   # empty matrix fails the job
    strategy:
      matrix:
        package: ${{ fromJSON(needs.detect.outputs.tasks).build }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - run: bunx turbo run build -F ${{ matrix.package }}
```
