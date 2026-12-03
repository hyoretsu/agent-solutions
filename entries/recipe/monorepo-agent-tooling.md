---
name: monorepo-agent-tooling
kind: recipe
summary: Bun/Turbo monorepo template with Lefthook gates, commitlint, knip and shared agent hooks and worktree scripts.
use_when: Bootstrap a new project with the same quality gates and agent setup as the others.
tags: [turbo, lefthook, commitlint, knip, agents, worktree, template, monorepo, hooks]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Pieces: `lefthook.yml`, `lint-staged.config.mjs`, scripts for staged validation, worktree setup, a disposable test runner and affected-package detection, an `agent-hooks` folder (e.g. a script that blocks edits to generated files, wired for both Claude Code and Codex), `knip.json`, `turbo.jsonc`, a project-scaffolding guide. A template-sync list file propagates template changes to downstream projects.
- Worktree setup does a frozen Bun install through `flock` slots (`WORKTREE_INSTALL_SLOTS`, default 2) so concurrent worktrees do not saturate CPU. Start new projects from the template rather than wiring this by hand.

## Example

```yaml
# lefthook.yml
pre-commit:
  parallel: false
  commands:
    validate:
      run: bun scripts/validate-staged.ts {staged_files}
    lint-staged:
      run: bunx lint-staged
commit-msg:
  commands:
    commitlint:
      run: bunx commitlint --edit {1}

# .claude/settings.json (JSON): block edits to generated files before they happen
#   hooks.PreToolUse = [{ matcher: "Edit|Write",
#     hooks: [{ type: "command", command: "bun scripts/agent-hooks/block-generated-edits.ts" }] }]
```
