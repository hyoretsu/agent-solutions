---
name: brapi-quotes
kind: api
summary: brapi.dev: Brazilian stock (B3), FII and crypto quotes.
use_when: Get Brazilian stock/FII/crypto prices.
tags: [bolsa, acoes, b3, cotacao, brapi, crypto, fii]
status: seen-in-use
checked: 2026-12-01
source: https://brapi.dev/docs
---
- Seen: `https://brapi.dev/api/v2/crypto` with `coin` (comma-separated), `currency`, and for history `startDate`, `endDate`, `interval=1d`; token in env `BRAPI_TOKEN` sent as `Authorization: Bearer`; asset identity format `brapi:TICKER`; rate-limited through a slot of 6.
- One HTTP request per deduplicated batch, no partial results. Server-side only: never expose the token to a browser.
- Prices: keep them as decimal strings (JSON numbers are already rounded to IEEE-754; expand exponent notation without more float maths). Take the observation day from the source timestamp, not the fetch date.
- Sits behind an `AssetQuoteProvider` interface next to [[coinbase-spot-quotes]].

## Example

```ts
export interface AssetQuoteProvider {
	fetchQuotes(date: string, codes: readonly string[], currency: string): Promise<unknown>;
}

export class QuoteError extends Error {
	constructor(message: string, readonly retryAfterMs = 0) {
		super(message);
	}
}

export function createBrapiProvider(token = process.env.BRAPI_TOKEN ?? ""): AssetQuoteProvider {
	if (!token.trim()) throw new RangeError("BRAPI_TOKEN missing");
	return {
		async fetchQuotes(date, codes, currency) {
			const coins = [...new Set(codes.map(code => code.toUpperCase()))];
			if (coins.some(code => !/^[A-Z0-9]{2,12}$/.test(code))) throw new RangeError("Invalid asset code");
			const url = new URL("https://brapi.dev/api/v2/crypto");
			url.searchParams.set("coin", coins.join(","));
			url.searchParams.set("currency", currency.toUpperCase());
			if (date !== "latest") {
				url.searchParams.set("startDate", date); // YYYY-MM-DD
				url.searchParams.set("endDate", date);
				url.searchParams.set("interval", "1d");
			}
			const response = await fetch(url, {
				headers: { Authorization: `Bearer ${token}` },
				signal: AbortSignal.timeout(10_000),
			});
			if (!response.ok) {
				const retry = response.headers.get("retry-after");
				const delay = retry ? Number(retry) * 1000 || Math.max(0, Date.parse(retry) - Date.now()) : 0;
				throw new QuoteError(`brapi HTTP ${response.status}`, Number.isFinite(delay) ? delay : 0);
			}
			return response.json();
		},
	};
}
```
