---
name: claude-code-per-user-subscription
kind: recipe
summary: Run Claude Code in a container authenticated with each user's own subscription (one CLAUDE_CONFIG_DIR per user).
use_when: An AI feature billed to the end user's subscription instead of an API key.
tags: [claude-code, assinatura, ia, mcp, worker, ndjson, llm]
status: seen-in-use
checked: 2026-12-01
source: https://docs.claude.com/en/docs/claude-code/overview
---
- HTTP/NDJSON chat endpoint plus an MCP bridge back to the app; all routes need `x-worker-token` (env `CLAUDE_WORKER_TOKEN`, `CLAUDE_WORKER_URL`). No npm dependencies (Node 24 runs the TypeScript directly). `ANTHROPIC_API_KEY` is stripped at boot; runs `claude -p --tools ""` and a managed settings file denies native tools. No `env_file`; the state volume holds the logins, so never `docker compose down -v`.
- Related: CLI-as-LLM-transport with `claude setup-token` and per-company tokens.

## Example

```ts
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

delete process.env.ANTHROPIC_API_KEY; // force subscription auth

createServer((req, res) => {
	if (req.headers["x-worker-token"] !== process.env.CLAUDE_WORKER_TOKEN) {
		res.writeHead(401).end();
		return;
	}
	const userId = new URL(req.url!, "http://x").searchParams.get("user") ?? "";
	if (!/^[\w-]+$/.test(userId)) {
		res.writeHead(400).end();
		return;
	}
	let body = "";
	req.on("data", (c) => (body += c));
	req.on("end", () => {
		const configDir = `/state/users/${userId}`; // holds this user's login
		mkdirSync(configDir, { recursive: true });
		const child = spawn(
			"claude",
			["-p", body, "--tools", "", "--output-format", "stream-json", "--verbose"],
			{ env: { ...process.env, CLAUDE_CONFIG_DIR: configDir } },
		);
		res.writeHead(200, { "content-type": "application/x-ndjson" });
		child.stdout.pipe(res); // each line is one JSON event
		child.on("close", () => res.end());
	});
}).listen(8080);
```
