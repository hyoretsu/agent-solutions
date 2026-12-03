---
name: tanstack-start
kind: framework
summary: TanStack Start full-stack React with Vite.
use_when: Single-container full-stack app (SSR + server routes).
tags: [tanstack-start, ssr, vite, sqlite, fullstack]
status: seen-in-use
checked: 2026-12-01
source: https://tanstack.com/start
---
- Start 1.132 + Vite 7 with SQLite storage, a scheduler and backup in one container; another app uses `@tanstack/react-start` ^1.168. Routing details: [[tanstack-router]].

## Example

```ts
// vite.config.ts
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 3000 },
  plugins: [tanstackStart(), viteReact()],
});

// src/routes/index.tsx
import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";

const getCount = createServerFn({ method: "GET" }).handler(async () => {
  return { count: 42 }; // runs on the server only
});

export const Route = createFileRoute("/")({
  loader: () => getCount(),
  component: () => <p>Count: {Route.useLoaderData().count}</p>,
});
```
