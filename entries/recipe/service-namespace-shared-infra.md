---
name: service-namespace-shared-infra
kind: recipe
summary: One helper prefixes every Redis key, lock, fence, exchange and queue (including retry/DLQ) per environment.
use_when: Dev and prod (or several services) share one Redis or RabbitMQ.
tags: [namespace, redis, rabbitmq, isolamento, multi-env, service-namespace]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Env `SERVICE_NAMESPACE`, default follows `NODE_ENV`: production keeps legacy unprefixed names, dev is always prefixed. Documented as a "shared Redis and RabbitMQ isolation" rule in the project ([[transactional-outbox-rabbitmq]], [[distributed-circuit-breaker]]).

## Example

```ts
// Production keeps legacy unprefixed names; any other env is always prefixed.
export function serviceNamespace() {
	return process.env.SERVICE_NAMESPACE?.trim() || (process.env.NODE_ENV === "production" ? "myapp" : "myapp_dev");
}

export function cacheKey(suffix: string) {
	return `${serviceNamespace()}:${suffix}`;
}

export function brokerExchange(exchange: string) {
	return exchange.replace(/^myapp\./, `${serviceNamespace()}.`);
}

export function brokerQueue(queue: string) {
	const namespace = serviceNamespace();
	// Preserve existing production queues and their pending messages.
	return namespace === "myapp" ? queue : `${namespace}:${queue}`;
}

// Apply to every shared resource: keys, locks, fences, exchanges, queues, retry and DLQ queues.
// brokerQueue("jobs") -> "jobs" in prod, "myapp_dev:jobs" in dev.
```
