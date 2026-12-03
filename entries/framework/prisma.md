---
name: prisma
kind: framework
summary: Prisma ORM (Postgres): 7 with adapter-pg in Nest apps, 8 release candidates with native contracts in the monorepo template.
use_when: Typed Postgres layer and migrations (and TypeBox DTOs for Elysia).
tags: [prisma, postgres, orm, migrations, typebox, unit-of-work, adapter-pg, contract]
status: seen-in-use
checked: 2026-12-01
source: https://www.prisma.io/docs
---
- Prisma 8 RC (`@prisma/orm-postgres` 8.0.0-rc.22, CLI rc.29) with a `contract.prisma`, graph-native migrations in a `migrations/app` folder, TypeBox output for Elysia DTOs, a `withTransaction`/`afterCommit` UnitOfWork and a `prisma8Adapter` for Better Auth. RC pins need root `overrides` for `@prisma/orm-toolchain` and `@prisma/orm-framework` at 8.0.0-rc.22. Legacy adoption (`db sign`/`verify`) is only for disposable localhost databases.
- Nest projects: Prisma 7 with `@prisma/adapter-pg` and generated client plus Kysely types; `bun run export` generates, and `prisma migrate` needs the DB host checked first (a "dev" database may be remote). One project uses `@prisma-next/*` 0.13.
- Export order for the SDK: `sql export` then `backend export` then `frontend generate`.

## Example

```ts
// Prisma 7 client over node-postgres through the driver adapter.
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
export const prisma = new PrismaClient({ adapter });

// Unit-of-work style helper: run callbacks after the transaction commits.
export async function withTransaction<T>(
	fn: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], afterCommit: (cb: () => Promise<void>) => void) => Promise<T>,
): Promise<T> {
	const hooks: Array<() => Promise<void>> = [];
	const result = await prisma.$transaction(tx => fn(tx, cb => void hooks.push(cb)));
	for (const hook of hooks) await hook().catch(() => undefined); // best-effort only
	return result;
}
```
