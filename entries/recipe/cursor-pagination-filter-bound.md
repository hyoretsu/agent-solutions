---
name: cursor-pagination-filter-bound
kind: recipe
summary: Opaque base64url cursor that embeds a SHA-256 of the canonicalized filters and the user id.
use_when: Cursor/keyset pagination where stale cursors must not return wrong pages or leak across users.
tags: [paginacao, cursor, keyset, hash, filtros, seguranca]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Filter keys are sorted recursively before hashing and the hash is compared on decode: reusing a cursor with different filters (or another user) returns 400. The cursor payload is `{ filterHash, value }` where `value` is the keyset position (validated by a type guard). Client-side twin: [[local-cursor-page]].

## Example

```ts
import { createHash } from "node:crypto";

const stable = (value: unknown): unknown => {
	if (Array.isArray(value)) return value.map(stable);
	if (value && typeof value === "object")
		return Object.fromEntries(
			Object.entries(value)
				.sort(([a], [b]) => a.localeCompare(b))
				.map(([key, item]) => [key, stable(item)]),
		);
	return value;
};

export const filterHash = (userId: string, filters: unknown) =>
	createHash("sha256").update(JSON.stringify(stable({ filters, userId }))).digest("hex");

export const encodeCursor = <V>(cursor: { filterHash: string; value: V }) =>
	Buffer.from(JSON.stringify(cursor)).toString("base64url");

export function decodeCursor<V>(
	cursor: string | undefined,
	expectedHash: string,
	validate: (value: unknown) => value is V,
): V | null {
	if (!cursor) return null;
	try {
		const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
		if (parsed.filterHash !== expectedHash || !validate(parsed.value)) throw new Error("mismatch");
		return parsed.value;
	} catch {
		throw Object.assign(new Error("Invalid cursor for these filters"), { status: 400 });
	}
}

// Keyset position must end in a unique id, e.g. { createdAt: string; id: string }
// WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT n + 1
```
