---
name: client-action-batch-queue
kind: recipe
summary: Client queue that coalesces many small mutations into one POST /batch.
use_when: A list UI firing many small DELETE/POST calls, with fewer round trips and kept ordering and abort semantics.
tags: [batching, coalescing, debounce, abortsignal, ky, lote]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Debounce 800 ms, max wait 3000 ms, 50 actions and 1 MiB per batch (server side: [[batch-subrequest-dispatcher]]). Only allow-listed method+path regexes batch (`isBatchAction`, paths `^/[a-zA-Z0-9/_-]+$`). Identical method/path/body calls share one promise; `batchActionsOverlap` keeps conflicting paths out of one queue; `drainActionBatches(path)` flushes before a form submit.
- Queues keyed by identity, headers and timeout; a session change cancels all with a `SessionChangedError`. A response missing any operation id rejects the chunk. Network errors become `ConnectivityError` ("not confirmed, refresh first"); 400/401/403/413/422/429 rethrown as-is. Chunks split by byte size, sent in parallel.

## Example

```ts
export interface Operation { id: string; method: string; path: string; body?: unknown }
export interface Result { id: string; status: number; data: unknown }
interface Entry { op: Operation; resolve: (r: Result) => void; reject: (e: unknown) => void }

const MAX_ACTIONS = 50, MAX_BYTES = 1024 * 1024, DEBOUNCE_MS = 800, MAX_WAIT_MS = 3000;

export class ActionBatchQueue {
	private pending: Entry[] = [];
	private debounce?: ReturnType<typeof setTimeout>;
	private deadline?: ReturnType<typeof setTimeout>;
	private shared = new Map<string, Promise<Result>>();

	constructor(private send: (ops: Operation[]) => Promise<Result[]>) {}

	enqueue(op: Operation): Promise<Result> {
		const key = JSON.stringify([op.method, op.path, op.body]);
		const existing = this.shared.get(key); // identical calls share one promise
		if (existing) return existing;
		const promise = new Promise<Result>((resolve, reject) => {
			this.pending.push({ op, resolve, reject });
			clearTimeout(this.debounce);
			this.debounce = setTimeout(() => this.flush(), DEBOUNCE_MS);
			this.deadline ??= setTimeout(() => this.flush(), MAX_WAIT_MS);
			if (this.pending.length >= MAX_ACTIONS) this.flush();
		});
		this.shared.set(key, promise);
		const done = () => this.shared.delete(key);
		void promise.then(done, done);
		return promise;
	}

	flush() {
		clearTimeout(this.debounce);
		clearTimeout(this.deadline);
		this.debounce = this.deadline = undefined;
		const entries = this.pending.splice(0);
		const chunks: Entry[][] = [];
		for (const entry of entries) {
			const last = chunks.at(-1);
			const size = (list: Entry[]) => JSON.stringify({ operations: list.map(e => e.op) }).length;
			if (last && last.length < MAX_ACTIONS && size([...last, entry]) <= MAX_BYTES) last.push(entry);
			else chunks.push([entry]);
		}
		for (const chunk of chunks)
			void this.send(chunk.map(e => e.op)).then(
				results => {
					const byId = new Map(results.map(r => [r.id, r]));
					if (chunk.some(e => !byId.has(e.op.id))) {
						chunk.forEach(e => e.reject(new Error("Incomplete batch response; refresh before retrying")));
						return;
					}
					chunk.forEach(e => e.resolve(byId.get(e.op.id)!));
				},
				error => chunk.forEach(e => e.reject(error)),
			);
	}
}
```
