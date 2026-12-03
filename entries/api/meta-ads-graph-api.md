---
name: meta-ads-graph-api
kind: api
summary: Meta Graph API for ads: campaigns, ad sets, creatives, insights, spend caps and Conversions API events.
use_when: Create and manage Meta ads programmatically with spend guardrails, or send server-side conversion events.
tags: [meta, facebook, ads, graph-api, utm, fbclid, anuncios]
status: seen-in-use
checked: 2026-12-01
source: https://developers.facebook.com/docs/marketing-apis
---
- `graph()` helper: `https://graph.facebook.com/{META_API_VERSION, default v23.0}/{path}`; token in the `access_token` query param; GET params in the query, POST form-encoded (objects JSON-stringified); errors throw with `error_user_msg || message`; **no retry/backoff/rate-limit handling**; insights follow `paging.next`.
- Endpoints: `{pixel}/events` (Conversions API: `event_name`, `event_time`, `event_id`, `action_source:'website'`, `event_source_url`, `user_data{client_ip_address, client_user_agent, fbp, fbc, em, ph}` with `em`/`ph` SHA-256 after trim+lowercase, phone digits only, `custom_data{value,currency}`, optional `test_event_code`); `{act}/adimages` (base64 `bytes` returns a hash); `{act}/adcreatives` (`object_story_spec.link_data`, `url_tags` UTMs, CTA `LEARN_MORE`/`WHATSAPP_MESSAGE`); `{act}/campaigns` (`OUTCOME_TRAFFIC|OUTCOME_ENGAGEMENT`, `special_ad_categories:[]`); `{act}/adsets` (`daily_budget` in cents, `billing_event IMPRESSIONS`, `optimization_goal LINK_CLICKS|CONVERSATIONS`, `bid_strategy LOWEST_COST_WITHOUT_CAP`); `{act}/ads`; POST on an object id with `status`/`daily_budget` pauses, activates or changes budget; `GET {act}?fields=amount_spent,spend_cap` and `POST {act} spend_cap` for a hard account cap; `{campaign}/insights` (`level=ad`, `time_increment=1`, `date_preset=last_7d|last_14d`, `limit=500`, fields `spend,impressions,inline_link_clicks,ctr,cpm,frequency,actions`; WhatsApp action `onsite_conversion.messaging_conversation_started_7d`).
- Env: `META_ACCESS_TOKEN` (or `__<COMPANY_ID>`), `META_AD_ACCOUNT_ID` (normalize to `act_<n>`), `META_PAGE_ID`, `META_PIXEL_ID`, `META_WHATSAPP`, `META_API_VERSION`, `META_TEST_EVENT_CODE`; keep per-tenant config in a mode 600 file and never return the token to the UI.
- Safety rules worth copying: create everything PAUSED; activating or raising budget passes a spend check with verdict `allowed|needs-decision|blocked`; pausing/reducing always allowed; global stop blocks all but pause; trim active budgets to daily caps and pause ad sets under a minimum budget; atomic state files and an action journal.
- Optimizer (daily, pure `evaluate()` function): pause an ad at 2x target CPA with no sales or 7-day CPA above max; fatigue when frequency > 3 or CTR over 3 days < 70% of before (renew creatives); scale +20% when CPA below target 3 days running; kill a product by CPA/ROAS and trial-length rules. Server-side delivery with queue/retry: [[meta-capi-ga4-server-tracking]].

## Example

```ts
import { createHash } from "node:crypto";

const V = process.env.META_API_VERSION ?? "v23.0";
const TOKEN = process.env.META_ACCESS_TOKEN!;

async function graph(path: string, params: Record<string, unknown> = {}, method = "GET") {
  const url = new URL(`https://graph.facebook.com/${V}/${path}`);
  const init: RequestInit = { method };
  if (method === "GET") {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
    url.searchParams.set("access_token", TOKEN);
  } else {
    const body = new URLSearchParams({ access_token: TOKEN });
    for (const [k, v] of Object.entries(params))
      body.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
    init.body = body;
  }
  const json = await fetch(url, init).then(r => r.json());
  if (json.error) throw new Error(json.error.error_user_msg || json.error.message);
  return json;
}

const sha = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

export const sendPurchase = (email: string, value: number, eventId: string, url: string) =>
  graph(`${process.env.META_PIXEL_ID}/events`, {
    data: [{
      event_name: "Purchase",
      event_time: Math.floor(Date.now() / 1000),
      event_id: eventId,
      action_source: "website",
      event_source_url: url,
      user_data: { em: [sha(email)] },
      custom_data: { value, currency: "USD" },
    }],
    ...(process.env.META_TEST_EVENT_CODE && { test_event_code: process.env.META_TEST_EVENT_CODE }),
  }, "POST");

// Always create PAUSED
export const createCampaign = (act: string, name: string) =>
  graph(`${act}/campaigns`, {
    name, objective: "OUTCOME_TRAFFIC", status: "PAUSED", special_ad_categories: [],
  }, "POST");
```
