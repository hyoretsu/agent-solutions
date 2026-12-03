---
name: postgres-circuit-breaker
kind: provider
summary: Circuit breaker stored in Postgres (per provider and operation) with fence tokens, leases and half-open probes.
use_when: Stop hammering a failing external provider across replicas when Redis is not available.
tags: [circuit-breaker, resiliencia, postgres, prisma, nest, lease, half-open, fallback]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Window 60 s, minimum 10 samples, 50% failure threshold, cooldown 30 s plus up to 20% jitter, probe lease 60 s. `begin()` returns a permit; outcomes are `SUCCESS`, `FAILURE` or `IGNORE`. Fail-closed if circuit state is unavailable; no retries of its own. Redis alternative: [[distributed-circuit-breaker]].

## Example

```ts
import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";

type Outcome = "SUCCESS" | "FAILURE" | "IGNORE";
interface Permit { provider: string; operation: string; token: string; fence: bigint; probe: boolean }

const COOLDOWN_MS = 30_000;
const PROBE_LEASE_MS = 60_000;
const cooldown = () => COOLDOWN_MS + Math.floor(Math.random() * COOLDOWN_MS * 0.2);

// Table "CircuitState"(provider, operation, status CLOSED|OPEN|HALF_OPEN, fence bigint,
// leaseToken, leaseExpiresAt, cooldownUntil, updatedAt), PK (provider, operation).
export async function begin(db: PrismaClient, provider: string, operation: string): Promise<Permit> {
	return db.$transaction(async (tx) => {
		await tx.$executeRaw`INSERT INTO "CircuitState" (provider, operation, "updatedAt")
			VALUES (${provider}, ${operation}, clock_timestamp()) ON CONFLICT DO NOTHING`;
		const [s] = await tx.$queryRaw<{ status: string; fence: bigint; cooldownUntil: Date | null }[]>`
			SELECT status, fence, "cooldownUntil" FROM "CircuitState"
			WHERE provider = ${provider} AND operation = ${operation} FOR UPDATE`;
		const now = new Date();
		if (s.status === "OPEN" && s.cooldownUntil && s.cooldownUntil > now) throw new Error("circuit open");
		if (s.status === "HALF_OPEN") throw new Error("probe in flight");
		const token = randomUUID();
		const probe = s.status === "OPEN"; // cooldown elapsed: one caller becomes the half-open probe
		if (probe)
			await tx.$executeRaw`UPDATE "CircuitState" SET status = 'HALF_OPEN', "leaseToken" = ${token},
				"leaseExpiresAt" = now() + ${PROBE_LEASE_MS} * interval '1 millisecond', fence = fence + 1
				WHERE provider = ${provider} AND operation = ${operation}`;
		return { provider, operation, token, fence: s.fence, probe };
	});
}
// finish(permit, outcome): record the sample, but only if permit.fence still matches (stale results are dropped);
// on probe SUCCESS -> CLOSED, on probe FAILURE -> OPEN with cooldown(); in CLOSED, open when the last 60 s hold
// >= 10 samples and >= 50% failures. IGNORE records nothing.
```
