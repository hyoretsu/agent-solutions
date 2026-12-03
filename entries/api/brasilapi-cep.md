---
name: brasilapi-cep
kind: api
summary: Brasil API CEP v2 endpoint, returns the address plus geolocation when known.
use_when: Get latitude/longitude for a Brazilian CEP, or a second source when ViaCEP is down.
tags: [cep, coordinates, latitude, longitude, geolocation, brazil, brasil, endereco]
status: verified
checked: 2026-12-01
source: https://brasilapi.com.br/docs
---
- `GET https://brasilapi.com.br/api/cep/v2/{8 digits}` returns `street`, `neighborhood`, `city`, `state` and `location.coordinates` (may be empty).
- Coordinates are optional: treat a missing/failed lookup as "no coordinates", never as an invalid CEP.
- Other Brasil API routes exist (CNPJ, banks, holidays) but **no neighborhood listing**: `/api/bairros/v1/{ibge}` returned 404.
- Pairs with [[viacep]]: ViaCEP for the address text, this for coordinates.
Holidays: the same host serves `GET https://brasilapi.com.br/api/feriados/v1/{year}` (national holidays); useful for business-day logic. Seen in two admin projects; not verified by hand.

## Example

```ts
type BrasilApiCep = { location?: { coordinates?: { latitude?: string; longitude?: string } } };

export async function lookupCoordinates(rawCep: string): Promise<{ latitude: number; longitude: number } | null> {
	const cep = rawCep.replace(/\D/g, "");
	if (cep.length !== 8) return null;

	try {
		const response = await fetch(`https://brasilapi.com.br/api/cep/v2/${cep}`);
		if (!response.ok) return null;

		const { location } = (await response.json()) as BrasilApiCep;
		const latitude = Number(location?.coordinates?.latitude);
		const longitude = Number(location?.coordinates?.longitude);
		// Missing coordinates are normal; never turn them into an "invalid CEP" error.
		return Number.isFinite(latitude) && Number.isFinite(longitude) && location?.coordinates?.latitude !== undefined
			? { latitude, longitude }
			: null;
	} catch {
		return null;
	}
}
```
