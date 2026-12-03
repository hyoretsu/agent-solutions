---
name: ibge-localidades
kind: api
summary: IBGE open API for Brazilian states, municipalities, districts and their codes.
use_when: Get the official IBGE code of a municipality, list cities of a UF, or districts of a city.
tags: [ibge, municipios, cidades, estados, uf, distritos, brazil, brasil, localidades]
status: verified
checked: 2026-12-01
source: https://servicodados.ibge.gov.br/api/docs/localidades
---
- `GET https://servicodados.ibge.gov.br/api/v1/localidades/municipios/{ibgeCode}` (e.g. 1200401 = Rio Branco/AC); `/estados/{UF}/municipios` lists a UF's cities; `/municipios/{code}/distritos` lists districts.
- Districts are administrative divisions, **not bairros**: Rio Branco returned a single district named "Rio Branco". Do not use it as a neighborhood list.
- No key; JSON; stable codes. Good for validating or normalising city/UF names.

## Example

```ts
const BASE = "https://servicodados.ibge.gov.br/api/v1/localidades";

export const getMunicipality = (code: number) =>
  fetch(`${BASE}/municipios/${code}`).then(r => r.json());

export const listCities = (uf: string) =>
  fetch(`${BASE}/estados/${uf}/municipios`).then(r => r.json());

export const listDistricts = (code: number) =>
  fetch(`${BASE}/municipios/${code}/distritos`).then(r => r.json());

// getMunicipality(1200401) -> { id: 1200401, nome: "Rio Branco", ... }
```

