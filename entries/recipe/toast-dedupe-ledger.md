---
name: toast-dedupe-ledger
kind: recipe
summary: Sonner wrapper with dedupe keys, visible cap and operation ids so late completions cannot resurrect dismissed toasts.
use_when: Optimistic or background actions causing toast storms or ghost toasts.
tags: [sonner, toast, dedupe, loading]
status: seen-in-use
checked: 2026-12-01
source: https://sonner.emilkowal.ski/
---
- Identical error text dedupes by default; max 5 visible; ids prefixed with a per-session UUID; a toast replacing a loading toast lasts 4 s; raw errors mapped to friendly timeout/network messages. A refresh-status component keeps stale data visible with a retry button on failed refetch.

## Example

```ts
import { toast as sonner, type ExternalToast } from "sonner";

const MAX_TOASTS = 5;
const active = new Map<string | number, { key?: string; loading: boolean }>();
const dismissed = new Set<string | number>(); // dismissed loading ops: late completions are ignored
const idPrefix = `${crypto.randomUUID()}:`;
let sequence = 0;

type Opts = ExternalToast & { dedupeKey?: string };
type Kind = "message" | "success" | "info" | "warning" | "error" | "loading";

function emit(kind: Kind, message: string, { dedupeKey, ...data }: Opts = {}) {
  if (data.id !== undefined && dismissed.has(data.id)) {
    if (kind !== "loading") dismissed.delete(data.id);
    return data.id;
  }
  const key = dedupeKey ?? (kind === "error" ? message : undefined);
  const dup = key ? [...active].find(([, e]) => e.key === key)?.[0] : undefined;
  const id = dup ?? data.id ?? `${idPrefix}${++sequence}`;

  if (!active.has(id) && active.size >= MAX_TOASTS) {
    const oldest = active.keys().next().value!;
    active.delete(oldest);
    sonner.dismiss(oldest);
  }
  const wasLoading = active.get(id)?.loading;
  active.set(id, { key, loading: kind === "loading" });

  const forget = (t: { id: string | number }) => {
    if (active.get(t.id)?.loading) dismissed.add(t.id);
    active.delete(t.id);
  };
  const settings: ExternalToast = {
    ...data,
    id,
    duration: kind === "loading" ? Infinity : (data.duration ?? (wasLoading ? 4000 : undefined)),
    onDismiss: forget,
    onAutoClose: forget,
  };
  return (kind === "loading" ? sonner.message : sonner[kind])(message, settings);
}

export const toast = {
  error: (m: string, o?: Opts) => emit("error", m, o),
  success: (m: string, o?: Opts) => emit("success", m, o),
  loading: (m: string, o?: Opts) => emit("loading", m, o),
};
```
