---
name: consumer-dedup-receipts
kind: recipe
summary: Postgres inbox table keyed by (consumer, eventId) with a lease token for exactly-once-effective consumers.
use_when: Handle at-least-once messages idempotently without Redis.
tags: [idempotencia, inbox, deduplicacao, lease, consumer, receipts, postgres]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Table `ConsumerReceipt(consumer, eventId, lockedUntil, leaseToken, completedAt, attempts, lastError, updatedAt)` with a primary key on `(consumer, eventId)`. `INSERT ... ON CONFLICT DO UPDATE ... WHERE completedAt IS NULL AND lease expired` returns claimed, busy or completed. Lease token with `renew`, `complete` (fails if the lease was lost) and `release` (records error and attempt count); default lease 90 s. Consumer-side counterpart of [[transactional-outbox-rabbitmq]].

## Example

```ts
type Query = <T>(sql: string, params: unknown[]) => Promise<T[]>;

export class ConsumerDeduplicator {
	constructor(private query: Query) {}

	async claim(consumer: string, eventId: string, leaseMs = 90_000) {
		const token = crypto.randomUUID();
		const rows = await this.query<{ claimed: boolean }>(
			`INSERT INTO "ConsumerReceipt" ("consumer","eventId","lockedUntil","leaseToken")
			 VALUES ($1,$2, now() + ($3 * interval '1 millisecond'), $4)
			 ON CONFLICT ("consumer","eventId") DO UPDATE SET
			   "lockedUntil" = EXCLUDED."lockedUntil", "leaseToken" = EXCLUDED."leaseToken", "updatedAt" = now()
			 WHERE "ConsumerReceipt"."completedAt" IS NULL
			   AND ("ConsumerReceipt"."lockedUntil" IS NULL OR "ConsumerReceipt"."lockedUntil" < now())
			 RETURNING true AS "claimed"`,
			[consumer, eventId, leaseMs, token],
		);
		if (rows[0]?.claimed) return { result: "claimed" as const, token };
		const existing = await this.query<{ completedAt: Date | null }>(
			`SELECT "completedAt" FROM "ConsumerReceipt" WHERE "consumer"=$1 AND "eventId"=$2`,
			[consumer, eventId],
		);
		return { result: existing[0]?.completedAt ? ("completed" as const) : ("busy" as const) };
	}

	async complete(consumer: string, eventId: string, token: string) {
		const rows = await this.query(
			`UPDATE "ConsumerReceipt" SET "completedAt"=now(), "lockedUntil"=NULL, "updatedAt"=now()
			 WHERE "consumer"=$1 AND "eventId"=$2 AND "leaseToken"=$3 AND "lockedUntil" > now() RETURNING "eventId"`,
			[consumer, eventId, token],
		);
		if (!rows.length) throw new Error("Lease lost");
	}

	async release(consumer: string, eventId: string, token: string, error: unknown) {
		await this.query(
			`UPDATE "ConsumerReceipt" SET "lockedUntil"=NULL, "lastError"=$3, "attempts"="attempts"+1, "updatedAt"=now()
			 WHERE "consumer"=$1 AND "eventId"=$2 AND "leaseToken"=$4`,
			[consumer, eventId, error instanceof Error ? error.message : String(error), token],
		);
	}
}
```
