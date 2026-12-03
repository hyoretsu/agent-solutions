---
name: use-debounced-input
kind: library
summary: React hook: local responsive value with a debounced onChange that syncs from the external value.
use_when: Search/filter fields whose state lives in the URL or query params.
tags: [debounce, input, hook, nuqs, react, filtro, busca]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `useDebouncedInput(externalValue, onChange, delay = 300)` returns `[local, setLocal, flush]`; keeps native undo history, syncs from the external value only when it was not the one just sent, ref for the latest callback. Use with [[nuqs]].

## Example

```ts
import { useCallback, useEffect, useRef, useState } from "react";

export function useDebouncedInput(externalValue: string, onChange: (value: string) => void, delay = 300) {
	const [local, setLocal] = useState(externalValue);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const lastSent = useRef(externalValue);
	const onChangeRef = useRef(onChange);

	useEffect(() => {
		onChangeRef.current = onChange;
	}, [onChange]);

	// Adopt external changes (e.g. URL reset) unless they are just the value we sent.
	useEffect(() => {
		if (externalValue !== lastSent.current) {
			setLocal(externalValue);
			lastSent.current = externalValue;
		}
	}, [externalValue]);

	const handleChange = useCallback(
		(next: string) => {
			setLocal(next);
			clearTimeout(timer.current);
			timer.current = setTimeout(() => {
				lastSent.current = next;
				onChangeRef.current(next);
			}, delay);
		},
		[delay],
	);

	const flush = useCallback(() => {
		clearTimeout(timer.current);
		lastSent.current = local;
		onChangeRef.current(local);
	}, [local]);

	return [local, handleChange, flush] as const;
}
// Usage: const [local, setLocal] = useDebouncedInput(search, setSearch);
//        <input value={local} onChange={e => setLocal(e.currentTarget.value)} />
```
