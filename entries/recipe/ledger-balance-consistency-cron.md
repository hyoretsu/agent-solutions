---
name: ledger-balance-consistency-cron
kind: recipe
summary: Read-only cron that checks each balance equals the sum of its append-only ledger.
use_when: Detect drift between a denormalized balance and its ledger.
tags: [ledger, saldo, reconciliacao, cron, alerta, conciliacao, consistencia]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Hourly `@Cron('0 * * * *', { timeZone })`, overlap guard (`running`), alerts deduplicated by a sorted signature of the divergent set so the same anomaly is not re-alerted, logs only a sample of ids (no PII). The balance is maintained by a DB trigger from the append-only log.

## Example

```ts
import { Cron } from "@nestjs/schedule";
import { Injectable, Logger } from "@nestjs/common";

interface Drift { id: string; balance: string; ledgerBalance: string }

@Injectable()
export class BalanceConsistencyCron {
	private readonly logger = new Logger(BalanceConsistencyCron.name);
	private running = false;
	private lastSignature: string | null = null;

	// Returns accounts whose stored balance != SUM(ledger.amount).
	constructor(private readonly findDrifts: () => Promise<Drift[]>) {}

	@Cron("0 * * * *", { timeZone: "UTC" })
	async run() {
		if (this.running) return;
		this.running = true;
		try {
			const drifts = await this.findDrifts();
			if (!drifts.length) {
				this.lastSignature = null;
				return;
			}
			const signature = drifts.map((d) => `${d.id}:${d.balance}:${d.ledgerBalance}`).sort().join("|");
			if (signature === this.lastSignature) return; // same anomaly, already alerted
			this.lastSignature = signature;
			this.logger.error(`balance-ledger-divergence: ${drifts.length} account(s)`, drifts.slice(0, 10));
		} finally {
			this.running = false;
		}
	}
}
// SQL behind findDrifts:
// SELECT a.id, a.balance, COALESCE(SUM(l.amount), 0) AS "ledgerBalance"
// FROM "Account" a LEFT JOIN "LedgerEntry" l ON l."accountId" = a.id
// GROUP BY a.id HAVING a.balance <> COALESCE(SUM(l.amount), 0);
```
