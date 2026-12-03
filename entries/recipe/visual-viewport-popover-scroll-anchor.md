---
name: visual-viewport-popover-scroll-anchor
kind: recipe
summary: DOM helpers for mobile web/Tauri: viewport-aware popover side, scroll-boundary blocking, scroll anchoring, infinite-scroll sentinel.
use_when: Popovers and dialogs misbehaving under the on-screen keyboard or during route changes.
tags: [visualviewport, scroll-anchor, intersectionobserver, teclado-mobile, popover]
status: seen-in-use
checked: 2026-12-01
source: https://developer.mozilla.org/docs/Web/API/VisualViewport
---
- Popover side chosen from `visualViewport` space and set as a CSS var; wheel/touch blocked at a layer unless a child scrolls; `captureScrollPosition`/`restoreScrollPosition` keep a `data-scroll-anchor` element steady; infinite-scroll sentinel with 160 px bottom margin and one-shot guard (needs `data-slot="scroll-area-viewport"` root); `flushSync` closes popups on `onBeforeNavigate` before `Activity` hides the screen. Complements [[ui-interaction-hooks]].

## Example

```ts
import { useLayoutEffect, useState } from "react";

/** Choose top/bottom from the visible area, including the on-screen keyboard. */
export function usePopoverPlacement(preferred: "top" | "bottom", offset: number) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [side, setSide] = useState(preferred);

  useLayoutEffect(() => {
    if (!el) return;
    const trigger = document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(el.id)}"]`);
    if (!trigger) return;
    const vv = window.visualViewport;
    let frame = 0;
    const update = () => {
      const top = (vv?.offsetTop ?? 0) + 16;
      const bottom = (vv?.offsetTop ?? 0) + (vv?.height ?? window.innerHeight) - 16;
      const rect = trigger.getBoundingClientRect();
      const above = Math.max(0, Math.min(bottom, rect.top) - top);
      const below = Math.max(0, bottom - Math.max(top, rect.bottom));
      el.style.setProperty("--popover-side-height", `${Math.max(1, Math.max(above, below) - offset)}px`);
      setSide(above > below ? "top" : below > above ? "bottom" : preferred);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    const ro = new ResizeObserver(schedule);
    ro.observe(trigger);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", schedule);
    update();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", schedule);
    };
  }, [el, preferred, offset]);

  return { ref: setEl, side };
}
```
