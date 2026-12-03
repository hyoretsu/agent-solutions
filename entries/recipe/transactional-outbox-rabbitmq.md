---
name: transactional-outbox-rabbitmq
kind: recipe
summary: Outbox written in the DB transaction, leased by a publisher to RabbitMQ, with idempotent consumers and DLQ.
use_when: Reliable at-least-once domain events or jobs after a DB write.
tags: [outbox, fila, queue, rabbitmq, worker, idempotencia, dlq, eventos, unit-of-work]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Rows are claimed with `FOR UPDATE SKIP LOCKED` (batches of 25, 30 s lease token) and published via `amqplib`; on success `publishedAt` is set, on failure the lease clears and `availableAt` moves 5 s ahead. Consumers use transactional receipts, bounded retries and a DLQ; handlers must be idempotent.
- Every queue/exchange/Redis key goes through a service-namespace helper. The outbox row stores an OTel `telemetryContext` so traces link across the queue. `afterCommit` is for best-effort effects only. Separate API and worker entrypoints. Complements [[queue-messaging-rabbitmq-kafka]].
- Webhook-queue ops notes: publisher confirms with a 10 s timeout (a timed-out publish can still arrive later, so keep event signatures and atomic settlement guards); consumers use prefetch 1; after 3 attempts messages go to `<queue>.failed`, replayed manually; outbound notifications time out at 5 s; status polling every 5 s with its own overlap guard. See [[rabbitmq-durable-queue-local-fallback]] and [[sse-status-stream-db-recheck]].

## Example

```ts
// Table "OutboxEvent": id, type, payload jsonb, createdAt, availableAt, publishedAt, leaseToken, leaseUntil
type Db = { query<T>(sql: string, params?: unknown[]): Promise<T[]> };
type Event = { id: string; type: string; payload: unknown };

// 1) Inside the business transaction:
export async function append(tx: Db, e: Event) {
	await tx.query(`INSERT INTO "OutboxEvent"(id, type, payload) VALUES ($1,$2,$3)`, [e.id, e.type, JSON.stringify(e.payload)]);
}

// 2) In the worker loop:
export async function publishBatch(db: Db, publish: (e: Event) => Promise<void>) {
	const token = crypto.randomUUID();
	const rows = await db.query<Event>(
		`UPDATE "OutboxEvent" SET "leaseToken"=$1, "leaseUntil"=NOW()+INTERVAL '30 seconds'
		 WHERE id IN (SELECT id FROM "OutboxEvent"
		   WHERE "publishedAt" IS NULL AND "availableAt"<=NOW() AND ("leaseUntil" IS NULL OR "leaseUntil"<NOW())
		   ORDER BY "createdAt" FOR UPDATE SKIP LOCKED LIMIT 25)
		 RETURNING id, type, payload`,
		[token],
	);
	for (const e of rows) {
		try {
			await publish(e); // amqp channel.publish with confirms
			await db.query(`UPDATE "OutboxEvent" SET "publishedAt"=NOW(), "leaseToken"=NULL, "leaseUntil"=NULL WHERE id=$1 AND "leaseToken"=$2`, [e.id, token]);
		} catch {
			await db.query(`UPDATE "OutboxEvent" SET "availableAt"=NOW()+INTERVAL '5 seconds', "leaseToken"=NULL, "leaseUntil"=NULL WHERE id=$1 AND "leaseToken"=$2`, [e.id, token]);
		}
	}
	return rows.length;
}
```
