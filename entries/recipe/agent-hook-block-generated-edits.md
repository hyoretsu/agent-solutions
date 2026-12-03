---
name: agent-hook-block-generated-edits
kind: recipe
summary: PreToolUse hook shared by Claude Code and Codex that denies edits to generated paths with a regeneration hint.
use_when: Agents must never hand-edit generated SDK, Prisma output, route trees or Tauri gen directories.
tags: [claude-hooks, codex, codegen, bloquear-edicao, agentes, generated]
status: seen-in-use
checked: 2026-12-01
source: https://docs.claude.com/en/docs/claude-code/hooks
---
- Each generated-path pattern carries a regeneration hint; the hook reads the JSON payload from stdin, exits 2 with the reason on stderr to deny, and treats malformed input as allow. Wire the same script for Claude Code (`PreToolUse` hook in `.claude/settings.json`, matcher for edit/write tools) and for Codex (`.codex/hooks.json`). Codex reports edits as an `apply_patch` envelope in `tool_input.command` (`*** Add File: path` lines), Claude as `tool_input.file_path`. Standalone piece of [[monorepo-agent-tooling]].

## Example

```ts
import { isAbsolute, relative, resolve, sep } from "node:path";

const root = resolve(import.meta.dir, "../..");
const generated = [
	{ pattern: /^frontend\/src\/lib\/api\/generated\//, hint: "Run the SDK generate script." },
	{ pattern: /^packages\/sql\/out\//, hint: "Run `bun run export` in packages/sql." },
	{ pattern: /\.gen\.ts$/, hint: "Regenerate through the build." },
];
const patchHeader = /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm;

interface Payload {
	cwd?: string;
	tool_input?: { command?: unknown; file_path?: unknown; notebook_path?: unknown };
}

export function editedPaths({ tool_input: input }: Payload) {
	const paths: string[] = [];
	for (const key of ["file_path", "notebook_path"] as const)
		if (typeof input?.[key] === "string") paths.push(input[key] as string);
	if (typeof input?.command === "string")
		for (const match of input.command.matchAll(patchHeader)) paths.push(match[1].trim());
	return paths;
}

if (import.meta.main) {
	let payload: Payload = {};
	try {
		payload = JSON.parse((await Bun.stdin.text()) || "{}");
	} catch {} // malformed input must never block the agent
	for (const path of editedPaths(payload)) {
		const repoPath = relative(root, isAbsolute(path) ? path : resolve(payload.cwd ?? process.cwd(), path))
			.split(sep)
			.join("/");
		const hit = generated.find(({ pattern }) => pattern.test(repoPath));
		if (hit) {
			console.error(`Blocked: ${repoPath} is generated. ${hit.hint}`);
			process.exit(2);
		}
	}
}
```
