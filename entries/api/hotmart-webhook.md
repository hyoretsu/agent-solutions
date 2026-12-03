---
name: hotmart-webhook
kind: api
summary: Hotmart purchase webhook: how to authenticate it and which payload fields to read.
use_when: Receive purchase events from Hotmart and identify the buyer and product.
tags: [hotmart, webhook, checkout, pagamento, hottok, compra]
status: seen-in-use
checked: 2026-12-01
source: https://developers.hotmart.com/docs/en/
---
- Authenticate by comparing the `x-hotmart-hottok` header with a token stored per account (a shared secret in the header, not an HMAC).
- Read the product from `data.product.id` and the buyer (email, name, amount) from the same `data` object; normalize into `{ externalId, customer: { email, name, amount } }`.
- Never log the received token. Keep a simulated-payload test endpoint per gateway for QA.

## Example

```ts
import { timingSafeEqual } from "node:crypto";

type Normalized = {
  externalId: string;
  customer: { email: string; name: string; amount: number };
};

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function handleHotmart(headers: Headers, body: any, accountToken: string): Normalized {
  const hottok = headers.get("x-hotmart-hottok") ?? "";
  if (!safeEqual(hottok, accountToken)) throw new Error("unauthorized");

  const { data } = body;
  return {
    externalId: String(data.product.id),
    customer: {
      email: data.buyer.email,
      name: data.buyer.name,
      amount: Number(data.purchase?.price?.value ?? 0),
    },
  };
}
```
