---
name: ui-interaction-hooks
kind: library
summary: Modal/form interaction hooks and helpers (dialog history, scroll keys, viewport shift, mask caret).
use_when: Robust modal back-button, mobile-keyboard avoidance and form shortcuts in a Radix/shadcn + Tailwind 4 app.
tags: [modal, dialog, history, hooks, mobile, keyboard, viewport, mask, radix, shadcn]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Hook set: `use-dialog-history`, `use-scroll-keys`, `use-form-keys` (Ctrl+Enter submits), `use-scroll-boundary`, `use-popup-viewport-shift` (follows the VisualViewport so the mobile keyboard does not cover dialogs), `use-mask-caret`, `use-debounced-input`, `use-countdown`; helpers `dialog-history`, `visible-viewport`, `fixed-mask`, `time-mask`.
- Rule: never close a modal with a bare `history.back()`; a deep-linked modal has no previous entry. Use the shared helper (go back if the modal's own entry exists, else `replace` to the parent route). The dialog-history helper keeps a stack of dialog ids in history state, one entry per dialog; `retain` pushes, `release` goes back (deferred by a microtask so React StrictMode effect replay does not pop it).

## Example

```ts
import type { RouterHistory } from "@tanstack/history";

const KEY = "dialogStack";
const stack = (h: RouterHistory) => ((h.location.state as { [KEY]?: string[] })[KEY] ?? []);

export function createDialogHistory(history: RouterHistory) {
	const dialogs = new Map<string, { close: () => void; href: string; version: number }>();

	history.subscribe(() => {
		const current = stack(history);
		for (const [id, d] of dialogs) {
			if (d.href !== history.location.href || !current.includes(id)) {
				dialogs.delete(id);
				d.close(); // browser back/forward closed it
			}
		}
	});

	return {
		retain(id: string, close: () => void) {
			const existing = dialogs.get(id);
			if (existing) { existing.version++; existing.close = close; return; }
			dialogs.set(id, { close, href: history.location.href, version: 0 });
			history.push(history.location.href, {
				...history.location.state,
				[KEY]: [...stack(history).filter(v => dialogs.has(v)), id],
			});
		},
		release(id: string) {
			const d = dialogs.get(id);
			if (!d) return;
			const version = ++d.version;
			queueMicrotask(() => {
				if (dialogs.get(id) !== d || d.version !== version) return; // StrictMode re-retained
				dialogs.delete(id);
				if (stack(history).at(-1) === id) history.back();
			});
		},
	};
}
```
