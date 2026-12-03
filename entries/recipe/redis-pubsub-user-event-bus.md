---
name: redis-pubsub-user-event-bus
kind: recipe
summary: Per-user Redis channel for finished side effects, one shared subscriber per API process, streamed over SSE.
use_when: Live updates across API replicas and a worker.
tags: [realtime, sse, pubsub, redis, eventos, replicas]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- The worker publishes to a per-user channel; each API process keeps one subscriber, refcounts listeners per user, unsubscribes when the last leaves; uses `Bun.RedisClient` with `autoReconnect`; the SSE route just calls `subscribe` and unsubscribes on disconnect. Redis-free alternative: [[sse-status-stream-db-recheck]].

## Example

```ts
import { RedisClient } from "bun";

export interface RealtimeMessage { aggregateId?: string; aggregateType: string; eventType: string }
type Listener = (message: RealtimeMessage) => void;

const channel = (userId: string) => `myapp:realtime:${userId}`;
const connect = () => new RedisClient(process.env.REDIS_URL, { autoReconnect: true, connectionTimeout: 2_000 });

export class UserEventBus {
	private publisher?: RedisClient;
	private subscriber?: RedisClient; // one shared subscriber per process
	private readonly listeners = new Map<string, Set<Listener>>();

	async publish(userIds: string[], message: RealtimeMessage) {
		this.publisher ??= connect();
		const payload = JSON.stringify(message);
		await Promise.all(userIds.map(id => this.publisher!.publish(channel(id), payload)));
	}

	async subscribe(userId: string, listener: Listener) {
		let set = this.listeners.get(userId);
		if (!set) {
			set = new Set();
			this.listeners.set(userId, set);
			this.subscriber ??= connect();
			await this.subscriber.subscribe(channel(userId), payload => {
				for (const l of this.listeners.get(userId) ?? []) l(JSON.parse(payload));
			});
		}
		set.add(listener);
		return () => { // unsubscribe: refcount, drop channel with the last listener
			set.delete(listener);
			if (set.size > 0) return;
			this.listeners.delete(userId);
			void this.subscriber?.unsubscribe(channel(userId)).catch(() => undefined);
		};
	}
}
export const userEventBus = new UserEventBus();

// SSE route: stream messages to the client until it disconnects.
export function sseResponse(userId: string, signal: AbortSignal) {
	const encoder = new TextEncoder();
	return new Response(new ReadableStream({
		async start(controller) {
			const off = await userEventBus.subscribe(userId, m =>
				controller.enqueue(encoder.encode(`data: ${JSON.stringify(m)}\n\n`)));
			signal.addEventListener("abort", off);
		},
	}), { headers: { "content-type": "text/event-stream" } });
}
```
