---
name: meta-capi-ga4-server-tracking
kind: library
summary: Server-side conversion delivery to Meta Conversions API and GA4 Measurement Protocol with PII hashing, retry and consent gate.
use_when: Send purchase/refund events from the server to ad platforms reliably.
tags: [meta, facebook, capi, pixel, ga4, measurement-protocol, utm, fbp, fbc, conversoes, tracking]
status: seen-in-use
checked: 2026-12-01
source: https://developers.facebook.com/docs/marketing-api/conversions-api
---
- SHA-256 hash `em, ph, fn, ln, ct, st, country, external_id`; `fbp`, `fbc`, IP and user agent are NOT hashed (`fbcFromFbclid` builds fbc). Per-destination retry every 5 min (globalThis-guarded loop, max 5 attempts, last 7 days).
- GA4 MP only for events born outside the browser (purchase/refund from a webhook); site events go through gtag. Gate on consent.

Queue-worker variant : `POST https://graph.facebook.com/v22.0/{pixelId}/events` with a 15 s timeout; DB-leased queue (`lockToken`, 120 s lease, 5 concurrent, batch 25); success only when `events_received === 1`; a 4xx other than 429 without `is_transient` is permanent; backoff 30 s doubling capped at 5 min plus jitter; after 60 attempts or 7 days the event fails and its payload is wiped; store only a non-sensitive error category. Env `META_CAPI_ENABLED`, `META_CAPI_TEST_EVENT_CODE`. See [[db-leased-retry-queue]].

## Example

```ts
import { createHash } from "node:crypto";

const sha256 = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

export async function sendMetaEvent(p: {
	pixelId: string; eventName: string; eventId: string; value: number; currency: string;
	email?: string; phone?: string; fbp?: string; fbc?: string; ip?: string; userAgent?: string;
}) {
	const body = {
		data: [{
			event_name: p.eventName,
			event_time: Math.floor(Date.now() / 1000),
			event_id: p.eventId, // dedupe against the browser pixel
			action_source: "website",
			user_data: {
				em: p.email ? [sha256(p.email)] : undefined,
				ph: p.phone ? [sha256(p.phone.replace(/\D/g, ""))] : undefined,
				fbp: p.fbp, fbc: p.fbc, // not hashed
				client_ip_address: p.ip, client_user_agent: p.userAgent, // not hashed
			},
			custom_data: { value: p.value, currency: p.currency },
		}],
		test_event_code: process.env.META_CAPI_TEST_EVENT_CODE,
	};
	const res = await fetch(
		`https://graph.facebook.com/v22.0/${p.pixelId}/events?access_token=${process.env.META_CAPI_TOKEN}`,
		{ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) },
	);
	const json = (await res.json()) as { events_received?: number; error?: { is_transient?: boolean } };
	if (res.ok && json.events_received === 1) return "ok";
	return res.status === 429 || json.error?.is_transient || res.status >= 500 ? "retry" : "permanent";
}
```
