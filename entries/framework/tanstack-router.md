---
name: tanstack-router
kind: framework
summary: TanStack Router (file-based, type-safe routing) for React; TanStack Start for full-stack.
use_when: Routing for a Vite React app with typed params/search and generated route tree.
tags: [router, routing, tanstack, react, file-based, routes, start]
status: seen-in-use
checked: 2026-12-01
source: https://tanstack.com/router
---
Used with `@tanstack/react-router` and the router plugin (routes in `src/routes`, `routeTree.gen.ts` regenerated on build); one project also has `@tanstack/react-start`. Use folder/index route files, not dot notation; a route with children must render `<Outlet />` (and its page content moves to an `index` file with a trailing-slash path). Data fetching via `@tanstack/react-query` with a [[kubb]]-generated SDK.

## Example

```ts
// vite.config.ts
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react()],
});

// src/routes/items/$itemId/index.tsx  (folder/index structure)
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/items/$itemId/")({
	component: ItemPage,
});

function ItemPage() {
	const { itemId } = Route.useParams();
	return <h1>Item {itemId}</h1>;
}
```
