---
name: infinite-carousel-hook
kind: recipe
summary: Horizontal looping row without cloning items: transform plus flex order rotation.
use_when: Netflix-style card row that wraps around with arrows and drag.
tags: [carrossel, carousel, loop, hook, flexbox, order, drag]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Each item renders once; the row moves by `transform`; when a card leaves fully on the left it goes to the end via flex `order` and the offset is compensated. Loop is off (`canLoop === false`, no arrows) when cards do not fill the viewport. Animation 450 ms ease-out-cubic; drag over 6 px counts as scroll, not click. API: `useInfiniteCarousel<T>(items)`.

## Example

```tsx
import { useLayoutEffect, useRef, useState } from "react";

// Track is `display:flex; gap`; child i gets style.order = (i - head + n) % n.
export function useCarouselCore(count: number) {
	const viewport = useRef<HTMLDivElement>(null);
	const track = useRef<HTMLDivElement>(null);
	const [head, setHead] = useState(0);
	const offset = useRef(0);

	const apply = () => {
		if (track.current) track.current.style.transform = `translate3d(${-offset.current}px,0,0)`;
	};

	/** Send cards that fully left the screen to the end and compensate the offset. */
	const normalize = () => {
		const el = track.current!;
		const gap = parseFloat(getComputedStyle(el).columnGap || "0") || 0;
		const kids = Array.from(el.children) as HTMLElement[];
		const ordered = [...kids].sort((a, b) => Number(a.style.order) - Number(b.style.order));
		let h = head;
		while (offset.current >= ordered[0].getBoundingClientRect().width + gap) {
			offset.current -= ordered[0].getBoundingClientRect().width + gap;
			ordered.push(ordered.shift()!);
			h = (h + 1) % count;
		}
		if (h !== head) setHead(h);
		apply();
	};

	useLayoutEffect(normalize);

	const slide = (px: number) => {
		const from = offset.current;
		const t0 = performance.now();
		const ease = (t: number) => 1 - Math.pow(1 - t, 3);
		const tick = (now: number) => {
			const p = Math.min(1, (now - t0) / 450);
			offset.current = from + px * ease(p);
			normalize();
			if (p < 1) requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
	};

	const orderOf = (i: number) => (i - head + count) % count;
	return { viewport, track, slide, orderOf };
}
```
