---
name: react-simple-maps
kind: library
summary: react-simple-maps for Brazil/world choropleth maps.
use_when: Map visualisations (by country/state) in a dashboard.
tags: [mapa, maps, choropleth, react-simple-maps]
status: seen-in-use
checked: 2026-12-01
source: https://www.react-simple-maps.io
---
Used together with recharts in a tracking dashboard for Brazil/world maps; keep a small table of Brazilian state codes to match geography properties. See [[recharts]].

## Example

```tsx
import { ComposableMap, Geographies, Geography } from "react-simple-maps";
import { scaleLinear } from "d3-scale";

const GEO_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

export function Choropleth({ values }: { values: Record<string, number> }) {
	const max = Math.max(1, ...Object.values(values));
	const color = scaleLinear<string>().domain([0, max]).range(["#e5e7eb", "#2563eb"]);
	return (
		<ComposableMap projectionConfig={{ scale: 140 }}>
			<Geographies geography={GEO_URL}>
				{({ geographies }) =>
					geographies.map((geo) => (
						<Geography
							key={geo.rsmKey}
							geography={geo}
							fill={color(values[geo.properties.name] ?? 0)}
							stroke="#fff"
						/>
					))
				}
			</Geographies>
		</ComposableMap>
	);
}
```
