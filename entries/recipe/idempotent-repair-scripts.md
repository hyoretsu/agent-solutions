---
name: idempotent-repair-scripts
kind: recipe
summary: Operational data-fix scripts with parsed options, tests and a runbook; read-only audits refuse non-local databases.
use_when: Safe one-off production data repairs and backfills.
tags: [runbook, repair, backfill, correcao-de-dados, auditoria, scripts]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Convention: raw `process.argv` options with `--help`; **dry run by default, writes need `--apply`**; `try { await main() } catch { exitCode = 1 } finally { await closeDatabase() }`; idempotent by design (skip occupied dates, preserve existing values, return early if already applied, re-verify after writing).
- Per script patterns: one unit of work per transaction so a failure rolls back only that unit and reruns are safe; re-fetch with a lock under `--apply` and abort if it differs from the preview; write a 0600 backup first; refuse ambiguous matches (exactly one row required); `--apply` can precheck that a prerequisite DB function/trigger is current.
- Most defensive variant: single transaction with `lock_timeout` 10 s, `statement_timeout` 30 s, `LOCK TABLE ... SHARE ROW EXCLUSIVE`; `--apply` also requires `--backup=/abs/path` (flag `wx`, mode 0600) and `--expected=N` equal to the dry-run count; verifies md5 fingerprints against the backup before commit, else rolls back.
- Read-only audit: requires a dedicated `DATABASE_AUDIT_URL` on localhost (never falls back to `DATABASE_URL`), `REPEATABLE READ READ ONLY`, writes per-table `{count, digest, rows, totals}` to one JSON file.
- Gaps: no shared helper library; only the option parser is unit-tested (extract pure functions to test). Keep a runbook per script: why, dry-run-first commands, options, caveats, rerun behaviour, troubleshooting.

## Example

```ts
import { open } from "node:fs/promises";

type Tx = { query: <T>(sql: string, params?: unknown[]) => Promise<T[]> };
declare function transaction<T>(run: (tx: Tx) => Promise<T>): Promise<T>;
declare function closeDatabase(): Promise<void>;

const help = `Usage: bun run repair [--apply] [--backup=/abs/path] [--expected=N]
Dry run by default; --apply writes.`;

async function main() {
	const args = process.argv.slice(2);
	if (args.includes("--help")) return console.log(help);
	const apply = args.includes("--apply");
	const backup = args.find(a => a.startsWith("--backup="))?.slice(9);
	const expected = Number(args.find(a => a.startsWith("--expected="))?.slice(11));

	await transaction(async tx => {
		await tx.query("SET LOCAL lock_timeout = '10s'");
		await tx.query("SET LOCAL statement_timeout = '30s'");
		await tx.query('LOCK TABLE "Item" IN SHARE ROW EXCLUSIVE MODE');
		const rows = await tx.query<{ id: string }>(`SELECT id FROM "Item" WHERE broken = true`);
		console.log(`${rows.length} rows to repair`);
		if (!apply) return;
		if (!backup?.startsWith("/") || expected !== rows.length)
			throw new Error("--apply needs --backup=/abs/path and --expected=<dry-run count>");
		const file = await open(backup, "wx", 0o600); // refuses to overwrite an existing backup
		await file.writeFile(JSON.stringify(rows));
		await file.close();
		await tx.query(`UPDATE "Item" SET broken = false WHERE id = ANY($1) AND broken = true`, [rows.map(r => r.id)]);
	});
}

try {
	await main();
} catch (error) {
	console.error(error);
	process.exitCode = 1;
} finally {
	await closeDatabase();
}
```
