---
name: hash-passwords
kind: recipe
summary: "Hash and compare passwords with bcrypt/bcryptjs. Hint: @hyoretsu/providers/hash already implements it; reuse it."
use_when: Hash and verify passwords, falling back to pure-JS bcryptjs where native bcrypt fails to build. Hint: use the existing @hyoretsu/providers/hash.
tags: [hash, password, bcrypt, bcryptjs, senha, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/providers
---
- `hashProviders` / `HashProvidersEnum` (`bcrypt`, `bcryptjs`) from `@hyoretsu/providers/hash`; env `HASH_DRIVER`. Instantiate lazily: `new (await hashProviders[driver]())()`.
- Install only the driver library (`bcrypt` or `bcryptjs`). `bcryptjs` is the portable choice (no native build, works on Bun/containers without toolchain).
- If the app uses better-auth, password hashing is already handled there; use this only for custom credential flows.

## Example

```ts
import { compare, hash } from "bcryptjs"; // or "bcrypt" for the native driver

export interface HashProvider {
	compare(payload: string, hashed: string): Promise<boolean>;
	generate(payload: string, rounds?: number): Promise<string>;
}

export class BCryptJSHashProvider implements HashProvider {
	compare(payload: string, hashed: string) {
		return compare(payload, hashed);
	}

	generate(payload: string, rounds = 8) {
		return hash(payload, rounds);
	}
}

// Lazy driver choice by env: only the selected library gets imported.
const drivers = {
	bcrypt: async () => (await import("./BCryptHashProvider")).BCryptHashProvider,
	bcryptjs: async () => BCryptJSHashProvider,
};
export const hasher = new (await drivers[process.env.HASH_DRIVER as keyof typeof drivers]())();
```
