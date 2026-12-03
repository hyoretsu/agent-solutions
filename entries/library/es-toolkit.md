---
name: es-toolkit
kind: library
summary: es-toolkit, modern fast replacement for lodash utilities.
use_when: Generic collection/object/string helpers (groupBy, chunk, debounce, pick, uniq).
tags: [lodash, utils, helpers, collections, debounce, groupby, es-toolkit]
status: seen-in-use
checked: 2026-12-01
source: https://es-toolkit.dev
---
Check [[hyoretsu-utils]] first for the user's own domain helpers; use this for generic ones. Prefer it over adding lodash.

## Example

```ts
import { chunk, debounce, groupBy, pick, uniq } from "es-toolkit";

const rows = [{ id: 1, kind: "a" }, { id: 2, kind: "b" }, { id: 3, kind: "a" }];

const byKind = groupBy(rows, row => row.kind); // { a: [...], b: [...] }
const pages = chunk(rows, 2); // [[row1,row2],[row3]]
const kinds = uniq(rows.map(row => row.kind)); // ["a","b"]
const slim = pick(rows[0], ["id"]); // { id: 1 }
const onSearch = debounce((term: string) => console.log(term), 300);
onSearch("abc");
```
