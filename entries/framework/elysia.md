---
name: elysia
kind: framework
summary: Elysia, Bun-first web framework with TypeBox validation and OpenAPI generation.
use_when: Build a typed HTTP backend on Bun with validated bodies/params and an OpenAPI spec for SDK generation.
tags: [elysia, bun, backend, http, typebox, openapi, api, rest]
status: seen-in-use
checked: 2026-12-01
source: https://elysiajs.com
---
- Conventions in these repos: DTOs are TypeBox `t.Object` schemas (never interfaces, never `t.Intersect`: spread `.properties`), response schema goes under `response:` (not `result:`, which Elysia ignores and makes generated SDK types `any`), controllers in `modules/<name>/infra/elysia`, use cases in `modules/<name>/useCases`, domain errors via `createEnumFromArray` + status-code map ([[domain-errors-per-module]]).
- OpenAPI export feeds SDK generation with [[kubb]].
- A global skill named `elysiajs` also exists for API details.
Also used: `@elysiajs/{openapi,static,cors,jwt,bearer}`, `elysia-ip`, `@sinclair/typebox`. One project adds hardening plugins (strict JSON body, operation ids, per-mutation transaction, serialized responses). Rate limiting: [[elysia-rate-limit-inmemory]]. Events: [[transactional-outbox-rabbitmq]].

## Example

```ts
import Elysia, { t } from "elysia";

const ListItemsQuery = t.Object({ search: t.Optional(t.String()), page: t.Optional(t.Numeric()) });
const ItemReturn = t.Object({ id: t.String(), name: t.String() });
const CreateItemBody = t.Object({ name: t.String({ minLength: 1 }) });
const CreateItemDTO = t.Object({ ...CreateItemBody.properties, ownerId: t.String() }); // spread, never t.Intersect
type CreateItemDTO = typeof CreateItemDTO.static;

class CreateItem {
	async execute(data: CreateItemDTO) {
		return { id: crypto.randomUUID(), name: data.name };
	}
}
const createItem = new CreateItem();

export const ItemController = new Elysia({ prefix: "/items" })
	.get("/", async ({ query }) => [{ id: "1", name: query.search ?? "demo" }], {
		query: ListItemsQuery,
		response: t.Array(ItemReturn), // the key is `response`, not `result`
	})
	.post("/", async ({ body }) => createItem.execute({ ...body, ownerId: "current-user" }), {
		body: CreateItemBody,
		response: ItemReturn,
	});
```
