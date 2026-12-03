---
name: ip-geolocation-fallback
kind: api
summary: Keyless IP-to-country lookups (ipapi.co then ipwho.is) used to guess a default country/currency.
use_when: Guess a visitor's country from the IP without an API key.
tags: [geoip, ip, pais, localizacao, moeda, country]
status: seen-in-use
checked: 2026-12-01
source: https://ipapi.co/api/
---
- Tried in order: `https://ipapi.co/json/` then `https://ipwho.is/?fields=success,country_code`, 10 s timeout. Both return `country_code` (ISO alpha-2); ipwho.is also has `success: false` on failure. Free tiers are rate-limited: cache the result (localStorage, wrapped in try/catch) and deduplicate in-flight calls. Server-side with a token is more robust (see other geo entries if present).

## Example

```ts
const providers = ["https://ipapi.co/json/", "https://ipwho.is/?fields=success,country_code"];
const cacheKey = "device-country:v1";
let pending: Promise<string | null> | undefined;

export function detectCountry(): Promise<string | null> {
	try {
		const cached = localStorage.getItem(cacheKey);
		if (cached) return Promise.resolve(cached);
	} catch {}
	pending ??= (async () => {
		for (const url of providers) {
			try {
				const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
				if (!response.ok) continue;
				const body = (await response.json()) as { country_code?: unknown; success?: boolean };
				if (body.success === false || typeof body.country_code !== "string") continue;
				if (!/^[A-Z]{2}$/.test(body.country_code)) continue;
				try {
					localStorage.setItem(cacheKey, body.country_code);
				} catch {}
				return body.country_code;
			} catch {
				// blocked, timed out or invalid: fall through to the next provider
			}
		}
		return null;
	})().finally(() => {
		pending = undefined;
	});
	return pending;
}
```
