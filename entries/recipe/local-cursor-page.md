---
name: local-cursor-page
kind: recipe
summary: Keyset paging over an in-memory or local array with a filter-bound cursor.
use_when: Paginate local data with the same contract as the server.
tags: [cursor, paginacao, local, keyset]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Cursor is base64 of a filter hash plus last position; sort key must end in a unique id; limit 1..100; filter mismatch rejects the cursor. Fetch `limit + 1` rows to know `hasMore`. Server version: [[cursor-pagination-filter-bound]].

## Example

```ts
const stable = (value: unknown): unknown => {
	if (Array.isArray(value)) return value.map(stable);
	if (value && typeof value === "object")
		return Object.fromEntries(
			Object.entries(value)
				.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
				.map(([key, item]) => [key, stable(item)]),
		);
	return value;
};
const compare = (left: string[], right: string[]) => {
	for (let i = 0; i < left.length; i++) {
		if (left[i] < right[i]) return -1;
		if (left[i] > right[i]) return 1;
	}
	return 0;
};

/** Descending keyset page; `position` must end with a unique immutable id. */
export function localCursorPage<Item>(
	rows: Item[],
	owner: string,
	filters: unknown,
	position: (item: Item) => string[],
	options: { cursor?: string | null; limit?: number } = {},
) {
	const limit = options.limit ?? 50;
	if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("Invalid limit");
	const filter = JSON.stringify(stable({ filters, owner }));
	let boundary: string[] | undefined;
	if (options.cursor) {
		try {
			const decoded = JSON.parse(decodeURIComponent(atob(options.cursor)));
			if (decoded.filter !== filter || !Array.isArray(decoded.position) || !decoded.position.every((p: unknown) => typeof p === "string"))
				throw new Error();
			boundary = decoded.position;
		} catch {
			throw new Error("Invalid cursor for these filters");
		}
	}
	const selected = rows
		.filter(row => !boundary || compare(position(row), boundary) < 0)
		.toSorted((a, b) => compare(position(b), position(a)))
		.slice(0, limit + 1);
	const items = selected.slice(0, limit);
	const last = items.at(-1);
	const hasMore = selected.length > limit;
	return {
		items,
		hasMore,
		nextCursor: hasMore && last ? btoa(encodeURIComponent(JSON.stringify({ filter, position: position(last) }))) : null,
	};
}
```
