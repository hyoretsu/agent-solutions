---
name: migration-baseline-guard
kind: recipe
summary: Migration runner that refuses to baseline a live database without a contract marker and checks schema-hash ancestry.
use_when: Safe adoption of a migration tool on an existing database.
tags: [migracoes, baseline, schema-hash, guarda, prisma, ancestor]
status: seen-in-use
checked: 2026-12-01
source: https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining
---
- Refuses to baseline a database that has tables but no contract marker (`prisma_contract.marker`); ancestor check over the migration directory graph (from/to hashes in each migration's metadata) before applying; telemetry disabled; `DATABASE_URL` required. Partly read. See [[prisma]].

## Example

```ts
import { Client } from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");

const db = new Client({ connectionString: url });
await db.connect();
let current: string | undefined;
try {
	const reg = await db.query("SELECT to_regclass('contract.marker')::text AS marker");
	if (reg.rows[0].marker) {
		const r = await db.query("SELECT core_hash FROM contract.marker WHERE space = 'app'");
		current = r.rows[0]?.core_hash;
	}
	if (!current) {
		const t = await db.query(
			"SELECT count(*)::text AS count FROM information_schema.tables WHERE table_schema = 'public'",
		);
		if (Number(t.rows[0].count) > 0)
			throw new Error("Database has tables but no marker; baseline refused before mutation");
	}
} finally {
	await db.end();
}

/** Is `ancestor` reachable from `target` in the migration graph? migrations: [{from,to}] */
function isAncestor(migrations: { from: string; to: string }[], ancestor: string, target: string) {
	const seen = new Set<string>();
	const stack = [target];
	while (stack.length) {
		const node = stack.pop()!;
		if (node === ancestor) return true;
		if (seen.has(node)) continue;
		seen.add(node);
		for (const m of migrations) if (m.to === node) stack.push(m.from);
	}
	return false;
}

// current marker unknown to the graph => refuse before mutating:
// if (current && !isAncestor(graph, current, targetHash)) throw new Error("Unknown marker");
process.env.DO_NOT_TRACK = "1"; // disable tool telemetry before spawning the migrator
```
