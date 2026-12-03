---
name: coinbase-spot-quotes
kind: api
summary: Coinbase v2 public spot prices, keyless, with a historical date parameter.
use_when: Get the USD price of a crypto asset on a past date without a key.
tags: [cripto, bitcoin, preco-historico, coinbase, spot, crypto]
status: seen-in-use
checked: 2026-12-01
source: https://docs.cdp.coinbase.com/
---
- `GET https://api.coinbase.com/v2/prices/{ID}-USD/spot?date=YYYY-MM-DD`; response `{ data: { amount: "string", currency: "USD" } }`. USD quote only; no observation timestamp, so treat the date as UTC midnight.
- One request per asset, 10 s timeout, parse `Retry-After` (seconds or HTTP date) into an error carrying a delay, validate asset ids with a regex, treat 400/404 as "unavailable". Keep the amount as a string and validate it (`^\d{1,20}(\.\d{1,18})?$`, non-zero).
- Same provider interface as [[brapi-quotes]].

## Example

```ts
export async function coinbaseSpot(ids: string[], date: string) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RangeError("Invalid date");
	const quotes = [];
	for (const id of new Set(ids)) {
		if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,127}$/.test(id)) throw new RangeError("Invalid asset id");
		const url = new URL(`https://api.coinbase.com/v2/prices/${id}-USD/spot`);
		url.searchParams.set("date", date);
		const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
		if (!response.ok) {
			const retry = response.headers.get("retry-after");
			const delayMs = retry
				? /^\d+(\.\d+)?$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now()
				: 0;
			throw Object.assign(new Error(`Coinbase HTTP ${response.status}`), {
				retryAfterMs: Math.max(0, delayMs || 0),
				unavailable: response.status === 400 || response.status === 404,
			});
		}
		const { data } = (await response.json()) as { data: { amount: string; currency: string } };
		if (data.currency !== "USD" || !/^\d{1,20}(\.\d{1,18})?$/.test(data.amount) || !/[1-9]/.test(data.amount))
			throw new Error("Invalid Coinbase price");
		quotes.push({ assetId: id, price: data.amount, sourceTime: `${date}T00:00:00.000Z` });
	}
	return quotes;
}
```
