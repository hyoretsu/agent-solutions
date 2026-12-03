---
name: wxt
kind: framework
summary: WXT, the framework for building cross-browser (Chrome MV3, Firefox) browser extensions with Vite and TypeScript.
use_when: Build a browser extension (background worker, content script, popup) instead of hand-writing manifest.json and bundling.
tags: [extension, extensao, navegador, chrome, browser-extension, wxt, manifest, mv3, content-script, popup, background, firefox, vite]
status: seen-in-use
checked: 2026-12-01
source: https://wxt.dev
---
Used with wxt `^0.20`:
- `wxt.config.ts` holds `defineConfig({ manifest: { name, action, host_permissions, permissions } })`. Keep permissions minimal: for example only `alarms`, `storage` and host access to YouTube plus its API origin (no `tabs`, no `<all_urls>`); the API origin is built from env `WXT_API_URL`.
- File-based entrypoints under `entrypoints/`: `background.ts`, `popup/` (UI), `youtube.content.ts` (content script matched to a site). Shared logic in `lib/` (config, messages, queue, tracker).
- Scripts: `wxt` (dev with HMR), `wxt build`, `wxt zip` (store package), type-check `wxt prepare && tsc --noEmit` (`wxt prepare` generates the typings first).
- Env vars exposed to the extension must start with `WXT_`.
Real-world pattern on top of it: [[extension-cookie-session-queue]] (a YouTube watch tracker). Backend must allow the extension origin (`EXTENSION_ORIGINS`).

## Example

```ts
// wxt.config.ts
import { defineConfig } from "wxt";

export default defineConfig({
  manifest: {
    name: "My Extension",
    action: {},
    permissions: ["alarms", "storage"],
    host_permissions: ["*://*.youtube.com/*", `${process.env.WXT_API_URL}/*`],
  },
});

// entrypoints/youtube.content.ts
export default defineContentScript({
  matches: ["*://*.youtube.com/*"],
  main() {
    browser.runtime.sendMessage({ type: "visit", url: location.href });
  },
});

// entrypoints/background.ts
export default defineBackground(() => {
  browser.runtime.onMessage.addListener((msg) => {
    if (msg.type === "visit") console.log("visit", msg.url);
  });
});
```
