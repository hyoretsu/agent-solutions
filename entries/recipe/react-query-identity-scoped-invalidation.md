---
name: react-query-identity-scoped-invalidation
kind: recipe
summary: TanStack Query cache with per-identity, per-domain key roots and mutations declaring cache operations in meta.
use_when: Multi-user/guest apps where mutations must invalidate related queries without cross-account leaks or refetch storms.
tags: [tanstack-query, invalidacao, cache, mutation-meta, query-keys, react-query]
status: seen-in-use
checked: 2026-12-01
source: https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation
---
- Keys `["identity", identity, domain, ...]`; `meta.cacheOperations` applied once via `MutationCache` config; invalidations coalesced 50 ms per identity; dropped if identity changed meanwhile. `refreshQueries` never cancels an in-flight fetch: a write during a fetch triggers one trailing refetch (dirty flag). Query `meta.apiTags` from generated SDK keys filter what refetches. Default retry only 502/503/504 and network errors, once. Poll helper 30 s while pending, else 5 min.

## Example

```ts
import { MutationCache, QueryClient } from "@tanstack/react-query";

type Identity = `user:${string}` | `guest:${string}`;
let currentIdentity: () => Identity | null = () => null;

const domainKey = (id: Identity, domain: string) => ["identity", id, domain] as const;
export const keys = { accounts: { all: (id: Identity) => domainKey(id, "accounts") } };

declare module "@tanstack/react-query" {
	interface Register { mutationMeta: { cacheOperations?: { invalidate?: ((id: Identity) => readonly unknown[])[] } } }
}

const pending = new Map<Identity, Set<string>>();
const keyMap = new Map<string, readonly unknown[]>();
let client: QueryClient;

function scheduleRefresh(id: Identity, key: readonly unknown[]) {
	const k = JSON.stringify(key);
	keyMap.set(k, key);
	const set = pending.get(id);
	if (set) return void set.add(k); // coalesce
	pending.set(id, new Set([k]));
	setTimeout(() => {
		const batch = pending.get(id)!;
		pending.delete(id);
		if (currentIdentity() !== id) return; // identity changed: drop
		for (const k of batch) client.invalidateQueries({ queryKey: keyMap.get(k)! }); // refetches active, never cancels
	}, 50);
}

client = new QueryClient({
	defaultOptions: { queries: { retry: (n, e: any) => n < 1 && (!e?.status || [502, 503, 504].includes(e.status)) } },
	mutationCache: new MutationCache({
		onSuccess: (_d, _v, _c, mutation) => {
			const id = currentIdentity();
			if (!id) return;
			for (const op of mutation.meta?.cacheOperations?.invalidate ?? []) scheduleRefresh(id, op(id));
		},
	}),
});

// usage: useMutation({ mutationFn, meta: { cacheOperations: { invalidate: [keys.accounts.all] } } })
```
