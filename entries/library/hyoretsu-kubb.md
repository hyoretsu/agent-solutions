---
name: hyoretsu-kubb
kind: library
summary: "Typed frontend SDK from OpenAPI with a shared TanStack Query client: already solved by the existing @hyoretsu/kubb helpers."
use_when: Generate a typed SDK from an OpenAPI file and share one fetch/query client setup. Check this first.
tags: [kubb, sdk, openapi, codegen, tanstack, react-query, client, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/kubb
---
Exports `createConfig`, `createClient`, `createOperationClient`, `tanstackClient`, `generateTagKey`. Flow in these projects: backend `bun run export` writes `openapi.json`, then frontend `bun run generate` (kubb) regenerates the generated SDK folder, which is git-ignored and never edited by hand. See [[kubb]].

## Example

```ts
// kubb.config.ts
import { createConfig } from "@hyoretsu/kubb/config";

export default createConfig({
	config: {
		"http://localhost:3000": { name: "api", docsPath: "/openapi/json" },
		// or from a file emitted by the backend:
		// "local": { name: "api", jsonPath: "../backend/out/openapi.json" },
	},
	dateType: "string",
});
```

```ts
// client setup (frontend)
import { tanstackClient } from "@hyoretsu/kubb/client";

// Default staleTime is 1 minute, no refetch on window focus, and every
// successful mutation invalidates the queries sharing its tag key.
export const queryClient = tanstackClient({ staleTime: 30_000 });
```
