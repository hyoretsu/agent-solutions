---
name: date-holidays
kind: library
summary: date-holidays: per-country holidays and business days for finance/yield date maths.
use_when: Next business day or holidays by country (e.g. BR) for settlement and yield dates.
tags: [feriados, dia-util, calendario, rendimento, holidays, business-day, cdi]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/commenthol/date-holidays
---
- Pinned `date-holidays@3.37.0`; record the source version with stored data. Init with `types: ["public", "bank"]` and keep the civil date (`holiday.date.slice(0, 10)`), which is already in the country's timezone: never convert it to UTC. Merge several holidays on one day into one name and bound the year (1900-2200).
- Check `new Holidays().getCountries()` before `init`: unsupported country means "unavailable", not "no holidays". A keyless alternative for BR national holidays: [[brasilapi-cep]] host `/api/feriados/v1/{year}`.

## Example

```ts
import Holidays from "date-holidays";

export function nationalHolidays(countryCode: string, year: number) {
	if (!Number.isInteger(year) || year < 1900 || year > 2200) throw new RangeError("Invalid year");
	const source = new Holidays();
	if (!(countryCode in source.getCountries())) return { status: "UNAVAILABLE" as const, holidays: [] };
	source.init(countryCode, { types: ["public", "bank"] });
	const days = new Map<string, string[]>();
	for (const holiday of source.getHolidays(year)) {
		if (holiday.type !== "public" && holiday.type !== "bank") continue;
		const date = holiday.date.slice(0, 10); // civil date in the country's timezone
		if (!date.startsWith(`${year}-`)) continue;
		const names = days.get(date) ?? [];
		if (!names.includes(holiday.name)) names.push(holiday.name);
		days.set(date, names);
	}
	return {
		status: "COMPLETE" as const,
		holidays: [...days].map(([date, names]) => ({ date, name: names.join(" / ").slice(0, 100) })),
	};
}

export function nextBusinessDay(from: string, holidays: Set<string>) {
	const date = new Date(`${from}T12:00:00Z`);
	do date.setUTCDate(date.getUTCDate() + 1);
	while ([0, 6].includes(date.getUTCDay()) || holidays.has(date.toISOString().slice(0, 10)));
	return date.toISOString().slice(0, 10);
}
```
