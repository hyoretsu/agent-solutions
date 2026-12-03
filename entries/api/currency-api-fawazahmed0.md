---
name: currency-api-fawazahmed0
kind: api
summary: Free keyless dated FX rates (fiat and crypto) served as static JSON from a CDN.
use_when: Get daily or historical exchange rates without an API key.
tags: [cambio, cotacao, moeda, fx, exchange-rate, currency, historico, gratis]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/fawazahmed0/exchange-api
---
- URL patterns tried in order: `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{date}/v1/{endpoint}.json` and `https://{date}.currency-api.pages.dev/v1/{endpoint}.json`. `date` is `YYYY-MM-DD` or `latest`; endpoints `currencies` or `currencies/{code}` (lowercase 3-letter code).
- Payload for `currencies/usd`: `{ date: "YYYY-MM-DD", usd: { brl: 5.1, ... } }`. Check `payload.date` equals the requested date, keep only positive finite numbers with 3-letter keys, and require base = 1.
- Fallback to the second mirror applies to transport and validation failures alike; both 404 means "no rate for that date". Cache per (date, base currency) and put calls behind a shared concurrency limit (see [[distributed-circuit-breaker]]).

## Example

```ts
export async function fetchRates(date: string, base: string): Promise<Record<string, number>> {
	const code = base.toLowerCase();
	if (date !== "latest" && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RangeError("Invalid date");
	const urls = [
		`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/${code}.json`,
		`https://${date}.currency-api.pages.dev/v1/currencies/${code}.json`,
	];
	for (const url of urls) {
		try {
			const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
			if (!response.ok) continue;
			const payload = (await response.json()) as Record<string, unknown>;
			if (date !== "latest" && payload.date !== date) continue;
			const rates: Record<string, number> = {};
			for (const [key, value] of Object.entries((payload[code] ?? {}) as Record<string, unknown>))
				if (/^[a-z]{3}$/.test(key) && typeof value === "number" && value > 0 && Number.isFinite(value))
					rates[key.toUpperCase()] = value;
			if (rates[base.toUpperCase()] === 1) return rates;
		} catch {
			// try the next mirror
		}
	}
	throw new Error(`Rates unavailable for ${date}`);
}
```
