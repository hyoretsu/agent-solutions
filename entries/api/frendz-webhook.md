---
name: frendz-webhook
kind: api
summary: Frendz checkout webhook: payload fields to read.
use_when: Receive purchase events from Frendz and identify the buyer and offer.
tags: [frendz, webhook, checkout, pagamento, compra]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Offer is identified by `offer.hash`; buyer fields are normalized into `{ externalId, customer }` (see [[hotmart-webhook]]). Authentication details were not recorded: verify what the gateway sends before reuse.

## Example

```ts
type Normalized = {
  externalId: string;
  customer: { email: string; name: string; amount: number };
};

// Map the gateway payload to the shared shape used by all checkout webhooks.
export function normalizeFrendz(payload: any): Normalized {
  return {
    externalId: payload.offer.hash, // offer identifier
    customer: {
      email: payload.customer.email,
      name: payload.customer.name,
      amount: Number(payload.amount ?? 0),
    },
  };
}
```
