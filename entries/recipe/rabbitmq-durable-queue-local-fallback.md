---
name: rabbitmq-durable-queue-local-fallback
kind: recipe
summary: RabbitMQ publisher with confirms and an inline idempotent fallback when the broker is down.
use_when: Durable background processing with retries and a dead-letter queue that must still work if the broker is unavailable.
tags: [rabbitmq, fila, webhook, dead-letter, retry, amqp, fallback, idempotente]
status: seen-in-use
checked: 2026-12-01
source: https://www.npmjs.com/package/amqp-connection-manager
---
- `amqp-connection-manager`, durable queues, persistent messages, publish timeout 10 s, prefetch 1, ack only after processing succeeds; 3 retries, then `<queue>.failed`. If the broker is down an in-memory queue runs the idempotent handler inline. A timed-out publish can still arrive later, so keep signature checks and atomic settlement guards. Env `RABBITMQ_URL`. See also [[transactional-outbox-rabbitmq]], [[queue-messaging-rabbitmq-kafka]].

## Example

```ts
import amqp, { type ChannelWrapper } from "amqp-connection-manager";
import type { ConfirmChannel, ConsumeMessage } from "amqplib";

const connection = amqp.connect([process.env.RABBITMQ_URL!]);
const publisher: ChannelWrapper = connection.createChannel({ confirm: true } as never);
const handlers = new Map<string, (msg: unknown) => Promise<void>>();

export async function publish(queue: string, message: unknown) {
	try {
		await publisher.addSetup((ch: ConfirmChannel) => ch.assertQueue(queue, { durable: true }));
		await Promise.race([
			publisher.sendToQueue(queue, Buffer.from(JSON.stringify(message)), { persistent: true }),
			new Promise((_, rej) => setTimeout(() => rej(new Error("publish timeout")), 10_000)),
		]);
	} catch {
		// Broker down or timed out (the message may still arrive later): run the idempotent handler inline.
		await handlers.get(queue)?.(message);
	}
}

export function consume(queue: string, handler: (msg: unknown) => Promise<void>) {
	handlers.set(queue, handler);
	const consumer = connection.createChannel({
		setup: async (ch: ConfirmChannel) => {
			await ch.assertQueue(queue, { durable: true });
			await ch.assertQueue(`${queue}.failed`, { durable: true });
			await ch.prefetch(1);
			await ch.consume(queue, async (m: ConsumeMessage | null) => {
				if (!m) return;
				try {
					await handler(JSON.parse(m.content.toString()));
				} catch {
					const attempts = Number(m.properties.headers?.["x-attempts"] ?? 0) + 1;
					await publisher.sendToQueue(attempts < 3 ? queue : `${queue}.failed`, m.content, {
						persistent: true,
						headers: { "x-attempts": attempts },
					});
				}
				ch.ack(m); // ack only after processing or re-queue
			});
		},
	});
	return consumer;
}
```
