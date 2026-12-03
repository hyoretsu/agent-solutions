---
name: early-preload-lcp
kind: recipe
summary: Serialize a self-contained preload function into <head> to start API fetches and the LCP image before the bundle loads.
use_when: Improve LCP on a Vite SPA, or deep-linked images.
tags: [lcp, preload, performance, vite-plugin, srcset, spa, fetchpriority]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- A Vite plugin serializes a self-contained function into `<head>` (`earlyPreload.toString()` wrapped in an IIFE with the JSON config); it starts the fetches (parked in `window.__earlyFetch`, a Map url -> Promise, consumed once by a `takeEarlyResponse(url)` helper) and adds `<link rel=preload as=image fetchpriority=high imagesrcset>`. The function must not use imports or outer references. A reverse proxy can emit an identical preload for deep links; the code skips duplicates by element id.

## Example

```ts
// early-preload.ts: must stay self-contained (no imports, no outer references).
export type EarlyConfig = { apiUrl: string; imageWidths: number[]; imageSizes: string };

export function earlyPreload(config: EarlyConfig) {
	const store = new Map<string, Promise<Response | undefined>>();
	(window as unknown as { __earlyFetch: typeof store }).__earlyFetch = store;

	const url = `${config.apiUrl.replace(/\/+$/, "")}/public/items`;
	const pending = fetch(url, { credentials: "include" }).catch(() => undefined);
	store.set(url, pending);

	void pending.then(async response => {
		const items = response?.ok ? ((await response.clone().json()) as { imageUrl?: string }[]) : undefined;
		const imageUrl = items?.[0]?.imageUrl;
		if (!imageUrl || document.getElementById("hero-preload")) return;

		const link = document.createElement("link");
		link.rel = "preload";
		link.as = "image";
		link.href = imageUrl;
		link.setAttribute("fetchpriority", "high");
		link.setAttribute("imagesrcset", config.imageWidths.map(width => `${imageUrl}?width=${width} ${width}w`).join(", "));
		link.setAttribute("imagesizes", config.imageSizes);
		document.head.append(link);
	});
}

// Consumer: one-shot read of the parked response, then fall back to a normal fetch.
export function takeEarlyResponse(url: string) {
	const store = (window as unknown as { __earlyFetch?: Map<string, Promise<Response | undefined>> }).__earlyFetch;
	const entry = store?.get(url);
	store?.delete(url);
	return entry;
}

// vite.config.ts plugin: transformIndexHtml() => [{ tag: "script", injectTo: "head-prepend",
//   children: `(${earlyPreload.toString()})(${JSON.stringify(config)})` }]
```
