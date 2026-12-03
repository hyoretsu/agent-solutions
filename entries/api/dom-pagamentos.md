---
name: dom-pagamentos
kind: api
summary: DOM Pagamentos: Brazilian Pix, card and boleto acquirer with payment links, subscriptions and webhooks.
use_when: Charge cards, Pix or boleto, or run recurring subscriptions through a Brazilian acquirer.
tags: [pagamento, pix, cartao, boleto, assinatura, gateway, dom, webhook, tokenizacao, checkout]
status: seen-in-use
checked: 2026-12-01
source: https://dom-pagamentos.readme.io
---
- Base `https://apiv3.dompagamentos.com.br`. Put the gateway behind an interface (an `IPaymentGateway` interface) and pass a per-seller token on each call, falling back to a master token (env `DOM_TOKEN`, `DOM_REAL_API_URL`; variants use `DOM_API_KEY` and `PUBLIC_URL`).
- **Card without card data touching your server:** the client SDK validates (Luhn), identifies the brand by regex (visa, master, amex, elo, hipercard, diners), builds a masked BIN, encrypts the card JSON with CryptoJS AES using the public key (`{ct,iv,s}` format) and POSTs to `/public/gw/{publicKey}/{installments}`. The web SDK is `/js/sdk-dompagamentos.min.js` from the same host; the RN one is hand-written (version string `3.2.1/RN`).
- **Postbacks:** set the postback URL (e.g. `${PUBLIC_URL}/webhook/dom`, `retry_days: 3`). Handle events by type (SIGNATURE-CREATED, SIGNATURE-INVOICE-CREATED, SIGNATURE-INVOICE-PAID...), deduplicate by event signature, and run a poller over payments pending in the last 30 min every 5 s as a fallback for lost webhooks.
- Cashback must be disabled explicitly per transaction (`cashback_disabled: true`) and DOM must authorize that. Pix plans: create the plan, the gateway generates the QR and calls your `/webhook/pix-payment`.

## Example

```ts
// Browser: encrypt card data client-side with the public key, never send raw card to your server.
import CryptoJS from "crypto-js";

interface Card { number: string; holder: string; expiry: string; cvv: string }

function luhn(num: string): boolean {
	let sum = 0;
	[...num.replace(/\D/g, "")].reverse().forEach((d, i) => {
		let n = Number(d);
		if (i % 2) { n *= 2; if (n > 9) n -= 9; }
		sum += n;
	});
	return sum % 10 === 0;
}

export async function chargeCard(card: Card, installments: number, publicKey: string) {
	if (!luhn(card.number)) throw new Error("Invalid card number");
	const enc = CryptoJS.AES.encrypt(JSON.stringify(card), publicKey, { format: undefined });
	const payload = { data: enc.toString() };
	const res = await fetch(
		`https://apiv3.dompagamentos.com.br/public/gw/${publicKey}/${installments}`,
		{ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
	);
	return res.json();
}

// Server: deduplicate postback events by signature before handling.
const seen = new Set<string>();
export function handlePostback(evt: { type: string; signature: string }) {
	if (seen.has(evt.signature)) return;
	seen.add(evt.signature);
	if (evt.type === "SIGNATURE-INVOICE-PAID") { /* mark invoice paid */ }
}
```
