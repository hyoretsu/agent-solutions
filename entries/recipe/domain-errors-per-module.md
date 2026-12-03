---
name: domain-errors-per-module
kind: recipe
summary: Per-module error enums merged into one code-to-HTTP-status map used by a global handler.
use_when: A consistent error and module layout for a Bun/Elysia backend.
tags: [erros, domain-error, elysia, use-case, typebox, modulo, status-code]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Each module exports `XErrors` (via `createEnumFromArray` from [[hyoretsu-utils]]) and `XErrorsStatusCodes: Record<keyof typeof XErrors, StatusCodes>` in `modules/<x>/errors.ts`; a shared `DomainError` module spreads all of them into `DomainErrors`/`DomainErrorsStatusCodes`. Layout `modules/<x>/{dtos,useCases,infra/elysia}`, use cases as classes tested with mock repositories, TypeBox DTOs doubling as OpenAPI. See [[elysia]].

## Example

```ts
import { StatusCodes } from "http-status-codes";

// modules/cep/errors.ts
export const CepErrors = { CEP_NOT_FOUND: "CEP_NOT_FOUND", INVALID_CEP: "INVALID_CEP" } as const; // createEnumFromArray([...])
export const CepErrorsStatusCodes: Record<keyof typeof CepErrors, StatusCodes> = {
	CEP_NOT_FOUND: StatusCodes.NOT_FOUND,
	INVALID_CEP: StatusCodes.BAD_REQUEST,
};

// shared/errors/DomainError.ts (spread every module here)
export const DomainErrors = { ...CepErrors /*, ...OrderErrors, ... */ } as const;
export const DomainErrorsStatusCodes: Record<keyof typeof DomainErrors, StatusCodes> = {
	...CepErrorsStatusCodes /*, ...OrderErrorsStatusCodes, ... */,
};

export class DomainError extends Error {
	readonly status: StatusCodes;
	constructor(readonly code: keyof typeof DomainErrors) {
		super(code);
		this.status = DomainErrorsStatusCodes[code];
	}
}

// Global handler (Elysia): .onError(({ error, set }) => {
//   if (error instanceof DomainError) { set.status = error.status; return { error: error.code }; }
// })
```
