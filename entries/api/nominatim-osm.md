---
name: nominatim-osm
kind: api
summary: OpenStreetMap geocoder (search by text, reverse by coordinates) with address details and postcodes.
use_when: Geocode a place name or find the postcode of a neighborhood (bairro) when ViaCEP cannot search by it.
tags: [geocoding, geocode, openstreetmap, osm, nominatim, bairro, neighborhood, postcode, cep, coordinates, search]
status: verified
checked: 2026-12-01
source: https://nominatim.org/release-docs/latest/api/Search/
---
- `GET https://nominatim.openstreetmap.org/search?q={name, city, UF}&format=jsonv2&addressdetails=1&limit=3&countrycodes=br`.
  Filter rows to `category=place` and `type` in `suburb|neighbourhood|quarter`; the CEP is `address.postcode`.
- **Usage policy of the public server:** at most 1 request/second, send an identifying `User-Agent` (generic client name, never project/user details), cache results, no bulk jobs. Heavy use needs a self-hosted instance.
- **The postcode is not trustworthy alone.** It comes from one nearby object. Measured on 16 neighborhoods of Rio Branco/AC: found a place for 15, but the CEP's real neighborhood (checked with [[viacep]]) matched for only 10 (some with a prefix like "Conjunto Tucuma"). Always validate `ViaCEP(cep).bairro` against the name (equal, or one contains the other as whole words) and drop the rest.
- Overpass (OSM query API) can list streets per suburb but its public endpoint was at capacity when tested; see [[overpass-api]].

## Example

```ts
type NominatimRow = { address?: { postcode?: string }; category?: string; type?: string };

const PLACE_TYPES = new Set(["neighbourhood", "quarter", "suburb"]);

export async function postcodeOfNeighborhood(name: string, city: string, state: string): Promise<string | null> {
	const query = encodeURIComponent(`${name}, ${city}, ${state}`);
	const response = await fetch(
		`https://nominatim.openstreetmap.org/search?q=${query}&format=jsonv2&addressdetails=1&limit=3&countrycodes=br`,
		{ headers: { "User-Agent": "my-geocoder/1.0" }, signal: AbortSignal.timeout(5_000) },
	);
	if (!response.ok) return null;

	const rows = (await response.json()) as NominatimRow[];
	for (const row of Array.isArray(rows) ? rows : []) {
		const postcode = row.address?.postcode?.replace(/\D/g, "") ?? "";
		if (row.category === "place" && PLACE_TYPES.has(row.type ?? "") && postcode.length === 8) {
			return postcode; // still validate against ViaCEP's bairro before trusting it
		}
	}
	return null;
}
```
