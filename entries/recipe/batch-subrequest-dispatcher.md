---
name: batch-subrequest-dispatcher
kind: recipe
summary: One POST /batch endpoint that replays allowlisted sub-requests through the app's own handler.
use_when: A UI firing many small independent mutations (bulk delete, approve, mark read) with fewer round trips and no bespoke bulk endpoints.
tags: [batch, bulk, lote, requisicoes-em-lote, elysia, bun, allowlist]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Sub-requests go through the app's `handle()`, so auth, validation and transactions apply to each; only the session cookie and a header allowlist (`cookie`, `authorization`, `origin`, correlation id) are inherited. Allowlist is a method plus regex route table; paths must match `^/[a-zA-Z0-9/_-]+$` with no `//` so encoded separators cannot change dispatch.
- Limits: 50 actions, 1 MiB body streamed with a hard byte cap before parsing (413), concurrency 8 (below the DB pool of 20), unique operation ids. One failure never aborts the others and the child's private error text is not leaked. Client side: [[client-action-batch-queue]] (debounce 800 ms, 3 s max wait).

## Example

```ts
export const BATCH_MAX_ACTIONS = 50;
export const BATCH_CONCURRENCY = 8;
export const BATCH_MAX_BYTES = 1024 * 1024;

const routes: ReadonlyArray<readonly [string, RegExp]> = [
	["DELETE", /^\/(items|tags)\/[^/]+$/],
	["POST", /^\/notifications\/[^/]+\/read$/],
];
export function isBatchAction(method: string, path: string) {
	if (!/^\/[a-zA-Z0-9/_-]+$/.test(path) || path.includes("//")) return false;
	return routes.some(([m, pattern]) => m === method && pattern.test(path));
}

async function mapConcurrent<I, R>(items: I[], limit: number, run: (item: I) => Promise<R>) {
	const results = new Array<R>(items.length);
	let next = 0;
	await Promise.all(
		Array.from({ length: Math.min(limit, items.length) }, async () => {
			while (next < items.length) {
				const index = next++;
				results[index] = await run(items[index]!);
			}
		}),
	);
	return results;
}

interface Operation { id: string; method: string; path: string; body?: unknown }

export async function handleBatch(
	request: Request,
	operations: Operation[],
	handle: (request: Request) => Promise<Response>,
) {
	if (operations.length > BATCH_MAX_ACTIONS) return Response.json({ error: "Too many actions" }, { status: 422 });
	if (new Set(operations.map(o => o.id)).size !== operations.length)
		return Response.json({ error: "Operation ids must be unique" }, { status: 422 });
	const results = await mapConcurrent(operations, BATCH_CONCURRENCY, async op => {
		if (!isBatchAction(op.method, op.path)) return { id: op.id, status: 400, data: { error: "Not batchable" } };
		const headers = new Headers({ "content-type": "application/json" });
		for (const name of ["cookie", "authorization", "origin"])
			if (request.headers.has(name)) headers.set(name, request.headers.get(name)!);
		const child = new Request(new URL(op.path, request.url), {
			method: op.method,
			headers,
			body: op.body === undefined ? undefined : JSON.stringify(op.body),
		});
		try {
			const response = await handle(child);
			const text = await response.text();
			return { id: op.id, status: response.status, data: text ? JSON.parse(text) : null };
		} catch {
			return { id: op.id, status: 500, data: { error: "Action failed" } };
		}
	});
	return Response.json({ results });
}
```
