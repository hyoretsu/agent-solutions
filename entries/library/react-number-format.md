---
name: react-number-format
kind: library
summary: react-number-format, masked/formatted inputs (currency, percentage, phone, CEP patterns).
use_when: Inputs with a mask such as R$ 1.000,00, 12,5 %, (11) 90000-0000 or 00000-000.
tags: [mask, input, currency, money, moeda, percentage, phone, cep, formatting, react]
status: seen-in-use
checked: 2026-12-01
source: https://s-yadav.github.io/react-number-format/
---
`NumericFormat` for money (`prefix="R$ "`, `thousandSeparator="."`, `decimalSeparator=","`) and `PatternFormat` for fixed patterns (`format="#####-###"`). Wrap them once in the app's design system (a masked input and a numeric input) and reuse those wrappers. Keep the native input directly controlled so browser undo works. A bank-style variant (digits always typed from the right, like a POS terminal) can be built by storing only the digit string and formatting it on render.

## Example

```ts
import { NumericFormat, PatternFormat } from "react-number-format";

export function MoneyField({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
	return (
		<NumericFormat
			allowNegative={false}
			decimalScale={2}
			decimalSeparator=","
			fixedDecimalScale
			inputMode="decimal"
			onValueChange={values => onChange(values.floatValue ?? null)}
			placeholder="R$ 10.000,00"
			prefix="R$ "
			thousandSeparator="."
			value={value ?? ""}
		/>
	);
}

export function CepField({ value, onChange }: { value: string; onChange: (digits: string) => void }) {
	return (
		<PatternFormat
			autoComplete="postal-code"
			format="#####-###"
			inputMode="numeric"
			mask="_"
			name="zipCode"
			onValueChange={values => onChange(values.value)}
			placeholder="12345-678"
			value={value}
		/>
	);
}
```
