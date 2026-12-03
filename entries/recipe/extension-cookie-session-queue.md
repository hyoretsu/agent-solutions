---
name: extension-cookie-session-queue
kind: recipe
summary: Browser extension that reports usage to a web app using its cookie session and a retry queue.
use_when: Detect video watching on YouTube, or any extension reusing a web app's session with offline retry.
tags: [extension, content-script, youtube, watch-time, queue, cookie-session, spa, yt-navigate-finish]
status: seen-in-use
checked: 2026-12-01
source: https://wxt.dev
---
- Built on [[wxt]]. Counts real playback time (seeks do not count) and reports at 90% played; resets on `yt-navigate-finish` and `loadstart`; ignores live streams and videos under 10 s; supports Shorts.
- Queue in `browser.storage.local`, serialized, one entry per video id. Requests use `credentials: "include"`: 401 means signed out (entry stays), other 4xx drops it, 5xx/network retries.
- Backend needs `EXTENSION_ORIGINS=chrome-extension://<id>` for CORS and Better Auth CSRF; extension env `WXT_API_URL`, `WXT_APP_URL`. The backend dedupes in-process over 24 h (not safe across replicas without a unique constraint). `wxt zip` goes to CI as an artifact; never auto-uploaded to the Chrome Web Store.

## Example

```ts
const WATCHED_RATIO = 0.9;
const MIN_DURATION = 10; // seconds
const MAX_STEP = 2.5; // largest currentTime jump still counted as playback (2x speed)

export class WatchTracker {
	private last: number | undefined;
	private watched = 0;
	private fired = false;
	constructor(private onWatched: (seconds: number) => void) {}

	reset() {
		this.last = undefined;
		this.watched = 0;
		this.fired = false;
	}

	update(currentTime: number, duration: number) {
		const prev = this.last;
		this.last = currentTime;
		if (this.fired || !Number.isFinite(duration) || duration < MIN_DURATION) return;
		if (prev !== undefined) {
			const step = currentTime - prev;
			if (step > 0 && step <= MAX_STEP) this.watched += step; // seeks never count
		}
		if (this.watched >= duration * WATCHED_RATIO) {
			this.fired = true;
			this.onWatched(Math.round(this.watched));
		}
	}
}

// Retry queue: one entry per video id, serialized writes
let chain: Promise<unknown> = Promise.resolve();
export function enqueue(videoId: string, seconds: number) {
	chain = chain.then(async () => {
		const { queue = {} } = await browser.storage.local.get("queue");
		queue[videoId] = { seconds };
		await browser.storage.local.set({ queue });
	});
}

export async function flush() {
	const { queue = {} } = await browser.storage.local.get("queue");
	for (const [id, body] of Object.entries<any>(queue)) {
		try {
			const res = await fetch(`${import.meta.env.WXT_API_URL}/watched/${id}`, {
				method: "POST",
				credentials: "include",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body),
			});
			if (res.status === 401 || res.status >= 500) continue; // signed out / retry later: keep
			delete queue[id]; // success or permanent 4xx
		} catch {} // offline: keep
	}
	await browser.storage.local.set({ queue });
}
```
