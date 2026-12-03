---
name: finance-domain-package
kind: library
summary: Shared pure finance logic: Money, card statements/installments, recurrence, loans, forecasts.
use_when: Loan simulator, installment/invoice-cycle logic or a recurrence engine.
tags: [financiamento, parcelas, emprestimo, recorrencia, orcamento, moeda, money, forecast]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Modules in a shared workspace package: `money`, `credit-card`, `credit-purchase`, `recurrence(-projection)`, `loan*`, `monthly-budget`, `daily-forecast`, `card-forecast`, `country-currencies`, `crypto-assets`. Deps `cron-validate`, `cldr-core`, `date-fns`. Pure functions only, so both backend and frontend import them.
- `Money` is `{ amount: number, currency }` with per-currency precision tables (ISO digits via `Intl.NumberFormat().resolvedOptions().maximumFractionDigits`, crypto decimals registered by code, default 8), not a decimal library: watch float error. Convert to integer minor units at boundaries and fail instead of truncating; split converted amounts by cumulative rounding so parts conserve the total.

## Example

```ts
export interface Money {
	amount: number;
	currency: string;
}

const cryptoDecimals = new Map<string, number>([["BTC", 8], ["ETH", 18], ["USDC", 6]]);

export function currencyDigits(code: string): number {
	const currency = code.trim().toUpperCase();
	if (!/^[A-Z0-9]{2,12}$/.test(currency)) throw new RangeError("Invalid currency");
	const registered = cryptoDecimals.get(currency);
	if (registered !== undefined) return registered;
	return /^[A-Z]{3}$/.test(currency)
		? (new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2)
		: 8;
}

/** Strict: throws when the amount does not fit the currency's precision. */
export function toMinorUnits(amount: number, currency: string): number {
	const scale = 10 ** currencyDigits(currency);
	const units = Math.round(amount * scale);
	if (!Number.isFinite(amount) || !Number.isSafeInteger(units) || Math.abs(units / scale - amount) > 1e-8)
		throw new RangeError(`Amount incompatible with ${currency} precision`);
	return units;
}

export const fromMinorUnits = (units: number, currency: string) => units / 10 ** currencyDigits(currency);

/** Split a total into n parts that always add up to the total (remainder goes to the first parts). */
export function splitInstallments(total: Money, n: number): Money[] {
	const units = toMinorUnits(total.amount, total.currency);
	const base = Math.floor(units / n);
	const extra = units - base * n;
	return Array.from({ length: n }, (_, i) => ({
		currency: total.currency,
		amount: fromMinorUnits(base + (i < extra ? 1 : 0), total.currency),
	}));
}
```
