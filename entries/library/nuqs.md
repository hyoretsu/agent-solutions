---
name: nuqs
kind: library
summary: nuqs, type-safe URL query-string state hooks for React.
use_when: Keep filters, tabs or pagination in the URL as typed query params.
tags: [url, query-string, state, nuqs, filters, react, search-params]
status: seen-in-use
checked: 2026-12-01
source: https://nuqs.dev
---
Alternative to the user's tiny [[hyoretsu-react-hooks]] `setUrlState`; check what the project already uses. Pairs with [[use-debounced-input]] for search fields.

## Example

```ts
import { parseAsInteger, parseAsString, useQueryState } from "nuqs";

export function Filters() {
	const [search, setSearch] = useQueryState("search", parseAsString.withDefault(""));
	const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));

	return (
		<input
			onChange={event => {
				void setSearch(event.currentTarget.value || null); // null removes the param
				void setPage(1);
			}}
			placeholder="Search"
			value={search}
		/>
	);
}
// Wrap the app once in the NuqsAdapter for your router (e.g. nuqs/adapters/react) at the root.
```
