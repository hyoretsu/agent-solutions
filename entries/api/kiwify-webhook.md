---
name: kiwify-webhook
kind: api
summary: Kiwify purchase webhook: payload fields to read.
use_when: Receive purchase events from Kiwify and identify the buyer and product.
tags: [kiwify, webhook, checkout, pagamento, compra]
status: seen-in-use
checked: 2026-12-01
source: https://docs.kiwify.com.br
---
- Product id is `Product.product_id` in the payload; the buyer fields come from the same payload and are normalized into `{ externalId, customer }` like the other gateways (see [[hotmart-webhook]]). Provide a simulated-payload endpoint for tests. Signature/token validation details were not recorded: confirm in Kiwify's docs before reuse.

## Example

```ts
export function normalizeKiwify(payload: any) {
  return {
    externalId: String(payload.Product.product_id),
    customer: {
      email: payload.Customer.email,
      name: payload.Customer.full_name,
      amount: Number(payload.Commissions?.charge_amount ?? 0) / 100,
    },
  };
}
```
