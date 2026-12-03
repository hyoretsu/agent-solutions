---
name: react-day-picker
kind: library
summary: react-day-picker v10 with a shadcn-style Calendar and DateRangePicker.
use_when: Date or date-range picker (e.g. trip dates).
tags: [date-picker, calendar, date-range, react-day-picker, datas, shadcn]
status: seen-in-use
checked: 2026-12-01
source: https://daypicker.dev
---
- Stack: `react-day-picker@^10`, `date-fns@^4`, a shadcn-style `Calendar` wrapper (with a custom day button) inside a Radix `Popover`. Prefer these over native date inputs.

## Example

```tsx
import { useState } from "react";
import { DayPicker, type DateRange } from "react-day-picker";
import "react-day-picker/style.css";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover"; // shadcn/Radix popover

export function DateRangePicker({
  value,
  onChange,
  label,
}: {
  value?: DateRange;
  onChange: (v: DateRange | undefined) => void;
  label: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button aria-label={label} className="cursor-pointer truncate" type="button">
          {value?.from
            ? `${value.from.toLocaleDateString()} - ${value.to?.toLocaleDateString() ?? ""}`
            : "Select dates"}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <DayPicker mode="range" selected={value} onSelect={onChange} />
      </PopoverContent>
    </Popover>
  );
}

export function Demo() {
  const [range, setRange] = useState<DateRange>();
  return <DateRangePicker label="Trip dates" value={range} onChange={setRange} />;
}
```
