---
name: repository-uow-mock-kernel
kind: recipe
summary: Repository and UnitOfWork interfaces with Prisma and in-memory implementations for fast use-case tests.
use_when: Unit-test use cases without a database.
tags: [repository, unit-of-work, mock, testes, prisma, in-memory]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- A `UnitOfWork<Ctx>` interface (`repos`, `run(fn)`) plus a `createMockKernel` helper that builds in-memory repositories over a shared store. The Prisma implementation opens `$transaction` and rebuilds the repo set on the transaction client; the mock just calls the callback. Its README calls it scaffolding not yet wired into use cases.

## Example

```ts
interface BetRow { id: string; stake: number }
interface BetRepository {
	create(row: BetRow): Promise<BetRow>;
	list(): Promise<BetRow[]>;
}
interface RepoContext { bets: BetRepository }

interface UnitOfWork<Ctx> {
	readonly repos: Ctx; // auto-commit, outside any transaction
	run<T>(fn: (ctx: Ctx) => Promise<T>): Promise<T>; // all repos share one transaction
}

// Prisma implementation: rebuild repos over the transaction client.
// class PrismaUnitOfWork implements UnitOfWork<RepoContext> {
//   run = fn => prisma.$transaction(tx => fn(buildRepos(tx)));
// }

// In-memory kernel for unit tests: no database, parallel-safe.
function createMockKernel() {
	const store = { bets: [] as BetRow[] };
	const repos: RepoContext = {
		bets: {
			create: async row => (store.bets.push(row), row),
			list: async () => [...store.bets],
		},
	};
	const uow: UnitOfWork<RepoContext> = { repos, run: fn => fn(repos) };
	return { store, repos, uow };
}

// Use case depends only on the interface.
async function placeBet(uow: UnitOfWork<RepoContext>, stake: number) {
	return uow.run(async ({ bets }) => bets.create({ id: crypto.randomUUID(), stake }));
}

const kernel = createMockKernel();
await placeBet(kernel.uow, 10);
console.assert(kernel.store.bets.length === 1);
```
