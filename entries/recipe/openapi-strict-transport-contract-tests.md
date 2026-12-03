---
name: openapi-strict-transport-contract-tests
kind: recipe
summary: Keep a generated SDK typed: serialized response schemas, stripped undeclared fields, strict JSON body, stable operation ids and a contract test.
use_when: Generate an SDK from OpenAPI and prevent `any` responses.
tags: [openapi, contract-test, typebox, kubb, sdk, operation-id, contrato]
status: seen-in-use
checked: 2026-12-01
source: https://elysiajs.com/patterns/openapi
---
- Response schemas are rewritten to their JSON form (Date to date-time string, numeric strings to numbers); a helper strips undeclared response fields; a strict body check re-validates the raw body with `Value.Check` because Elysia silently drops unknown keys; deterministic operation ids (`getAccountsById`) keep the SDK stable.
- A test exports the spec with a dummy DB URL (works in a fresh checkout); a second test fails if an SDK operation the frontend consumes lacks a concrete response schema. See [[elysia]], [[kubb]].

## Example

```ts
import { expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { t } from "elysia";

// Strict body: Elysia drops unknown keys, so re-check the raw JSON.
export function assertStrictBody<S extends ReturnType<typeof t.Object>>(schema: S, raw: unknown) {
	if (!Value.Check(schema, raw)) throw new Response("Invalid body", { status: 422 });
	const extra = Object.keys(raw as object).filter(k => !(k in schema.properties));
	if (extra.length) throw new Response(`Unknown keys: ${extra.join(",")}`, { status: 422 });
}

// Contract test: every consumed operation has a concrete 200 schema.
test("consumed operations declare a response schema", async () => {
	const spec = await (await import("./app")).app.handle(new Request("http://localhost/openapi/json")).then(r => r.json());
	const consumed = ["getAccountsById", "listAccounts"];
	const ops = Object.values(spec.paths).flatMap((p: any) => Object.values(p)) as any[];
	for (const id of consumed) {
		const op = ops.find(o => o.operationId === id);
		expect(op, id).toBeDefined();
		const schema = op.responses?.["200"]?.content?.["application/json"]?.schema;
		expect(schema && Object.keys(schema).length > 0, `${id} response is any`).toBe(true);
	}
});
```
