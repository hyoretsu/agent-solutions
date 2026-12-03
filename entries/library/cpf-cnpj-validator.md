---
name: cpf-cnpj-validator
kind: library
summary: Dependency-free CPF/CNPJ check-digit validation with a class-validator decorator.
use_when: Validate Brazilian CPF or CNPJ in DTOs or classify a document by length.
tags: [cpf, cnpj, validacao, documento, class-validator, decorator]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Rejects repeated-digit values; `@IsDocument()` wraps it; helpers `cleanDocument`, `documentType`, `splitDocument` (11 digits = CPF, 14 = CNPJ).

## Example

```ts
import { registerDecorator, type ValidationOptions } from "class-validator";

function isValidCpf(raw: string): boolean {
	const cpf = raw.replace(/\D/g, "");
	if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
	const calc = (base: string, start: number) => {
		let sum = 0;
		for (let i = 0; i < base.length; i++) sum += Number(base[i]) * (start - i);
		const mod = (sum * 10) % 11;
		return mod === 10 ? 0 : mod;
	};
	return calc(cpf.slice(0, 9), 10) === Number(cpf[9]) && calc(cpf.slice(0, 10), 11) === Number(cpf[10]);
}

function isValidCnpj(raw: string): boolean {
	const cnpj = raw.replace(/\D/g, "");
	if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;
	const digit = (weights: number[]) => {
		const sum = weights.reduce((s, w, i) => s + Number(cnpj[i]) * w, 0);
		const rem = sum % 11;
		return rem < 2 ? 0 : 11 - rem;
	};
	return (
		digit([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(cnpj[12]) &&
		digit([6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === Number(cnpj[13])
	);
}

export function isValidDocument(raw: string): boolean {
	const digits = raw.replace(/\D/g, "");
	return digits.length === 11 ? isValidCpf(digits) : digits.length === 14 ? isValidCnpj(digits) : false;
}

export function IsDocument(options?: ValidationOptions) {
	return (object: object, propertyName: string) =>
		registerDecorator({
			name: "isDocument",
			target: object.constructor,
			propertyName,
			options,
			validator: {
				validate: (value: unknown) => typeof value === "string" && isValidDocument(value),
				defaultMessage: () => "Invalid CPF or CNPJ",
			},
		});
}
```
