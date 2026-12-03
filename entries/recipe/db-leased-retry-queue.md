---
name: db-leased-retry-queue
kind: recipe
summary: Postgres-only multi-replica job queue: SKIP LOCKED claim, crash-safe lease, exponential backoff.
use_when: Reliable retries and job processing without a broker.
tags: [postgres, skip-locked, lease, retry, backoff, fila, reenvio, idempotente, poller]
status: seen-in-use
checked: 2026-12-01
source: https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE
---
- A timed poller claims rows with `SELECT ... FOR UPDATE SKIP LOCKED LIMIT n` in a CTE and pushes `nextAttemptAt` +5 min in the same `UPDATE ... RETURNING`, so the lease survives a crash. Re-check each row's precondition before sending. Backoff `min(1h, 30s * 2^min(attempts,7))`. Delete rows on permanent errors (HTTP 404/410).
- A 15 s interval poller plus an in-process `processing` guard; a no-op unless its env is set. Same idea with a `lockToken` and 120 s lease in a conversion-event worker. Broker alternative: [[transactional-outbox-rabbitmq]].

Concrete application (notification deliveries): a durable delivery table (status, attempts, `nextAttemptAt`, `lockedUntil`); a CTE `FOR UPDATE SKIP LOCKED ... LIMIT 20` claims due rows and sets a 2-minute lock; adapters are injected; expired or permanent push destinations are handled separately.

## Example

```ts
import type { PrismaClient } from "@prisma/client";

interface Job { id: string; attempts: number; payload: unknown }
let processing = false;

export async function poll(db: PrismaClient, send: (job: Job) => Promise<"ok" | "retry" | "permanent">) {
	if (processing) return;
	processing = true;
	try {
		// Claim and lease in one statement: nextAttemptAt moves forward, so a crash just lets the row reappear later.
		const jobs = await db.$queryRaw<Job[]>`
			WITH claimed AS (
				SELECT id FROM "Job" WHERE status = 'PENDING' AND "nextAttemptAt" <= now()
				ORDER BY "nextAttemptAt" LIMIT 20 FOR UPDATE SKIP LOCKED
			)
			UPDATE "Job" j SET "nextAttemptAt" = now() + interval '5 minutes', attempts = j.attempts + 1
			FROM claimed WHERE j.id = claimed.id RETURNING j.id, j.attempts, j.payload`;
		for (const job of jobs) {
			const result = await send(job);
			if (result === "ok" || result === "permanent") {
				await db.job.delete({ where: { id: job.id } });
			} else {
				const delayMs = Math.min(3_600_000, 30_000 * 2 ** Math.min(job.attempts, 7));
				await db.job.update({ where: { id: job.id }, data: { nextAttemptAt: new Date(Date.now() + delayMs) } });
			}
		}
	} finally {
		processing = false;
	}
}
setInterval(() => void poll(db, send), 15_000);
declare const db: PrismaClient;
declare const send: Parameters<typeof poll>[1];
```
