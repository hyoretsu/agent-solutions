---
name: business-date-session-setting
kind: recipe
summary: Freeze 'business today' in SQL and JS without faking now() timestamps.
use_when: Deterministic date-dependent tests and benchmarks.
tags: [tempo, clock, testes, data-de-referencia, current_setting, time-travel]
status: seen-in-use
checked: 2026-12-01
source: https://www.postgresql.org/docs/current/functions-admin.html
---
- SQL uses `COALESCE(NULLIF(current_setting('app.business_date', true),'')::date, CURRENT_DATE)`; the `true` makes a missing setting return NULL instead of erroring. Only dedicated test/benchmark connections set it (`SET app.business_date = '2026-01-15'` or `set_config(..., false)`), while `now()` stays real wall time for audit columns. A JS clock helper mirrors it for application code.

## Example

```ts
// SQL fragment shared by every query that means "today" for business purposes.
export const businessDateSql =
	"COALESCE(NULLIF(current_setting('app.business_date', true), '')::date, CURRENT_DATE)";

// Usage: SELECT * FROM invoices WHERE due_date < ${businessDateSql}

// Test/benchmark connection only: freeze the business date for this session.
export async function freezeBusinessDate(
	query: (sql: string, params?: unknown[]) => Promise<unknown>,
	isoDate: string,
) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) throw new RangeError("Invalid date");
	await query("SELECT set_config('app.business_date', $1, false)", [isoDate]);
}

// JS mirror: one function the app uses instead of `new Date()` for business logic.
let frozen: string | undefined;
export const installBusinessClock = (isoDate?: string) => void (frozen = isoDate);
export const businessToday = () => frozen ?? new Date().toISOString().slice(0, 10);
```
