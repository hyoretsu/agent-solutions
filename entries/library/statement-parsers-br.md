---
name: statement-parsers-br
kind: library
summary: Parsers for Brazilian credit-card invoice PDFs (Nubank, Inter, Bradesco, Mercado Pago, PicPay, Will).
use_when: Import a Brazilian bank or card PDF statement into structured transactions.
tags: [fatura, cartao-de-credito, pdf, parser, nubank, inter, bradesco, mercado-pago, picpay, importacao]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Design: one parser per bank layout plus a layout registry; each layout has an `id`, a `matches(text)` regex test on distinctive headings, a `parse(text)` and a `provider`. The first matching layout wins; no match raises a typed parse error. Helpers: `statementMoney` (keeps credit signs before/after the currency symbol or after the amount, handles the unicode minus), anticipated-installments handling, partial-statement date inference and previous-balance inference. Test every layout with real (anonymized) text fixtures.
- Some Mercado Pago PDFs embed a wrong character map: detect garbled rows, then fall back to OCR and accept only when purchases sum to the statement total. Feed it text from [[pdf-ocr-import]].

## Example

```ts
export interface StatementLayout {
	id: string;
	provider: string;
	matches: (text: string) => boolean;
	parse: (text: string) => { total: number; items: { date: string; description: string; amount: number }[] };
}

/** Preserve credit signs before/after the currency symbol or after the amount. */
export function statementMoney(value: string) {
	const normalized = value.replaceAll("−", "-");
	const magnitude = Number(normalized.replace(/[^\d,]/gu, "").replace(",", "."));
	return normalized.includes("-") ? -magnitude : magnitude;
}

const layouts: readonly StatementLayout[] = [
	{
		id: "bank-a-current",
		provider: "BANK_A",
		matches: text => /Fatura de/iu.test(text) && /Lançamentos/iu.test(text),
		parse: text => {
			const items = [...text.matchAll(/^(\d{2}\/\d{2})\s+(.+?)\s+(-?R\$\s?[\d.]+,\d{2})$/gmu)].map(
				([, date, description, amount]) => ({ date, description, amount: statementMoney(amount) }),
			);
			return { items, total: items.reduce((sum, item) => sum + item.amount, 0) };
		},
	},
];

export function parseStatementText(text: string) {
	const layout = layouts.find(candidate => candidate.matches(text));
	if (!layout) throw new Error("Unrecognized statement layout");
	return { provider: layout.provider, ...layout.parse(text) };
}
```
