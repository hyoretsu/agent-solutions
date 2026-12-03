---
name: hyoretsu-react-hooks
kind: library
summary: "React hooks for URL query-string state and runtime style injection: already in the existing @hyoretsu/react-hooks."
use_when: Keep UI state in the URL or inject styles at runtime. Check this first.
tags: [react, hooks, url, query-string, state, style, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/react-hooks
---
Hooks: `setUrlState`, `useStyleInjection`. For typed query-param state in TanStack/Next apps also consider `nuqs` ([[nuqs]]).

## Example

```tsx
import { useEffect } from "react";

// Returns a new URL string with the params set (falsy values are removed).
export function setUrlState(states: Record<string, unknown>): string {
	const url = new URL(document.URL);
	for (const [key, value] of Object.entries(states)) {
		if (!value) url.searchParams.delete(key);
		else url.searchParams.set(key, String(value));
	}
	return url.toString();
}

// Injects a <style> once, skipping identical existing ones.
export function useStyleInjection(css: string) {
	useEffect(() => {
		for (const el of document.head.querySelectorAll("style")) if (el.innerHTML === css) return;
		const el = document.createElement("style");
		el.innerHTML = css;
		document.head.appendChild(el);
	}, [css]);
}

// history.replaceState(null, "", setUrlState({ tab: "details", q: "" }));
```
