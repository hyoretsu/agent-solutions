---
name: resilient-vite-hmr-websocket
kind: recipe
summary: Dev plugin wrapping WebSocket so suspended browsers/PWAs reconnect instead of full reloading.
use_when: Vite dev behind a TLS proxy, or installed-PWA dev sessions reloading after background pause.
tags: [vite, hmr, websocket, pwa, dev-server]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Proxy hmr config from `VITE_PUBLIC_WEB_URL` host/port (`wss` on 443); reconnect with backoff and on `visibilitychange`; `send` no-op unless open; `allowedHosts` set; `server.watch.ignored` excludes `**/src-tauri/**`.

## Example

```ts
const NativeWebSocket = window.WebSocket;
const HMR_PROTOCOL = "vite-hmr";

class ResilientSocket extends EventTarget {
	private attempts = 0;
	private timer: number | undefined;
	private socket: WebSocket;
	private active = true;
	onclose: ((e: CloseEvent) => void) | null = null;
	onerror: ((e: Event) => void) | null = null;
	onmessage: ((e: MessageEvent) => void) | null = null;
	onopen: ((e: Event) => void) | null = null;
	readonly OPEN = NativeWebSocket.OPEN;

	constructor(readonly url: string, readonly protocols?: string | string[]) {
		super();
		this.socket = this.connect();
		document.addEventListener("visibilitychange", this.onVisible);
	}
	get readyState() { return this.socket.readyState; }
	send(data: Parameters<WebSocket["send"]>[0]) {
		if (this.socket.readyState === NativeWebSocket.OPEN) this.socket.send(data);
	}
	close(code?: number, reason?: string) {
		this.active = false;
		window.clearTimeout(this.timer);
		document.removeEventListener("visibilitychange", this.onVisible);
		this.socket.close(code, reason);
	}
	private connect() {
		const s = new NativeWebSocket(this.url, this.protocols);
		s.addEventListener("open", () => { this.attempts = 0; this.emit("open", new Event("open")); });
		s.addEventListener("message", e => this.emit("message", new MessageEvent("message", { data: e.data })));
		s.addEventListener("error", () => this.emit("error", new Event("error")));
		// Vite reloads the page on any close; swallow it and reconnect instead.
		s.addEventListener("close", () => this.active && this.schedule());
		return s;
	}
	private emit(type: "error" | "message" | "open", event: Event) {
		this.dispatchEvent(event);
		(this as any)["on" + type]?.(event);
	}
	private onVisible = () => {
		if (document.visibilityState === "visible" && this.socket.readyState !== NativeWebSocket.OPEN) this.schedule(0);
	};
	private schedule(delay = Math.min(1_000 * 2 ** this.attempts++, 30_000)) {
		if (document.visibilityState !== "visible" || this.timer || !this.active) return;
		this.timer = window.setTimeout(() => {
			this.timer = undefined;
			if (this.socket.readyState !== NativeWebSocket.OPEN && this.active) this.socket = this.connect();
		}, delay);
	}
}

window.WebSocket = new Proxy(NativeWebSocket, {
	construct(Target, args: [string, string | string[] | undefined]) {
		const [url, protocols] = args;
		const isHmr = Array.isArray(protocols) ? protocols.includes(HMR_PROTOCOL) : protocols === HMR_PROTOCOL;
		return isHmr ? new ResilientSocket(url, protocols) : Reflect.construct(Target, args);
	},
}) as typeof WebSocket;
```
