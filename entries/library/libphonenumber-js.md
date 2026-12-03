---
name: libphonenumber-js
kind: library
summary: libphonenumber-js phone validation and international formatting.
use_when: Validate and format phone numbers.
tags: [telefone, phone, libphonenumber, formatacao, validacao]
status: seen-in-use
checked: 2026-12-01
source: https://www.npmjs.com/package/libphonenumber-js
---
- Pattern: strip non-digits, prefix `+`, `isValidPhoneNumber` then `parsePhoneNumber(...).formatInternational()`, else fall back to the raw `+digits`. Own helper [[hyoretsu-utils]] has `formatPhoneNumber` (BR/US) for simple cases.

## Example

```ts
import { isValidPhoneNumber, parsePhoneNumber } from "libphonenumber-js";

export function formatPhone(input?: string): string {
	if (!input) return "+";
	const e164 = `+${input.replace(/\D/g, "")}`;
	if (!isValidPhoneNumber(e164)) return e164;
	return parsePhoneNumber(e164)?.formatInternational() ?? e164;
}

// formatPhone("5568999990000") -> "+55 68 99999 0000"
```
