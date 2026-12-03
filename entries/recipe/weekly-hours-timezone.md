---
name: weekly-hours-timezone
kind: recipe
summary: Is a weekly schedule open now in an IANA timezone, using Intl only, including windows crossing midnight.
use_when: Opening-hours or availability-window checks per timezone.
tags: [horario, fuso-horario, intl, janela, meia-noite, timezone, disponibilidade]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `Intl.DateTimeFormat.formatToParts` for the local weekday/time (no date library); the previous day's row carries the after-midnight tail; a closing time <= opening time means the window crosses midnight; per-item daily windows (`HH:mm`, nullable) can default to the day's open/close. Client sends an `X-Time-Zone` header; without it the check falls back to server local time. TypeBox time pattern `^([01][0-9]|2[0-3]):[0-5][0-9]$`. A manual override (nullable boolean) always wins over the schedule.

## Example

```ts
interface HoursRow {
	closed: boolean;
	closesAt: string | null;
	opensAt: string | null;
	weekday: number; // 0 = Sunday
}

const toMinutes = (time: string) => {
	const [hours, minutes] = time.split(":").map(Number);
	return hours * 60 + minutes;
};

const weekdayByName: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function getLocalTime(now: Date, timeZone?: string) {
	try {
		if (!timeZone) throw new Error("no zone");
		const parts = new Intl.DateTimeFormat("en-US", { hour: "2-digit", hourCycle: "h23", minute: "2-digit", timeZone, weekday: "short" }).formatToParts(now);
		const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
		return { current: Number(values.hour) * 60 + Number(values.minute), weekday: weekdayByName[values.weekday] };
	} catch {
		return { current: now.getHours() * 60 + now.getMinutes(), weekday: now.getDay() };
	}
}

export function isOpen(hours: HoursRow[], manual: boolean | null, now = new Date(), timeZone?: string): boolean {
	if (manual !== null) return manual;
	const { current, weekday } = getLocalTime(now, timeZone);

	const today = hours.find(row => row.weekday === weekday);
	if (today && !today.closed && today.opensAt && today.closesAt) {
		const open = toMinutes(today.opensAt);
		const close = toMinutes(today.closesAt);
		if (close === open || (close > open ? current >= open && current < close : current >= open)) return true;
	}

	// Tail of yesterday's window that crossed midnight.
	const yesterday = hours.find(row => row.weekday === (weekday + 6) % 7);
	if (!yesterday || yesterday.closed || !yesterday.opensAt || !yesterday.closesAt) return false;
	return toMinutes(yesterday.closesAt) < toMinutes(yesterday.opensAt) && current < toMinutes(yesterday.closesAt);
}
```
