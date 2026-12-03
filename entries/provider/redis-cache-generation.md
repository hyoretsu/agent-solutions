---
name: redis-cache-generation
kind: provider
summary: Redis cache with generation keys, PG fallback, RabbitMQ invalidation and Better Auth secondary storage.
use_when: A cache that stays correct under concurrent fills/invalidations, or a Redis mirror of auth sessions.
tags: [redis, cache, invalidacao, generation, better-auth, session, secondary-storage]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Entries live under `cache:<scope>:<generation>:<key>`; `invalidate(scope)` just `INCR`s the scope's generation. A fill writes only if the generation is still the one it read (checked atomically in a Lua `EVAL`), so a stale concurrent fill can never repopulate a new generation. Any Redis failure falls back to the loader (PostgreSQL); invalidation retries can travel over RabbitMQ. TTL from `CACHE_TTL_SECONDS` (default 60).
- A Redis mirror of Better Auth sessions (secondary storage) must never authorize a session revoked in the database.
- Worker writes: a `beginWrite` takes one token across several owners with per-owner fence keys and renews its lease periodically; a rolled-back transaction keeps the fence ("retain"), while network-bound work uses a fence-only variant ("invalidate") with no open transaction. Older simpler option: [[hyoretsu-cache-provider]]. Cheaper budget guard: [[redis-latency-budget]].

## Example

```ts
import { RedisClient } from "bun";

const FILL = `
if (redis.call('GET',KEYS[1]) or '0') == ARGV[1] then
  return redis.call('SET',KEYS[2],ARGV[2],'EX',ARGV[3])
end
return nil`;

export class GenerationCache {
	private client = new RedisClient(process.env.REDIS_URL, { autoReconnect: true, connectionTimeout: 500 });

	async read<T>(scope: string, key: string, load: () => Promise<T>): Promise<T> {
		const genKey = `cache:${scope}:generation`;
		try {
			const generation = (await this.client.get(genKey)) ?? "0";
			const entry = `cache:${scope}:${generation}:${key}`;
			const hit = await this.client.get(entry);
			if (hit !== null) return JSON.parse(hit) as T;
			const value = await load();
			// Writes only if no invalidation happened since we read the generation.
			await this.client.send("EVAL", [
				FILL, "2", genKey, entry, generation, JSON.stringify(value),
				String(Number(process.env.CACHE_TTL_SECONDS ?? 60)),
			]);
			return value;
		} catch {
			return load(); // Redis down: go straight to the database
		}
	}

	async invalidate(scope: string) {
		await this.client.send("INCR", [`cache:${scope}:generation`]);
	}
}
```
