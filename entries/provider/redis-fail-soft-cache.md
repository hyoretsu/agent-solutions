---
name: redis-fail-soft-cache
kind: provider
summary: ioredis wrapper that degrades silently when Redis is down.
use_when: An optional cache that must never crash the app.
tags: [redis, ioredis, cache, resiliente, nest, fail-soft]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/redis/ioredis
---
- `maxRetriesPerRequest: 1`, a 10 s retry strategy and a swallowed error event; env `REDIS_HOST`, `REDIS_PORT` (the port was hard-coded to 6379; read it from env instead). Older than [[hyoretsu-cache-provider]].

## Example

```ts
import { Redis } from "ioredis";

export class FailSoftCache {
	private readonly redis = new Redis({
		host: process.env.REDIS_HOST ?? "localhost",
		port: Number(process.env.REDIS_PORT ?? 6379),
		maxRetriesPerRequest: 1, // fail fast instead of queueing commands forever
		retryStrategy: () => 10_000, // retry connecting every 10 s
	});

	constructor() {
		// Without a listener, ioredis emits "Unhandled error event" noise.
		this.redis.on("error", () => {});
	}

	async get(key: string): Promise<string | null> {
		try {
			return await this.redis.get(key);
		} catch {
			return null; // miss on failure
		}
	}

	async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
		try {
			if (ttlSeconds) await this.redis.set(key, value, "EX", ttlSeconds);
			else await this.redis.set(key, value);
		} catch {}
	}

	async del(key: string): Promise<void> {
		try {
			await this.redis.del(key);
		} catch {}
	}
}
```
