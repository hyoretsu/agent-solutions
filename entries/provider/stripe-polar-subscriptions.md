---
name: stripe-polar-subscriptions
kind: provider
summary: Payment microservice with a provider factory (Stripe, Polar.sh), periodic reconciliation and seat billing rules.
use_when: Subscriptions or per-seat billing behind a swappable payment provider.
tags: [stripe, polar, assinatura, billing, seats, reconciliacao, dunning, factory]
status: seen-in-use
checked: 2026-12-01
source: https://docs.stripe.com/billing/subscriptions/overview
---
- Layout: config, factory, reconciliation, server, one module per provider (stripe, polar). Config keys: `StripeApiKey`, `PolarAccessToken`, `PolarOrganizationId`, `*SubscriptionPlans`, `UseSandbox`, `ReconciliationIntervalMinutes`.
- Seat rules: an increase applies after the prorated payment, a decrease is scheduled for renewal with no credit, read-only guests take no seat.

## Example

```ts
import Stripe from "stripe";

interface PaymentProvider {
	changeSeats(subscriptionId: string, seats: number): Promise<void>;
	listActive(): Promise<{ id: string; seats: number }[]>;
}

class StripeProvider implements PaymentProvider {
	private stripe = new Stripe(process.env.STRIPE_API_KEY!);

	async changeSeats(subscriptionId: string, seats: number) {
		const sub = await this.stripe.subscriptions.retrieve(subscriptionId);
		const item = sub.items.data[0];
		const increase = seats > (item.quantity ?? 0);
		await this.stripe.subscriptions.update(subscriptionId, {
			items: [{ id: item.id, quantity: seats }],
			// increase: charge the prorated amount now; decrease: no credit, applies at renewal
			proration_behavior: increase ? "always_invoice" : "none",
			...(increase ? { payment_behavior: "pending_if_incomplete" } : {}),
		});
	}

	async listActive() {
		const out: { id: string; seats: number }[] = [];
		for await (const s of this.stripe.subscriptions.list({ status: "active" }))
			out.push({ id: s.id, seats: s.items.data[0].quantity ?? 0 });
		return out;
	}
}

export function createProvider(name: string): PaymentProvider {
	if (name === "stripe") return new StripeProvider();
	throw new Error(`Unknown provider: ${name}`); // add a Polar.sh implementation here
}

// Reconciliation loop: compare provider state with local state periodically
const minutes = Number(process.env.RECONCILIATION_INTERVAL_MINUTES ?? 15);
setInterval(async () => {
	const remote = await createProvider("stripe").listActive();
	// ...diff against local subscriptions and fix drift
}, minutes * 60_000);
```
