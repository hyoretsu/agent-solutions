---
name: sheetjs-excel-export
kind: library
summary: SheetJS (xlsx) helper that maps column definitions to a workbook and downloads it in the browser.
use_when: Quick Excel export from a table in the browser.
tags: [excel, xlsx, exportar, planilha, sheetjs, relatorio]
status: seen-in-use
checked: 2026-12-01
source: https://docs.sheetjs.com
---
- `jsonToExcel(data, columns, filename)` with columns `{ header, key, width }`; widths via `!cols`. Used in three admin apps. Server-side alternative: `write-excel-file` ([[write-excel-file]]).

## Example

```ts
import * as XLSX from "xlsx";

interface ExcelColumn { header: string; key: string; width?: number }

export function jsonToExcel(data: Record<string, unknown>[], columns: ExcelColumn[], filename: string) {
	const rows = data.map((item) => {
		const row: Record<string, unknown> = {};
		for (const col of columns) row[col.header] = item[col.key];
		return row;
	});
	const ws = XLSX.utils.json_to_sheet(rows, { header: columns.map((c) => c.header) });
	ws["!cols"] = columns.map((c) => (c.width ? { width: c.width } : {}));
	const wb = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
	XLSX.writeFile(wb, `${filename}.xlsx`); // triggers a browser download
}
```
