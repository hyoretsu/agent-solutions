---
name: redis-latency-budget
kind: recipe
summary: Per-request cumulative time budget for all Redis calls, with a local circuit breaker.
use_when: Redis is only an accelerator and a slow Redis must never slow requests.
tags: [redis, timeout, budget, fail-soft, latencia, circuit-breaker]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Default 100 ms total per request; calls race a timeout and trip a local breaker with a 1 s cooldown; one probe is allowed while recovering; a version counter ignores stale outcomes. Differs from [[redis-fail-soft-cache]] by using a cumulative per-request budget.

## Example

```ts
export class RedisUnavailableError extends Error {
	constructor(readonly reason: "timeout" | "circuit-open" | "budget-exhausted") {
		super(`Redis ${reason}`);
	}
}

// One instance per process; `spent` lives in a per-request store (AsyncLocalStorage).
interface RequestMetrics { redisWaitMs: number }

export class RedisBudget {
	private retryAt = 0;
	private version = 0;
	private probe: Promise<unknown> | undefined;
	constructor(
		private readonly getMetrics: () => RequestMetrics | undefined,
		private readonly cooldownMs = 1000,
		private readonly timeoutMs = 100,
	) {}

	async run<T>(operation: () => Promise<T>): Promise<T> {
		const version = this.version;
		const metrics = this.getMetrics();
		const remaining = this.timeoutMs - (metrics?.redisWaitMs ?? 0);
		if (remaining <= 0) throw new RedisUnavailableError("budget-exhausted");
		if (performance.now() < this.retryAt || this.probe) throw new RedisUnavailableError("circuit-open");

		const startedAt = performance.now();
		let timer: ReturnType<typeof setTimeout> | undefined;
		const attempt = Promise.race([
			Promise.resolve().then(operation),
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(new RedisUnavailableError("timeout")), remaining);
			}),
		]);
		if (this.retryAt > 0) this.probe = attempt; // recovering: single probe
		try {
			const result = await attempt;
			if (this.version === version) this.retryAt = 0; // ignore stale outcomes
			return result;
		} catch (error) {
			this.version++;
			this.retryAt = performance.now() + this.cooldownMs;
			throw error;
		} finally {
			if (timer) clearTimeout(timer);
			this.probe = undefined;
			if (metrics) metrics.redisWaitMs += performance.now() - startedAt;
		}
	}
}
```
