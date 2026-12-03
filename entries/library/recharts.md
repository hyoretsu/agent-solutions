---
name: recharts
kind: library
summary: Recharts charts for React.
use_when: Bar/line/area charts in dashboards.
tags: [recharts, graficos, charts, dashboard]
status: seen-in-use
checked: 2026-12-01
source: https://recharts.org
---
Recharts 3.x used for dashboard bar/line/area charts in several React frontends.

## Example

```tsx
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function Overview({ data }: { data: { name: string; total: number }[] }) {
	return (
		<ResponsiveContainer width="100%" height={320}>
			<BarChart data={data}>
				<CartesianGrid strokeDasharray="3 3" vertical={false} />
				<XAxis dataKey="name" />
				<YAxis />
				<Tooltip />
				<Bar dataKey="total" fill="currentColor" radius={[4, 4, 0, 0]} />
			</BarChart>
		</ResponsiveContainer>
	);
}
```
