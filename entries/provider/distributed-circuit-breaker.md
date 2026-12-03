---
name: distributed-circuit-breaker
kind: provider
summary: Redis-backed circuit breaker (and Postgres lease slots) shared across workers/replicas.
use_when: Protect calls to a flaky or rate-limited external API from cascading failures or concurrent hammering.
tags: [circuit-breaker, resiliencia, disjuntor, redis, rate-limit, concorrencia, semaforo, external-api, fallback]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Options: `service`, `windowMs`, `minimumSamples`, `failureThreshold` (0..1 failure ratio), `openMs`, `probeLeaseMs`, `classify` (success/failure/ignore), `onTransition`. All logic runs in Lua scripts (`acquire`, `complete`, `inspect`) with time from Redis TIME, so workers with different clocks agree; half-open allows one leased probe, an expired probe lease reopens the circuit; permits carry a generation so late completions from older generations are fenced. If Redis is down it throws `CircuitUnavailableError` and denies the call. It never retries (never retry mutations). Keys use a `{service}` hash tag and a service namespace prefix.
- Also useful: Postgres lease slots (`FOR UPDATE SKIP LOCKED`, 90 s lease; names over 40 chars are SHA-256 hashed) to cap concurrent calls per provider.

## Example

```ts
import { RedisClient } from "bun";

type Outcome = "success" | "failure" | "ignore";
export class CircuitOpenError extends Error {}

const acquire = `
local t = redis.call('TIME'); local now = t[1]*1000 + math.floor(t[2]/1000)
local state = redis.call('HGET',KEYS[1],'state') or 'CLOSED'
if state == 'OPEN' then
  if now - tonumber(redis.call('HGET',KEYS[1],'openedAt') or '0') < tonumber(ARGV[1]) then return 0 end
  redis.call('HSET',KEYS[1],'state','HALF_OPEN','leaseUntil',now+tonumber(ARGV[2])); return 1
end
if state == 'HALF_OPEN' then
  if tonumber(redis.call('HGET',KEYS[1],'leaseUntil') or '0') > now then return 0 end
  redis.call('HSET',KEYS[1],'leaseUntil',now+tonumber(ARGV[2])); return 1
end
return 1`;

const complete = `
local t = redis.call('TIME'); local now = t[1]*1000 + math.floor(t[2]/1000)
local state = redis.call('HGET',KEYS[1],'state') or 'CLOSED'
if state == 'HALF_OPEN' then
  if ARGV[1] == 'success' then redis.call('HSET',KEYS[1],'state','CLOSED','leaseUntil',0); redis.call('DEL',KEYS[2])
  else redis.call('HSET',KEYS[1],'state','OPEN','openedAt',now,'leaseUntil',0) end
  return 1
end
if ARGV[1] == 'ignore' then return 1 end
redis.call('ZREMRANGEBYSCORE',KEYS[2],'-inf',now-tonumber(ARGV[2]))
redis.call('ZADD',KEYS[2],now,now..':'..math.random(1e9)..':'..ARGV[1]); redis.call('PEXPIRE',KEYS[2],ARGV[2])
local m = redis.call('ZRANGE',KEYS[2],0,-1); local f = 0
for _,v in ipairs(m) do if string.sub(v,-7)=='failure' then f = f + 1 end end
if #m >= tonumber(ARGV[3]) and f/#m >= tonumber(ARGV[4]) then redis.call('HSET',KEYS[1],'state','OPEN','openedAt',now) end
return 1`;

export class CircuitBreaker {
	private redis = new RedisClient(process.env.REDIS_URL, { autoReconnect: true, connectionTimeout: 500 });
	private keys: string[];
	constructor(service: string, private o: { windowMs: number; minSamples: number; threshold: number; openMs: number; probeMs: number }) {
		this.keys = [`circuit:{${service}}:state`, `circuit:{${service}}:samples`];
	}
	private run(script: string, args: (string | number)[]) {
		return this.redis.send("EVAL", [script, "2", ...this.keys, ...args.map(String)]);
	}
	async execute<T>(op: () => Promise<T>, classify: (e?: unknown) => Outcome = e => (e ? "failure" : "success")): Promise<T> {
		if (!(await this.run(acquire, [this.o.openMs, this.o.probeMs]))) throw new CircuitOpenError();
		try {
			const value = await op();
			await this.run(complete, [classify(), this.o.windowMs, this.o.minSamples, this.o.threshold]);
			return value;
		} catch (error) {
			await this.run(complete, [classify(error), this.o.windowMs, this.o.minSamples, this.o.threshold]);
			throw error; // no automatic retries
		}
	}
}
```
