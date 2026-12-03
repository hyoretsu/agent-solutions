---
name: react-render-profiler-playwright
kind: recipe
summary: Playwright installs a minimal React DevTools hook and records per-component renders and update origins.
use_when: A comparable render-count regression signal without the DevTools UI.
tags: [react, profiling, playwright, fiber, performance, renderizacao]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Needs the dev React build (use the Vite dev server, not preview); uses the `PerformedWork` flag and bailout detection; StrictMode double renders excluded; counts matter more than ms. Playwright config: `workers: 1`, `headless: false`, env `PERFORMANCE_CHROMIUM_PATH`. A separate offline GTK WebKit2 diagnostic script blocks network via a bad proxy, freezes `Date` and fakes `fetch`.

## Example

```ts
import { test } from "@playwright/test";

interface Stat { name: string; renders: number; selfMs: number }

// Injected before app scripts: a minimal DevTools hook React reports commits to.
const initScript = () => {
	const PERFORMED_WORK = 1;
	const tags = new Set([0, 1, 11, 14, 15]); // function, class, forwardRef, memo
	let recording = false, commits = 0;
	let stats = new Map<string, Stat>();
	const nameOf = (f: any) =>
		typeof f.type === "function"
			? f.type.displayName || f.type.name || "(anonymous)"
			: f.type?.render?.name || f.type?.type?.name || "(anonymous)";
	const visit = (f: any) => {
		if (tags.has(f.tag) && f.flags & PERFORMED_WORK) {
			let kids = 0;
			for (let c = f.child; c; c = c.sibling) kids += c.actualDuration || 0;
			const name = nameOf(f);
			const s = stats.get(name) ?? { name, renders: 0, selfMs: 0 };
			s.renders++;
			s.selfMs += Math.max(0, (f.actualDuration || 0) - kids);
			stats.set(name, s);
		}
		// Shared first child with the alternate = bailed out, stale flags ignored.
		if (f.child && (!f.alternate || f.child !== f.alternate.child))
			for (let c = f.child; c; c = c.sibling) visit(c);
	};
	let id = 1;
	Object.assign(window, {
		__REACT_DEVTOOLS_GLOBAL_HOOK__: {
			checkDCE() {}, inject: () => id++, isDisabled: false, renderers: new Map(),
			supportsFiber: true, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {},
			onCommitFiberRoot(_: number, root: any) {
				if (!recording) return;
				commits++;
				visit(root.current);
			},
		},
		__profiler: {
			start() { commits = 0; stats = new Map(); recording = true; },
			stop() {
				recording = false;
				return { commits, components: [...stats.values()].sort((a, b) => b.renders - a.renders) };
			},
		},
	});
};

test("render counts", async ({ page }) => {
	await page.addInitScript(initScript);
	await page.goto("http://localhost:5173/"); // Vite dev server, not preview
	await page.evaluate(() => (window as any).__profiler.start());
	await page.getByRole("button", { name: "Next" }).click();
	const profile = await page.evaluate(() => (window as any).__profiler.stop());
	console.table(profile.components.slice(0, 10));
});
```
