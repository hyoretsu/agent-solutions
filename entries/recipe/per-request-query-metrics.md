---
name: per-request-query-metrics
kind: recipe
summary: AsyncLocalStorage collector counting queries, SQL time, connection wait and Redis wait per request.
use_when: Assert query counts and latency budgets or find N+1 problems without a full APM.
tags: [metricas, n+1, observabilidade, asynclocalstorage, queries, benchmark]
status: seen-in-use
checked: 2026-12-01
source: https://nodejs.org/api/async_context.html
---
- Counts queries (auth vs business), connection wait, SQL time (union of overlapping intervals, separate from the sum of durations), Redis wait and named spans (capped at 256); adds `monitorEventLoopDelay`, pool stats and CPU usage; optional response headers behind a flag. Capture the context at operation start, never look up another request's context on completion; late work after the handler cannot mutate counters (`active` flag). Feeds [[perf-budget-benchmark-harness]].

## Example

```ts
import { AsyncLocalStorage } from "node:async_hooks";

interface Metrics { active: boolean; queryCount: number; sqlDurationMs: number; spans: { name: string; durationMs: number }[] }
const storage = new AsyncLocalStorage<Metrics>();

export const withMetrics = <R>(fn: () => R) =>
	storage.run({ active: true, queryCount: 0, sqlDurationMs: 0, spans: [] }, fn);
export const current = () => {
	const m = storage.getStore();
	return m?.active ? m : undefined;
};

export function startQuery() {
	const m = current(); // capture now
	const t0 = performance.now();
	return () => {
		if (!m?.active) return; // late completion is ignored
		m.queryCount++;
		m.sqlDurationMs += performance.now() - t0;
	};
}

export async function measure<R>(name: string, op: () => Promise<R>) {
	const m = current();
	const t0 = performance.now();
	try {
		return await op();
	} finally {
		if (m?.active && m.spans.length < 256) m.spans.push({ name, durationMs: performance.now() - t0 });
	}
}

// HTTP wrapper: run the handler inside withMetrics, then freeze and expose.
export async function handle(req: Request, next: (r: Request) => Promise<Response>) {
	return withMetrics(async () => {
		const res = await next(req);
		const m = current()!;
		m.active = false;
		res.headers.set("x-query-count", String(m.queryCount));
		return res;
	});
}
```
