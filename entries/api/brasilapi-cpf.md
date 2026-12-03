---
name: brasilapi-cpf
kind: api
summary: BrasilAPI CPF lookup (holder name).
use_when: Check the name behind a CPF at checkout.
tags: [cpf, brasilapi, validacao, nome]
status: seen-in-use
checked: 2026-12-01
source: https://brasilapi.com.br/docs
---
- `GET https://brasilapi.com.br/api/cpf/v1/{cpf}`, 8 s timeout, in-memory cache, returns null on any error. Not re-verified whether the endpoint still responds. Same host as [[brasilapi-cep]].

## Example

```ts
const cache = new Map<string, string>();

export async function lookupCpfName(cpf: string): Promise<string | null> {
	const digits = cpf.replace(/\D/g, "");
	if (digits.length !== 11) return null;
	const hit = cache.get(digits);
	if (hit) return hit;
	try {
		const res = await fetch(`https://brasilapi.com.br/api/cpf/v1/${digits}`, {
			headers: { Accept: "application/json" },
			signal: AbortSignal.timeout(8000),
		});
		if (!res.ok) return null;
		const data = (await res.json()) as { nome?: string; name?: string };
		const name = data.nome ?? data.name;
		if (name) cache.set(digits, name);
		return name ?? null;
	} catch {
		return null;
	}
}
```
