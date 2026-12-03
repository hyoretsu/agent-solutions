---
name: perf-budget-benchmark-harness
kind: recipe
summary: Reproducible API benchmarking with budgets (p95 and query counts per route) on an isolated compose stack.
use_when: Performance acceptance gates that cannot be gamed.
tags: [benchmark, p95, load-test, orcamento-de-desempenho, performance, openapi]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Isolated docker-compose stack with a derived-port single source of truth and a dedicated-database name guard; fixtures of 10, 10k and 100k rows; budgets are cold and hot p95 plus query counts per route (hot reads: 0 SQL, p95 < 100 ms). Official run: 3 rounds, at least 25 samples, loads 1/5/20; diagnostic runs never count as acceptance.
- Route inventory is generated from the OpenAPI spec with a source SHA-256; the runner refuses a stale inventory and missing metrics never become zero. External HTTP is blocked; only the business date is frozen ([[business-date-session-setting]]). Query counts come from [[per-request-query-metrics]].

## Example

```ts
import { createHash } from "node:crypto";

type Budget = { coldP95Ms: number; hotP95Ms: number; maxQueries: number };
const budgets: Record<string, Budget> = {
	"GET /accounts": { coldP95Ms: 300, hotP95Ms: 100, maxQueries: 0 },
};

const p95 = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.ceil(xs.length * 0.95) - 1];

export function assertFreshInventory(specJson: string, inventorySha: string) {
	if (createHash("sha256").update(specJson).digest("hex") !== inventorySha) throw new Error("stale inventory");
}

export async function bench(route: string, url: string, samples = 25) {
	if (!new URL(url).hostname.endsWith("localhost")) throw new Error("refusing non-isolated target");
	const times: number[] = [];
	let queries: number | undefined;
	for (let i = 0; i < samples; i++) {
		const start = performance.now();
		const res = await fetch(url);
		times.push(performance.now() - start);
		const header = res.headers.get("x-query-count");
		if (header === null) throw new Error("missing metrics must never count as zero");
		queries = Number(header);
	}
	const b = budgets[route];
	const failures = [];
	if (p95(times) > b.hotP95Ms) failures.push(`p95 ${p95(times).toFixed(1)}ms > ${b.hotP95Ms}`);
	if ((queries ?? 0) > b.maxQueries) failures.push(`queries ${queries} > ${b.maxQueries}`);
	return failures;
}
```
