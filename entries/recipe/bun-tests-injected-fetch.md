---
name: bun-tests-injected-fetch
kind: recipe
summary: DB-free Bun unit tests: inject fetch/send into constructors instead of mocking modules.
use_when: Fast unit tests of classes that call HTTP APIs.
tags: [bun-test, mock, fetch, injecao, testes, coverage]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Classes take an optional `fetchImpl` / `send: typeof fetch` in the constructor and tests pass fakes; run `bun test --coverage` with an enforced threshold. Tests for services that call `fetch` directly can instead replace `globalThis.fetch` and restore it in `afterEach`.
- Assert on `fetch.mock.calls[n][0]` (URL) and `[1]` (init) and build responses with `new Response(null, { status: 204 })` / `Response.json(...)`.

## Example

```ts
import { describe, expect, it, mock } from "bun:test";

class ApiClient {
	constructor(
		private readonly config: { baseUrl: string; apiKey?: string },
		private readonly fetchImpl: typeof fetch = fetch,
	) {}

	async restart(name: string) {
		const path = `/api/sessions/${name}/restart`;
		const response = await this.fetchImpl(`${this.config.baseUrl}${path}`, {
			headers: this.config.apiKey ? { "X-Api-Key": this.config.apiKey } : {},
			method: "POST",
		});
		if (!response.ok) throw new Error(`Request failed (${response.status}): POST ${path}`);
		return this.fetchImpl(`${this.config.baseUrl}/api/sessions/${name}`).then(r => r.json());
	}
}

describe("ApiClient", () => {
	it("reads the session after an empty 204 response", async () => {
		const session = { name: "unit", status: "STARTING" };
		const fetchMock = mock((_input: string | URL | Request, init?: RequestInit) =>
			Promise.resolve(init?.method === "POST" ? new Response(null, { status: 204 }) : Response.json(session)),
		);
		const client = new ApiClient({ baseUrl: "https://api.example" }, fetchMock as never);

		expect(await client.restart("unit")).toEqual(session);
		expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.example/api/sessions/unit/restart");
	});

	it("does not leak credentials in errors", async () => {
		const fetchMock = mock(async () => new Response(null, { status: 503 }));
		const client = new ApiClient({ apiKey: "private", baseUrl: "https://api.example" }, fetchMock as never);
		await expect(client.restart("unit")).rejects.toThrow("Request failed (503): POST /api/sessions/unit/restart");
	});
});
```
