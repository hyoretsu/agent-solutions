---
name: signed-webhook-hmac
kind: recipe
summary: Send and receive webhooks that are verifiable, idempotent and retried (HMAC-SHA256 over the raw body).
use_when: Verify a signed webhook, dedupe events and process them reliably.
tags: [webhook, hmac, assinatura, idempotencia, inbox, retry, timingsafeequal, evento]
status: seen-in-use
checked: 2026-12-01
source: https://nodejs.org/api/crypto.html#cryptotimingsafeequala-b
---
- Signature = HMAC-SHA256 hex of the exact raw body bytes in a header, compared with `timingSafeEqual`; never accept when no secret is configured. Each event carries an `eventId` for dedupe.
- Consumer: persist an inbox row, answer 202, reprocess every 30 s. Producer: retries with backoff and a ~2 min lease. Acknowledge event types you ignore with 200, or senders may resend forever (hourly in one case).
Also seen: a shared-secret header compared with `timingSafeEqual`; a small CLI with a `--dry-run` flag that signs and sends a webhook by hand to smoke-test an endpoint. Sign the raw body, never re-serialized JSON.

## Example

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

export function sign(rawBody: string | Buffer, secret: string): string {
	return createHmac("sha256", secret).update(rawBody).digest("hex");
}

export function verify(rawBody: Buffer, header: string | undefined, secret = process.env.WEBHOOK_SECRET): boolean {
	if (!secret || !header) return false; // never accept without a configured secret
	const expected = Buffer.from(sign(rawBody, secret), "hex");
	const received = Buffer.from(header, "hex");
	return expected.length === received.length && timingSafeEqual(expected, received);
}

// Receiver (Express-style, body parsed as raw bytes): store, ack fast, process later.
export async function receive(req: { rawBody: Buffer; headers: Record<string, string> }, inbox: {
	insertIfNew(eventId: string, body: unknown): Promise<void>;
}) {
	if (!verify(req.rawBody, req.headers["x-signature"])) return { status: 401 };
	const event = JSON.parse(req.rawBody.toString()) as { eventId: string; type: string };
	await inbox.insertIfNew(event.eventId, event); // unique eventId = idempotent
	return { status: 202 }; // a worker reprocesses pending inbox rows every 30 s
}
```
