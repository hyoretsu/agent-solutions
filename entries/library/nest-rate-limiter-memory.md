---
name: nest-rate-limiter-memory
kind: library
summary: Sliding-window in-memory rate limiter with a bounded Map (LRU, 20k keys) and a client-IP key helper.
use_when: Quick abuse protection on public routes without Redis.
tags: [rate-limit, throttle, 429, nest, ip, lru]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `enforce()` throws a Nest 429; keys come from a client-IP helper (first `x-forwarded-for` hop behind a trusted proxy, else the socket address). Per-process, resets on restart: single instance only. Elysia version: [[elysia-rate-limit-inmemory]].

## Example

```ts
import { HttpException, HttpStatus } from "@nestjs/common";

const MAX_KEYS = 20_000;

export function createRateLimiter({ max, windowMs }: { max: number; windowMs: number }) {
	const hits = new Map<string, number[]>();
	return {
		take(key: string): boolean {
			const now = Date.now();
			const previous = hits.get(key);
			const recent = (previous ?? []).filter((t) => now - t < windowMs);
			if (recent.length >= max) {
				hits.set(key, recent);
				return false;
			}
			recent.push(now);
			if (previous) hits.delete(key); // re-insert at the end: Map insertion order = simple LRU
			else if (hits.size >= MAX_KEYS) {
				const oldest = hits.keys().next().value;
				if (oldest !== undefined) hits.delete(oldest);
			}
			hits.set(key, recent);
			return true;
		},
	};
}

export function enforce(limiter: ReturnType<typeof createRateLimiter>, key: string) {
	if (!limiter.take(key)) throw new HttpException("Too many requests", HttpStatus.TOO_MANY_REQUESTS);
}

// const loginLimiter = createRateLimiter({ max: 10, windowMs: 60_000 });
// enforce(loginLimiter, clientIp(req));
```
