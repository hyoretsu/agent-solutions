---
name: write-excel-file
kind: library
summary: write-excel-file, generate .xlsx spreadsheets in Node/Bun/browser.
use_when: Export reports or listings as Excel files.
tags: [excel, xlsx, export, spreadsheet, planilha, report]
status: seen-in-use
checked: 2026-12-01
source: https://www.npmjs.com/package/write-excel-file
---
Used server-side for report exports (import from `write-excel-file/node`, types `Cell`, `Row`, `Sheet`, `SheetData`). Keep numbers and dates as real cell values with a `format` (for example `[$R$-416]#,##0.00`, `dd/mm/yyyy hh:mm`) so totals stay summable. For PDF see `jspdf`; for QR codes `qrcode`; for image resizing `sharp`.

## Example

```ts
import writeXlsxFile from "write-excel-file/node";

const CURRENCY_FORMAT = "[$R$-416]#,##0.00";
const DATE_FORMAT = "dd/mm/yyyy hh:mm";

const header = ["Date", "Customer", "Total"].map(value => ({ fontWeight: "bold" as const, value }));

export async function exportOrders(orders: { createdAt: Date; customer: string; totalCents: number }[]) {
	const rows = [
		header,
		...orders.map(order => [
			{ format: DATE_FORMAT, type: Date, value: order.createdAt },
			{ type: String, value: order.customer },
			{ format: CURRENCY_FORMAT, type: Number, value: order.totalCents / 100 },
		]),
	];

	// Returns a Buffer (use `{ filePath }` instead to write to disk); one entry per sheet.
	return writeXlsxFile([rows] as never, { sheets: ["Orders"] } as never);
}
```
