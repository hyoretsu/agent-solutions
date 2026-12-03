---
name: hyoretsu-cache-provider
kind: provider
summary: "Cache values with a TTL (Redis): already solved by the existing @hyoretsu/providers/cache; reuse it, don't call ioredis directly."
use_when: Cache values with TTL (seconds or ISO 8601 duration). Check this existing provider first and reuse it instead of writing a Redis cache layer.
tags: [cache, redis, ttl, expiration, ioredis, provider, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/providers
---
- Import `cacheProviders`/`CacheProvidersEnum` from `@hyoretsu/providers/cache`; registry values are lazy loaders: `const Cache = await cacheProviders.redis(); new Cache()`.
- Driver: `redis` (needs `ioredis`, env `CACHE_URL`). Interface `ICacheProvider`: `get({ key, mode?: "del"|"exp"|"get"|"set", expiration?, newValue? })`, `set({ key, value, expiration? })`, `delete(key)`.
- Drivers are optional peer deps: install only the one you use. With tsyringe use `container.registerInstance()`, not `registerSingleton()`.
- Prefer this over a bare Redis client when a project already depends on `@hyoretsu/providers`; for distributed locks/queues use the project's own Redis infra.

## Example

```ts
import { Redis } from "ioredis";
import { parse, toSeconds } from "iso8601-duration";

type Expiration = number | string; // seconds or ISO 8601 duration, e.g. "PT10M"

export class RedisCache {
	private client = new Redis(process.env.CACHE_URL!);

	private seconds(exp: Expiration) {
		return typeof exp === "string" ? toSeconds(parse(exp)) : exp;
	}

	async set({ key, value, expiration = 0 }: { key: string; value: unknown; expiration?: Expiration }) {
		const args = expiration !== 0 ? (["EX", this.seconds(expiration)] as const) : [];
		await this.client.set(key, JSON.stringify(value), ...args);
	}

	async get<T>({ key, mode = "get", expiration }: { key: string; mode?: "del" | "exp" | "get"; expiration?: Expiration }) {
		const raw =
			mode === "del" ? await this.client.getdel(key)
			: mode === "exp" ? await this.client.getex(key, "EX", this.seconds(expiration!))
			: await this.client.get(key);
		return raw ? (JSON.parse(raw) as T) : null;
	}

	async delete(key: string) {
		await this.client.del(key);
	}
}
```
