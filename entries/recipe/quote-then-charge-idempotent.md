---
name: quote-then-charge-idempotent
kind: recipe
summary: Two-step payment: get a price quote, then charge with the expected total and an idempotency key.
use_when: Charge through a provider that prices fees server-side, without double charges or stale totals.
tags: [pagamento, cotacao, quote, idempotencia, pix, cartao, reconciliacao, centavos]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Request a quote, then charge with `expectedTotalCents` and an `idempotencyKey`; the provider answers 409 `QUOTE_CHANGED` when the price moved, so re-quote and let the user confirm. Provider error messages are extracted into a typed error carrying provider name, message, HTTP status and code; per-tenant secrets are stored encrypted (see [[tenant-secrets-aes-gcm]]).
- Money is integer cents. Run a reconcile script to repair missed webhooks. Never report approval from a gateway response alone when local settlement failed.

## Example

```ts
export class PaymentProviderError extends Error {
	constructor(readonly provider: string, message: string, readonly status: number, readonly code?: string) {
		super(message);
	}
}

async function providerJson<T>(path: string, body?: unknown): Promise<T> {
	const response = await fetch(`${process.env.PAYMENT_API_URL}${path}`, {
		body: body === undefined ? undefined : JSON.stringify(body),
		headers: { Accept: "application/json", "Content-Type": "application/json", "x-access-token": process.env.PAYMENT_API_TOKEN! },
		method: body === undefined ? "GET" : "POST",
		signal: AbortSignal.timeout(30_000),
	});
	const data = await response.json().catch(() => null);
	if (!response.ok || !data) {
		const code = typeof data?.code === "string" ? data.code : undefined;
		throw new PaymentProviderError("provider", data?.message ?? `HTTP ${response.status}`, response.status, code);
	}
	return data as T;
}

export async function quote(baseAmountCents: number, method: "PIX" | "CREDIT_CARD") {
	return providerJson<{ totalAmountCents: number }>("/quotes", { baseAmountCents, paymentMethod: method });
}

export async function charge(baseAmountCents: number, method: "PIX" | "CREDIT_CARD", idempotencyKey: string) {
	const { totalAmountCents } = await quote(baseAmountCents, method);
	try {
		// Same idempotencyKey on retries: the provider returns the first result instead of charging twice.
		return await providerJson("/payments", { baseAmountCents, expectedTotalCents: totalAmountCents, idempotencyKey, paymentMethod: method });
	} catch (error) {
		if (error instanceof PaymentProviderError && error.status === 409 && error.code === "QUOTE_CHANGED") {
			throw error; // caller re-quotes and asks the user to confirm the new total
		}
		throw error;
	}
}
```
