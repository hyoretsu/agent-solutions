---
name: overpass-api
kind: api
summary: Read-only query API over OpenStreetMap data (places, streets, boundaries).
use_when: List OSM objects in an area, e.g. streets inside a suburb or all neighborhoods of a city, when Nominatim search is not enough.
tags: [openstreetmap, osm, overpass, streets, ruas, neighborhoods, bairros, boundaries]
status: verified
checked: 2026-12-01
source: https://wiki.openstreetmap.org/wiki/Overpass_API
---
- `POST https://overpass-api.de/api/interpreter` with `data=[out:json];...` (Overpass QL). Re-tested 2026-12-03: one area query returned valid JSON (0 elements for `place~suburb|neighbourhood` nodes inside one city's admin area, so those places are not tagged that way there), later identical queries got `502 Gateway Timeout` ("at capacity") even after backoff; `overpass.kumi.systems` answered with a database error. Treat the public servers as unreliable and for human use.
- Still not exercised successfully for streets-per-suburb; prefer [[nominatim-osm]] for single lookups, or self-host Overpass for batch work.

## Example

```ts
export async function overpass(query: string) {
  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "User-Agent": "MyApp/1.0" },
    body: new URLSearchParams({ data: query }),
  });
  if (!res.ok) throw new Error(`overpass ${res.status}`); // 429/502/504 are common
  return res.json();
}

// Neighborhoods inside an administrative area
const q = `[out:json][timeout:60];
area["name"="Rio Branco"]["boundary"="administrative"]->.a;
node(area.a)["place"~"suburb|neighbourhood"];
out body;`;
// const { elements } = await overpass(q);
```
