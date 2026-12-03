---
name: offline-write-queue
kind: recipe
summary: Zustand-persisted queue of pending writes that flushes on login, on reconnect and every 30 s.
use_when: Offline-tolerant mutations in a web/Tauri app.
tags: [offline, pwa, fila-offline, sync, zustand, persist, queue]
status: seen-in-use
checked: 2026-12-01
source: https://zustand.docs.pmnd.rs/integrations/persisting-store-data
---
- Per-user queue with `display` data so the UI shows pending items before sync; flush on the `online` event and every 30 s while pending. Each item carries a client-generated id, so enqueue dedupes and the server can treat retries idempotently. Outcome per item: `done`, `retry` (no HTTP status, 401 or 5xx: stop flushing, keep order) or `dropped` (4xx such as 404/409/422 never succeed; drop so the queue is not blocked). Never auto-retry mutations after a transport failure and keep request timeouts off (the Ky transport resolves `options?.timeout ?? config.timeout ?? false`). Concurrent flushes share one in-flight promise. After sync, invalidate the related queries.

## Example

```ts
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type QueuedItem = { id: string; userId: string; kind: "create-note"; body: { id: string; text: string } };
type Outcome = "done" | "dropped" | "retry";

export const useQueue = create<{ items: QueuedItem[]; enqueue(i: QueuedItem): void; remove(id: string): void }>()(
	persist(
		set => ({
			items: [],
			enqueue: item => set(s => (s.items.some(i => i.id === item.id) ? s : { items: [...s.items, item] })),
			remove: id => set(s => ({ items: s.items.filter(i => i.id !== id) })),
		}),
		{ name: "offline-queue", storage: createJSONStorage(() => localStorage) },
	),
);

async function send(item: QueuedItem): Promise<Outcome> {
	try {
		const res = await fetch("/api/notes", { method: "POST", body: JSON.stringify(item.body), headers: { "content-type": "application/json" } });
		if (res.ok) return "done";
		return res.status === 401 || res.status >= 500 ? "retry" : "dropped";
	} catch {
		return "retry"; // network failure
	}
}

let flushing: Promise<void> | undefined;
export function flush(userId: string) {
	flushing ??= (async () => {
		for (const item of useQueue.getState().items.filter(i => i.userId === userId)) {
			const outcome = await send(item);
			if (outcome === "retry") break; // keep order, try later
			useQueue.getState().remove(item.id);
		}
	})().finally(() => (flushing = undefined));
	return flushing;
}

// triggers: login, reconnect, and a 30 s interval while items are pending
window.addEventListener("online", () => flush("current-user"));
setInterval(() => useQueue.getState().items.length && flush("current-user"), 30_000);
```
