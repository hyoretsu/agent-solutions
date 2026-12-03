---
name: sse-status-stream-db-recheck
kind: recipe
summary: Server-Sent Events stream fed by in-process pub/sub and a periodic re-read of the persisted status.
use_when: Live status updates behind several replicas without Redis pub/sub.
tags: [sse, tempo-real, replicas, polling-hibrido, status, stream]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `ReadableStream` that pushes changes from an in-process pub/sub and also re-reads the persisted status every 5 s, covering events handled by another replica or missed during subscribe; guards overlapping reads and cleans up on abort. Return it from the handler with `Content-Type: text/event-stream`. Clients that cannot use SSE: [[pix-confirmation-sse-polling]].

## Example

```ts
interface StatusStreamOptions {
	readStatus: () => Promise<{ status: string }>;
	signal: AbortSignal;
	subscribe: (listener: (status: string) => void) => () => void;
}

const encoder = new TextEncoder();

export function createStatusStream({ readStatus, signal, subscribe }: StatusStreamOptions) {
	let close = (_closeController = true) => {};
	return new ReadableStream<Uint8Array>({
		cancel: () => close(false),
		start(controller) {
			let closed = false;
			let reading = false;
			const send = (status: string) => {
				if (!closed) controller.enqueue(encoder.encode(`event: status\ndata: ${JSON.stringify({ status })}\n\n`));
			};
			const unsubscribe = subscribe(send);
			const refresh = async () => {
				if (closed || reading) return;
				reading = true;
				try {
					send((await readStatus()).status);
				} catch (error) {
					console.error("status re-read failed", error);
				} finally {
					reading = false;
				}
			};
			const timer = setInterval(() => void refresh(), 5_000);
			const onAbort = () => close();
			close = (closeController = true) => {
				if (closed) return;
				closed = true;
				clearInterval(timer);
				unsubscribe();
				signal.removeEventListener("abort", onAbort);
				if (closeController) controller.close();
			};
			signal.addEventListener("abort", onAbort, { once: true });
			if (signal.aborted) close();
			else void refresh();
		},
	});
}

// Handler: new Response(createStatusStream({...}), { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } })
```
