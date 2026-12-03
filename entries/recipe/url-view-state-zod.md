---
name: url-view-state-zod
kind: recipe
summary: UI state in the URL query string validated by zod, defaults omitted, optimistic writes.
use_when: Shareable, back-button-safe filters, tabs and date ranges in a TanStack Router app.
tags: [url-state, zod, search-params, tanstack-router, usesyncexternalstore]
status: seen-in-use
checked: 2026-12-01
source: https://tanstack.com/router/latest/docs/framework/react/guide/search-params
---
- Custom `parseSearch`/`stringifySearch` keep plain strings (no JSON auto-parse); fallback to default on parse failure; a hook instance writes only while its original pathname is active; write deferred with `setTimeout(0)` then `navigate({ replace, resetScroll: false })`; throws on unmapped object fields. Richer than [[hyoretsu-react-hooks]] / [[nuqs]].

## Example

```ts
import { useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { z } from "zod";

export function useUrlViewState<T>(key: string, fallback: T, schema: z.ZodType<T>) {
  const router = useRouter();
  const [pathname] = useState(() => router.history.location.pathname);
  const lastHref = useRef(router.history.location.href);
  const href = useSyncExternalStore(
    useCallback(l => router.history.subscribe(l), [router]),
    () => {
      if (router.history.location.pathname === pathname) lastHref.current = router.history.location.href;
      return lastHref.current;
    },
  );
  const urlValue = useMemo(() => {
    const raw = new URL(href, "http://x").searchParams.get(key);
    if (raw === null) return fallback;
    try { return schema.parse(JSON.parse(raw)); } catch { return fallback; }
  }, [href, key, schema, fallback]);

  const [pending, setPending] = useState<{ baseHref: string; value: T } | null>(null);
  const value = pending && pending.baseHref === href ? pending.value : urlValue;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const setValue = useCallback((next: T) => {
    if (router.history.location.pathname !== pathname) return; // hidden screens must not write
    setPending({ baseHref: lastHref.current, value: next });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const url = new URL(router.history.location.href, "http://x");
      if (JSON.stringify(next) === JSON.stringify(fallback)) url.searchParams.delete(key); // omit defaults
      else url.searchParams.set(key, JSON.stringify(next));
      void router
        .navigate({ href: url.pathname + url.search, replace: true, resetScroll: false })
        .finally(() => setPending(null));
    }, 0);
  }, [fallback, key, pathname, router]);

  return [value, setValue] as const;
}
```
