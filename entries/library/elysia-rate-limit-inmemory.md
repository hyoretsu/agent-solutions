---
name: elysia-rate-limit-inmemory
kind: library
summary: In-memory per-IP bucket rate limiter for Elysia routes.
use_when: Quick abuse protection on one route without Redis.
tags: [rate-limit, throttle, 429, abuso, elysia, ip]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `consume(request, { max, windowMs, keyPrefix })` returns `{ allowed, remaining, retryAfterSeconds? }`; client IP comes from the first `x-forwarded-for` entry, then `x-real-ip` (or the `elysia-ip` plugin). State lives in a per-process `Map`: not shared across replicas and reset on restart.
- Expired buckets are evicted by a `setInterval` every 5 min and the timer is `unref`'d so it does not hold the process open.

## Example

```ts
interface Bucket { count: number; resetAt: number }
const buckets = new Map<string, Bucket>();

const timer = setInterval(() => {
	const now = Date.now();
	for (const [key, b] of buckets) if (b.resetAt < now) buckets.delete(key);
}, 5 * 60_000);
timer.unref?.();

export function consume(request: Request, o: { max: number; windowMs: number; keyPrefix: string }) {
	const ip =
		request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
		request.headers.get("x-real-ip") ??
		"unknown";
	const key = `${o.keyPrefix}:${ip}`;
	const now = Date.now();
	const b = buckets.get(key);
	if (!b || b.resetAt < now) {
		buckets.set(key, { count: 1, resetAt: now + o.windowMs });
		return { allowed: true, remaining: o.max - 1 };
	}
	if (b.count >= o.max) {
		return { allowed: false, remaining: 0, retryAfterSeconds: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
	}
	b.count += 1;
	return { allowed: true, remaining: o.max - b.count };
}

// Usage in a handler:
// const r = consume(request, { max: 5, windowMs: 60_000, keyPrefix: "login" });
// if (!r.allowed) return new Response("Too many requests", { status: 429, headers: { "Retry-After": String(r.retryAfterSeconds) } });
```
