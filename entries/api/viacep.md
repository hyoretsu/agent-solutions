---
name: viacep
kind: api
summary: Free Brazilian CEP lookup (CEP to address) and street search by UF/city/street.
use_when: Resolve a CEP into logradouro, bairro, city and UF, or find CEPs of a street in a city.
tags: [cep, zipcode, endereco, address, bairro, logradouro, brazil, brasil, correios]
status: verified
checked: 2026-12-01
source: https://viacep.com.br
---
- By CEP: `GET https://viacep.com.br/ws/{8 digits}/json/`. Unknown CEP returns `{ "erro": true }` (HTTP 200 on some, 400 on malformed), so check `erro`.
- Street search: `GET /ws/{UF}/{City}/{street}/json/` (street needs 3+ chars). Returns up to 50 rows with `cep`, `logradouro`, `bairro`, `localidade`, `uf`.
- **There is no search by neighborhood and no neighborhood list.** The `bairro` field only exists on rows. To go from a neighborhood name to a CEP use [[nominatim-osm]] and validate the CEP here.
- No key, no coordinates (use [[brasilapi-cep]] for latitude/longitude). Be gentle: no documented limit, but cache results.

## Example

```ts
type ViaCepRow = { bairro?: string; cep?: string; erro?: boolean; localidade?: string; logradouro?: string; uf?: string };

export async function lookupCep(rawCep: string) {
	const cep = rawCep.replace(/\D/g, "");
	if (cep.length !== 8) throw new Error("INVALID_CEP");

	const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
	const row = (await response.json().catch(() => null)) as ViaCepRow | null;
	if (!response.ok || !row || row.erro || !row.cep) throw new Error("CEP_NOT_FOUND");

	return {
		addressLine: row.logradouro ?? "",
		city: row.localidade ?? "",
		neighborhood: row.bairro ?? "",
		state: row.uf ?? "",
		zipCode: row.cep.replace(/\D/g, ""),
	};
}

export async function searchStreets(uf: string, city: string, street: string): Promise<ViaCepRow[]> {
	const path = [uf, city, street].map(encodeURIComponent).join("/");
	const response = await fetch(`https://viacep.com.br/ws/${path}/json/`);
	return response.ok ? ((await response.json()) as ViaCepRow[]) : [];
}
```
