---
name: cent-allocation-proration
kind: recipe
summary: Integer-cents money maths: proportional split without drift, proration, month-end-safe renewal dates, basis-point fees.
use_when: Split a total over shares, prorate a plan change, advance billing periods or apply percentage and fixed fees.
tags: [dinheiro, centavos, rateio, pro-rata, arredondamento, recorrencia, basis-points, decimal, money]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `allocateCents` splits an integer total proportionally; the floor remainder goes to the largest share, so parts always sum to the total.
- `calculateProration` uses `Prisma.Decimal`, counts started days (`ceil`), rounds the ratio to 10 places and the amount to 2, HALF_UP. `advanceBillingPeriod` adds months/years clamped to the last day of the month, in UTC. Assert `periodEnd > periodStart` and non-negative safe integers.
- Fees: percentages in basis points, fixed fees in cents, with a port test to keep rounding identical across codebases. Not a decimal library on its own: see [[finance-domain-package]] for the float caveat.

## Example

```ts
// Split an integer total over shares proportionally; parts always sum to the total.
export function allocateCents(total: number, shares: { id: string; weight: number }[]) {
	const positive = shares.filter((s) => s.weight > 0);
	const base = positive.reduce((sum, s) => sum + s.weight, 0);
	if (!positive.length || total <= 0) return [];
	const parts = positive.map((s) => ({
		id: s.id,
		weight: s.weight,
		cents: Math.floor((total * s.weight) / base),
	}));
	const rest = total - parts.reduce((sum, p) => sum + p.cents, 0);
	const largest = parts.reduce((a, b) => (b.weight > a.weight ? b : a));
	largest.cents += rest;
	return parts.filter((p) => p.cents > 0).map(({ id, cents }) => ({ id, cents }));
}

// Add months in UTC, clamping to the last day of the target month (Jan 31 + 1 month = Feb 28/29).
export function addMonthsClamped(date: Date, months: number): Date {
	const y = date.getUTCFullYear();
	const m = date.getUTCMonth() + months;
	const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
	return new Date(Date.UTC(y, m, Math.min(date.getUTCDate(), lastDay)));
}

// Basis-point percentage fee plus fixed fee, all in integer cents (round half up).
export const feeCents = (amount: number, bps: number, fixed: number) =>
	Math.floor((amount * bps + 5000) / 10_000) + fixed;
```
