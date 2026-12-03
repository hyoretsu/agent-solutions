---
name: bcb-sgs-reference-rates
kind: api
summary: Brazilian central bank SGS time series (CDI, SELIC, IPCA, TR), keyless.
use_when: Daily or monthly reference rates for finance maths.
tags: [banco-central, bcb, sgs, cdi, selic, ipca, tr, taxas, indicadores]
status: seen-in-use
checked: 2026-12-01
source: https://dadosabertos.bcb.gov.br
---
- `GET https://api.bcb.gov.br/dados/serie/bcdata.sgs.{code}/dados?formato=json&dataInicial=dd/MM/yyyy&dataFinal=dd/MM/yyyy`; codes CDI 12, SELIC 11, IPCA 433, TR 226; response `[{ data: "dd/MM/yyyy", valor: "string" }]`; parse the date at noon to avoid timezone drift.
- Validate the payload: reject impossible dates, non-finite values, values <= -100, and negatives for everything except IPCA. 30 s timeout; surface `Retry-After` on non-2xx.
- Backfill/repair scripts around it: see [[idempotent-repair-scripts]].

## Example

```ts
type RateType = "CDI" | "SELIC" | "IPCA" | "TR";
const codes: Record<RateType, number> = { CDI: 12, SELIC: 11, IPCA: 433, TR: 226 };
const ddmmyyyy = (d: Date) =>
	`${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

export async function fetchRates(type: RateType, start: Date, end: Date) {
	const url = new URL(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${codes[type]}/dados`);
	url.searchParams.set("formato", "json");
	url.searchParams.set("dataInicial", ddmmyyyy(start));
	url.searchParams.set("dataFinal", ddmmyyyy(end));
	const response = await fetch(url, {
		headers: { Accept: "application/json" },
		signal: AbortSignal.timeout(30_000),
	});
	if (!response.ok) throw new Error(`BCB HTTP ${response.status} retry-after=${response.headers.get("retry-after")}`);
	const rows: unknown = await response.json();
	if (!Array.isArray(rows)) throw new Error("Invalid BCB response");
	return rows.map(({ data, valor }: { data: string; valor: string }) => {
		const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data);
		if (!match) throw new Error(`Invalid date ${data}`);
		const [, day, month, year] = match;
		const value = Number(valor);
		if (!Number.isFinite(value) || value <= -100 || (type !== "IPCA" && value < 0))
			throw new Error(`Invalid value ${valor}`);
		// Noon avoids timezone drift when the date is later formatted.
		return { date: new Date(`${year}-${month}-${day}T12:00:00`), value };
	});
}
```
