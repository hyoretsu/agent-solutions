---
name: stripe-webhook
kind: api
summary: Stripe webhooks in Nest: raw body, signature secret and which fields identify the item.
use_when: Receive Stripe payment events and match them to an internal item.
tags: [stripe, webhook, rawbody, payment-link, price, pagamento, nest]
status: seen-in-use
checked: 2026-12-01
source: https://docs.stripe.com/webhooks
---
- Signature verification needs the raw body: `NestFactory.create(AppModule, { rawBody: true })`. Env `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.
- Match the paid item by `payment_link`, falling back to the `price_id`. Make sure the controller is registered in its module.

## Example

```ts
import { Controller, Headers, Post, Req, type RawBodyRequest } from "@nestjs/common";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

@Controller("webhook/stripe")
export class StripeWebhookController {
  @Post()
  async handle(@Req() req: RawBodyRequest<Request>, @Headers("stripe-signature") sig: string) {
    const event = stripe.webhooks.constructEvent(
      req.rawBody!, // needs NestFactory.create(AppModule, { rawBody: true })
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const itemKey = (session.payment_link as string | null) ?? (await this.firstPriceId(session.id));
      return { externalId: itemKey, email: session.customer_details?.email };
    }
    return { received: true };
  }

  private async firstPriceId(sessionId: string) {
    const items = await stripe.checkout.sessions.listLineItems(sessionId, { limit: 1 });
    return items.data[0]?.price?.id;
  }
}
```
