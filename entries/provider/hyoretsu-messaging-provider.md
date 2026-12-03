---
name: hyoretsu-messaging-provider
kind: provider
summary: "Publish/consume queue messages (RabbitMQ or Kafka): already solved by the existing @hyoretsu/providers/messaging; reuse it."
use_when: Add queue/event messaging behind an interface. Check this existing provider first; swap RabbitMQ and Kafka without touching callers.
tags: [messaging, queue, rabbitmq, amqp, kafka, events, broker, provider, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/providers
---
- `messagingProviders` / `MessagingProvidersEnum` (`rabbitmq`, `kafka`); env `RABBITMQ_URL` or `KAFKA_BROKERS`. Optional peers `amqplib`, `kafkajs`.
- Delivery is at-least-once: make consumers idempotent and keep durable business events in the DB transaction/outbox (see the template's engineering rules).

## Example

```ts
import { connect, type Channel } from "amqplib";

interface Message {
	topic: string;
	data: Record<string, unknown>;
	options?: { fanout?: boolean; when?: Date };
}

let channel: Channel | undefined;
async function ensureChannel() {
	channel ??= await (await connect(process.env.RABBITMQ_URL!)).createChannel();
	return channel;
}

export async function publish(message: Message) {
	const ch = await ensureChannel();
	const buffer = Buffer.from(JSON.stringify(message));
	const { topic } = message;

	if (message.options?.fanout) {
		await ch.assertExchange(`fanout-${topic}`, "fanout");
		ch.publish(`fanout-${topic}`, "", buffer);
		return;
	}
	if (message.options?.when) {
		// Delayed delivery: TTL on a holding queue that dead-letters into the real queue.
		const delayed = `delayed-${topic}`;
		await ch.assertQueue(delayed, {
			durable: true,
			arguments: { "x-dead-letter-exchange": "", "x-dead-letter-routing-key": topic },
		});
		ch.sendToQueue(delayed, buffer, { expiration: Math.max(0, message.options.when.getTime() - Date.now()) });
		return;
	}
	await ch.assertQueue(topic, { durable: true });
	ch.sendToQueue(topic, buffer, { persistent: true });
}

export async function subscribe(topic: string, handler: (m: Message) => Promise<void>) {
	const ch = await ensureChannel();
	await ch.assertQueue(topic, { durable: true });
	await ch.consume(topic, async raw => {
		if (!raw) return;
		await handler(JSON.parse(raw.content.toString()));
		ch.ack(raw);
	});
}
```
