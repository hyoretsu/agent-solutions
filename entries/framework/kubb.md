---
name: kubb
kind: framework
summary: Kubb, OpenAPI-to-TypeScript code generator (types, zod schemas, TanStack Query hooks).
use_when: Generate a typed frontend SDK and hooks from a backend's OpenAPI spec.
tags: [kubb, openapi, sdk, codegen, react-query, zod, generator]
status: seen-in-use
checked: 2026-12-01
source: https://kubb.dev
---
Plugins used: `@kubb/plugin-oas`, `plugin-ts`, `plugin-zod`, `plugin-react-query`. Run `kubb generate` (script `generate`) after the backend `export` (see [[elysia]]). Output folder `generated/` is ignored by git and never edited. Helpers: [[hyoretsu-kubb]].
Pipeline order in monorepos: `bun -F sql export`, `bun -F backend export`, `bun -F frontend generate`; versions are pinned together with `@hyoretsu/kubb` (check compatible majors per project). The Ky transport disables timeouts by default; use `options?.timeout ?? config.timeout ?? false`, because `undefined` resets Ky to its 10 s default.
Endpoints tagged `External` can be excluded from generation.

## Example

```ts
// kubb.config.ts
import path from "node:path";
import { createConfig } from "@hyoretsu/kubb/config";
import type { Config } from "@kubb/core";

export default createConfig({
	config: {
		api: {
			jsonPath: path.resolve(__dirname, "../backend/out/openapi.json"),
			name: "api",
		},
	},
	exclude: [{ pattern: "External", type: "tag" }],
}) as Config;

// package.json scripts (frontend): { "generate": "kubb generate" }
// package.json scripts (backend):  { "export": "bun run src/export-openapi.ts" } // writes out/openapi.json
```
