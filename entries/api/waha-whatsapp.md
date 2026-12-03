---
name: waha-whatsapp
kind: api
summary: "WAHA: self-hosted WhatsApp HTTP API with QR login, webhooks and sessions."
use_when: Send and receive WhatsApp messages without the official Business API.
tags: [whatsapp, waha, bot, webhook, qr-code, atendimento, mensagens]
status: seen-in-use
checked: 2026-12-01
source: https://waha.devlike.pro
---
- Env `WAHA_URL` (or `WAHA_BASE_URL`), `WAHA_API_KEY` (header `X-Api-Key`), `WAHA_WEBHOOK_TOKEN`, `WAHA_HMAC_KEY`, `WAHA_SESSION`/`WAHA_SESSOES`. Plain `fetch` with a 30 s timeout.
- docker-compose profile `waha`: `WHATSAPP_HOOK_URL=<app>/api/waha/webhook?token=...`, `WHATSAPP_HOOK_EVENTS=message.any`, HMAC key set; dashboard bound to 127.0.0.1; sessions persisted in a volume.
- Session statuses: STOPPED, STARTING, SCAN_QR_CODE, PASSKEY_REQUIRED, PASSKEY_CONFIRMATION_REQUIRED, WORKING, FAILED. Create/start/restart use a 60 s timeout; QR comes as a data URL.
- Brazilian numbers: validate `^55\d{11}$`, try the legacy JID without the ninth digit (`55DDXXXXXXXX@c.us`) first, then the 13-digit form.
- A watchdog polls every 60 s and restarts FAILED/STOPPED sessions with exponential backoff (30 s up to 1 h, 5 attempts) and notifies the owner at most once every 6 h when a QR/passkey is needed.
- The outbox upserts on a `deduplicationKey` so each notification is sent once. Tests inject fetch ([[bun-tests-injected-fetch]]).

## Example

```ts
const base = () => (process.env.WAHA_URL ?? "").replace(/\/+$/, "");

async function waha<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (process.env.WAHA_API_KEY) headers["X-Api-Key"] = process.env.WAHA_API_KEY;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`${base()}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`WAHA ${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

// Start an existing session or create it, restarting failed ones.
export async function connectSession(name: string) {
  const sessions = await waha<{ name: string; status: string }[]>("GET", "/api/sessions?all=true");
  const current = sessions.find((s) => s.name === name);
  const path = `/api/sessions/${encodeURIComponent(name)}`;
  if (!current) await waha("POST", "/api/sessions", { name, start: true });
  else if (current.status === "FAILED") await waha("POST", `${path}/restart`);
  else if (current.status === "STOPPED") await waha("POST", `${path}/start`);
}

export const sendText = (session: string, phone: string, text: string) =>
  waha("POST", "/api/sendText", { session, chatId: `${phone}@c.us`, text });
```
