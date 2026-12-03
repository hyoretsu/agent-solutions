---
name: pix-confirmation-sse-polling
kind: recipe
summary: Payment confirmation in React Native: streaming XHR as SSE accelerator plus polling as the source of truth.
use_when: Real-time 'payment confirmed' feedback in Expo/React Native, which has no native EventSource.
tags: [sse, eventsource, react-native, expo, polling, pix, tempo-real, xhr]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Read `xhr.responseText` incrementally and look for the completed status; reconnect the stream after 3 s if it ends.
- The SSE subject only lives in the process that received the webhook, so **polling the status endpoint every 2 s (after one immediate check) is the reliable confirmation**; SSE only speeds it up.

## Example

```ts
type Status = "pending" | "paid";

export function watchPayment(baseUrl: string, id: string, onPaid: () => void) {
	let stopped = false;
	let xhr: XMLHttpRequest | undefined;

	const finish = () => { if (!stopped) { stopped = true; xhr?.abort(); clearInterval(timer); onPaid(); } };

	const check = async () => {
		const res = await fetch(`${baseUrl}/payments/${id}/status`);
		const { status } = (await res.json()) as { status: Status };
		if (status === "paid") finish();
	};

	function openStream() {
		if (stopped) return;
		xhr = new XMLHttpRequest();
		xhr.open("GET", `${baseUrl}/payments/${id}/events`);
		xhr.setRequestHeader("Accept", "text/event-stream");
		let seen = 0;
		xhr.onprogress = () => {
			const chunk = xhr!.responseText.slice(seen);
			seen = xhr!.responseText.length;
			if (chunk.includes('"paid"')) finish();
		};
		xhr.onloadend = () => { if (!stopped) setTimeout(openStream, 3000); }; // reconnect
		xhr.send();
	}

	check(); // immediate check
	const timer = setInterval(check, 2000); // source of truth
	openStream(); // accelerator only
	return () => { stopped = true; xhr?.abort(); clearInterval(timer); };
}
```
