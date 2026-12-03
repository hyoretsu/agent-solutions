---
name: request-scoped-transaction-after-commit
kind: recipe
summary: Wrap each mutating HTTP request in one DB transaction (AsyncLocalStorage) and queue side effects for after commit.
use_when: Atomic handlers that can still return normal error responses, with side effects that never fire on rollback.
tags: [transacao, rollback, after-commit, asynclocalstorage, elysia, unit-of-work, efeitos-colaterais]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Any response with status >= 400 rolls back through a sentinel error carrying the response. Cache invalidation, outbox rows and publishes are queued with `afterMutationCommit()` and run only after commit. Calling it outside a request throws. Pairs with [[transactional-outbox-rabbitmq]].

## Example

```ts
import { AsyncLocalStorage } from "node:async_hooks";

const commitEffects = new AsyncLocalStorage<Array<() => Promise<unknown>>>();

export function afterMutationCommit(effect: () => Promise<unknown>) {
	const effects = commitEffects.getStore();
	if (!effects) throw new Error("Mutation outside a request transaction");
	effects.push(effect);
}

// Sentinel: lets a handled error response roll back yet still reach the client.
class RollbackResponse extends Error {
	constructor(readonly response: Response) {
		super("HTTP mutation failed");
	}
}

export async function runMutationRequest(
	handle: () => Promise<Response>,
	// e.g. (op) => db.transaction(op)
	transaction: (operation: () => Promise<Response>) => Promise<Response>,
) {
	const effects: Array<() => Promise<unknown>> = [];
	let response: Response;
	try {
		response = await commitEffects.run(effects, () =>
			transaction(async () => {
				const result = await handle();
				if (result.status >= 400) throw new RollbackResponse(result);
				return result;
			}),
		);
	} catch (error) {
		if (error instanceof RollbackResponse) return error.response; // rolled back, effects dropped
		throw error;
	}
	await Promise.all(effects.map(effect => effect())); // only after commit
	return response;
}
```
