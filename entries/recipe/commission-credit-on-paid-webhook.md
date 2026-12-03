---
name: commission-credit-on-paid-webhook
kind: recipe
summary: Credit commissions/fees when a payment webhook confirms, with a fixed-fee snapshot and non-blocking failures.
use_when: Split or commission accounting driven by payment webhooks.
tags: [comissao, afiliado, split, liquidacao, taxa-fixa, webhook, snapshot]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- **Snapshot at checkout:** freeze the fixed fee on the order (`fixed-fee-largest-remainder-v1`): split across items proportionally to gross using BigInt integer cents and the largest-remainder method (ties by item id) so shares sum exactly; reject non-integer cents, zero gross, duplicate ids. Freeze attribution `{affiliateId, linkId, commissionRate, rateSource: BOOK | UNCONFIRMED}` per item; a missing rate is `UNCONFIRMED`, never back-filled, and skips commission.
- **Credit on paid webhook:** skip if a settlement manifest exists, attribution invalid, rate <= 0, self-purchase or affiliate is the owner. In one transaction `SELECT ... FOR UPDATE` the order, re-validate frozen evidence against the persisted item, insert the commission with a unique key (orderId, itemId) so duplicates (Prisma P2002) are ignored, and insert a delivery row `PENDING` with a frozen JSON snapshot including a `referenceId`.
- **Durable delivery:** a retry job claims delivery rows with a 1 min lease and `FOR UPDATE SKIP LOCKED`, posts a ledger entry using `referenceId` as idempotency key, marks `ACKNOWLEDGED` or `RETRY` (next attempt +5 min, sanitized error). See [[db-leased-retry-queue]].
- **Settlement manifest variant:** build and store a manifest (gross, per-item fixed fee, owner, affiliate rate in basis points, buyer, snapshot), validate CPF/CNPJ digits, send it to the payment service which allocates, then verify `sha256(canonical sorted-key JSON)` equals the returned hash and bind with compare-and-set (409 on conflict). Refuse if a legacy commission already exists (no double pay).
- Gotchas: a legacy path computed commission with float `toFixed(2)`; a local `REVERSED` status did not send an upstream reversal. Related: [[cent-allocation-proration]].

## Example

```ts
interface Item {
	id: string;
	grossCents: bigint;
}

/** Split a fixed fee across items proportionally to gross; shares sum exactly. */
export function allocateFixedFee(feeCents: bigint, items: Item[]): Map<string, bigint> {
	if (new Set(items.map((i) => i.id)).size !== items.length) throw new Error("duplicate item ids");
	const total = items.reduce((s, i) => s + i.grossCents, 0n);
	if (total <= 0n) throw new Error("zero gross");

	const rows = items.map((i) => {
		const num = feeCents * i.grossCents;
		return { id: i.id, base: num / total, rem: num % total };
	});
	let left = feeCents - rows.reduce((s, r) => s + r.base, 0n);

	// largest remainder first; ties broken by item id for determinism
	const order = [...rows].sort((a, b) =>
		a.rem === b.rem ? a.id.localeCompare(b.id) : a.rem > b.rem ? -1 : 1,
	);
	for (const r of order) {
		if (left-- <= 0n) break;
		r.base += 1n;
	}
	return new Map(rows.map((r) => [r.id, r.base]));
}

// Webhook handler sketch (Prisma-style)
// await db.$transaction(async (tx) => {
//   const [order] = await tx.$queryRaw`SELECT * FROM "Order" WHERE id = ${id} FOR UPDATE`;
//   for (const item of order.items) {
//     if (!item.rate || item.rate <= 0 || item.rateSource === "UNCONFIRMED") continue;
//     try {
//       await tx.commission.create({ data: { orderId: id, itemId: item.id, ... } });
//       await tx.delivery.create({ data: { status: "PENDING", referenceId: `${id}:${item.id}`, snapshot } });
//     } catch (e) { if (e.code !== "P2002") throw e; } // duplicate webhook: ignore
//   }
// });
```
