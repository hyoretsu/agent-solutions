---
name: offline-first-sqlite-dual-executor
kind: recipe
summary: One SqlExecutor interface: Tauri SQLite plugin on desktop, sql.js + IndexedDB on the web.
use_when: An app that works offline with local SQL on web and Tauri with identical repository code.
tags: [sqlite, sql.js, indexeddb, offline, tauri-plugin-sql, local-first, executor, banco-local]
status: seen-in-use
checked: 2026-12-01
source: https://v2.tauri.app/plugin/sql/
---
- `isTauri()` (`__TAURI_INTERNALS__` in `window`) lazily imports a Tauri executor (`@tauri-apps/plugin-sql`, rewrites `?` placeholders to `$1,$2`) or a web executor (`sql.js`, snapshot persisted to IndexedDB). Schema statements run once at startup; the executor is memoized. `exportSnapshot`/`importSnapshot` feed [[google-drive-appdata]].

## Example

```ts
export interface SqlExecutor {
	execute(sql: string, params?: unknown[]): Promise<void>;
	select<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

const SCHEMA_STATEMENTS = [
	"CREATE TABLE IF NOT EXISTS item (id TEXT PRIMARY KEY, name TEXT NOT NULL)",
];

export const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

let executorPromise: Promise<SqlExecutor> | undefined;

async function build(): Promise<SqlExecutor> {
	const executor = isTauri()
		? await import("./tauri-executor").then(m => m.createTauriExecutor())
		: await import("./web-executor").then(m => m.createWebExecutor());
	for (const statement of SCHEMA_STATEMENTS) await executor.execute(statement);
	return executor;
}

// Lazy + memoized: one executor per runtime.
export const getExecutor = () => (executorPromise ??= build());

// tauri-executor: convert `?` placeholders to `$1, $2...`
import Database from "@tauri-apps/plugin-sql";
export async function createTauriExecutor(): Promise<SqlExecutor> {
	const db = await Database.load("sqlite:app.db");
	const pg = (sql: string) => { let i = 0; return sql.replace(/\?/g, () => `$${++i}`); };
	return {
		execute: async (sql, params = []) => void (await db.execute(pg(sql), params)),
		select: <T,>(sql: string, params: unknown[] = []) => db.select<T[]>(pg(sql), params),
	};
}
```
