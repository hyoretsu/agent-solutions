---
name: sse-invalidation-progress-wake
kind: recipe
summary: EventSource drives debounced cache invalidation and wakes job-progress waiters, with a slow poll safety net.
use_when: Background workers finish after the HTTP response and the UI must follow progress.
tags: [sse, eventsource, polling, jobs, progresso, invalidacao]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Events batched 300 ms into invalidation operations; on every (re)connect (`ready`) all waiters re-read since pushes during downtime are lost; a dirty flag makes a push during a read trigger another read; fallback poll 20 s; `withCredentials`. `resumeImportBatch` keeps the accepted batch id in a Map and sessionStorage so a retry resumes instead of resubmitting. Server side: [[redis-pubsub-user-event-bus]].

## Example

```ts
import type { QueryClient } from "@tanstack/react-query";

const flushDelayMs = 300;
const waiters = new Map<string, Set<() => void>>();

export function onJobProgress(jobId: string, listener: () => void) {
  const set = waiters.get(jobId) ?? new Set<() => void>();
  set.add(listener);
  waiters.set(jobId, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) waiters.delete(jobId);
  };
}

export function connectInvalidation(client: QueryClient, url: string) {
  const source = new EventSource(url, { withCredentials: true });
  const pending = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    timer = undefined;
    for (const key of pending) void client.invalidateQueries({ queryKey: [key] });
    pending.clear();
  };

  // Pushes sent while the stream was down are lost: re-read on every (re)connect.
  source.addEventListener("ready", () => {
    for (const set of waiters.values()) for (const l of set) l();
  });

  source.addEventListener("domain", event => {
    const { aggregateType, aggregateId } = JSON.parse((event as MessageEvent<string>).data);
    if (aggregateType === "job") {
      for (const l of waiters.get(aggregateId) ?? []) l();
      return;
    }
    pending.add(aggregateType);
    timer ??= setTimeout(flush, flushDelayMs);
  });

  return () => {
    clearTimeout(timer);
    source.close();
  };
}
```
