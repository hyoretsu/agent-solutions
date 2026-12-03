---
name: web-push-service-worker-hardened
kind: recipe
summary: Minimal push service worker that parses payloads defensively and validates click targets.
use_when: Web Push payloads must not become open redirects or deep-link injection.
tags: [service-worker, web-push, notificationclick, open-redirect, seguranca]
status: seen-in-use
checked: 2026-12-01
source: https://developer.mozilla.org/docs/Web/API/Push_API
---
- On click validates same origin, allow-listed path and required query param, then focuses or opens a window; payload is navigation hints only. Client: permission, then `register("/push-sw.js", { scope: "/" })`, then `ready`; device id in localStorage; unsubscribes on disable; skips if identity changed mid-flight.

## Example

```js
// Payload carries navigation hints only; sensitive actions need an authenticated review.
const ALLOWED_PATHS = ["", "/items"];

self.addEventListener("push", event => {
  let message;
  try { message = event.data.json(); } catch { return; }
  if (!message || typeof message.title !== "string") return;
  event.waitUntil(
    self.registration.showNotification(message.title, {
      body: message.body,
      tag: message.tag,
      data: { url: message.url },
      icon: "/icon.png",
    }),
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  let url;
  try { url = new URL(event.notification.data.url, self.location.origin); } catch { return; }
  if (
    url.origin !== self.location.origin ||
    !ALLOWED_PATHS.includes(url.pathname.replace(/\/$/, "")) ||
    !url.searchParams.get("id")
  ) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async clients => {
      const existing = clients.find(c => new URL(c.url).origin === url.origin);
      if (existing) { await existing.navigate(url.href); await existing.focus(); return; }
      await self.clients.openWindow(url.href);
    }),
  );
});
```
