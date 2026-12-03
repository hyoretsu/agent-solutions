---
name: polp-open-finance
kind: api
summary: Polp/Celcoin v2: Brazilian Open Finance (accounts, cards, transactions) with user consent.
use_when: Pull bank and credit-card transactions from Brazilian banks with the user's consent.
tags: [open-finance, banco, conta, cartao, transacoes, consentimento, webhook, polp, celcoin]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Base `https://api.polp.com.br/api/v2`; auth headers `x-api-client` and `x-api-secret`. Env: `POLP_API_CLIENT`, `POLP_API_SECRET`, `POLP_SANDBOX`, `POLP_WEBHOOK_SECRET`. `POLP_SANDBOX=true` uses `/api/v2/sandbox` (consents auto-authorized, fake data).
- Endpoints seen: `GET /institutions`, `POST /consents` (header `x-consent-version: 3`; body `cpf`, optional `cnpj`, `institution_id`, `products`; returns `id`, `url_to_authenticate`, `available_at`, `status`), `GET /consents/{id}`, `GET /consents/{id}/accounts`, `GET /consents/{id}/credit-cards`, `DELETE /consents/{id}`. Lists paginate with `limit` and `meta.next_cursor`; guard against a repeated cursor and a page ceiling.
- Errors: 409 bodies carry a code containing `ALREADY_AUTHORISED`, `AUTHORIZATION_LINK_ACTIVE` or `CREATION_IN_PROGRESS`; 429 gives `Retry-After`; 401/403 bad credentials; 402 account/billing; 404 unknown consent. API allows 240 consent reads per minute: space requests (about 250 ms).
- Webhook has no signature: the secret sits in the URL path and the body is only a hint; always re-fetch. The authorization link is single-use and lives about 1 minute.
- Each consent is billed and capped monthly per CPF/CNPJ: reuse existing consents. CPF/CNPJ are only sent when creating a consent, never stored or logged. Never retain upstream response bodies in errors.
- Hide it behind a swappable `BankSyncProvider` interface, serialize runs per user and re-queue leases in the worker.

## Example

```ts
export class OpenFinanceClient {
	private nextSlot = 0;
	constructor(
		private client = process.env.POLP_API_CLIENT ?? "",
		private secret = process.env.POLP_API_SECRET ?? "",
		private sandbox = process.env.POLP_SANDBOX === "true",
	) {}

	private async send(path: string, init: RequestInit = {}) {
		const now = Date.now(); // keep >= 250 ms between requests
		const slot = Math.max(now, this.nextSlot);
		this.nextSlot = slot + 250;
		if (slot > now) await new Promise(resolve => setTimeout(resolve, slot - now));
		const base = `https://api.polp.com.br/api/v2${this.sandbox ? "/sandbox" : ""}`;
		const response = await fetch(`${base}${path}`, {
			...init,
			headers: {
				"Content-Type": "application/json",
				"x-api-client": this.client,
				"x-api-secret": this.secret,
				...(init.headers as Record<string, string>),
			},
			signal: AbortSignal.timeout(30_000),
		});
		if (response.status === 429)
			throw new Error(`rate limited, retry in ${Number(response.headers.get("retry-after")) || 60}s`);
		if (!response.ok) throw new Error(`provider HTTP ${response.status}`);
		return response.json() as Promise<{ data?: any; meta?: { next_cursor?: string | null } }>;
	}

	async *pages(path: string) {
		const seen = new Set<string>();
		let cursor: string | null = null;
		do {
			const query = cursor ? `${path.includes("?") ? "&" : "?"}cursor=${encodeURIComponent(cursor)}` : "";
			const body = await this.send(path + query);
			yield body.data as unknown[];
			cursor = body.meta?.next_cursor || null;
			if (cursor && seen.has(cursor)) throw new Error("repeated cursor");
			if (cursor) seen.add(cursor);
		} while (cursor);
	}

	createConsent(cpf: string, institutionId: string) {
		return this.send("/consents", {
			method: "POST",
			headers: { "x-consent-version": "3" },
			body: JSON.stringify({ cpf, institution_id: institutionId }),
		});
	}
}
```
