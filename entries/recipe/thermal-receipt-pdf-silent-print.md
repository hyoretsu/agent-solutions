---
name: thermal-receipt-pdf-silent-print
kind: recipe
summary: Narrow-roll receipt PDF with jsPDF and silent printing through a Tauri command.
use_when: Receipt/ticket printing and user-configurable receipt layouts.
tags: [impressao-termica, jspdf, tauri, recibo, pdf, template, impressora]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- jsPDF 72 mm wide, dynamic height (minimum 90 mm), 4 mm margin. Tauri commands `list_printers`, `print_pdf`, `open_pdf`: bytes cross IPC as an array of numbers; fall back to the OS viewer outside the desktop app (`isTauri()` gate).
- Layout can be a JSON block template validated on the server (singleton block types, separators, align/size, at most 50 blocks).

## Example

```ts
import { invoke, isTauri } from "@tauri-apps/api/core";
import { jsPDF } from "jspdf";

const WIDTH_MM = 72;
const MARGIN_MM = 4;
const MIN_HEIGHT_MM = 90;

export function buildReceipt(lines: string[]): Blob {
	const lineHeight = 5;
	const height = Math.max(MIN_HEIGHT_MM, MARGIN_MM * 2 + lines.length * lineHeight);
	const doc = new jsPDF({ format: [WIDTH_MM, height], unit: "mm" });
	doc.setFont("helvetica", "normal");
	doc.setFontSize(9);
	lines.forEach((line, index) => doc.text(line, MARGIN_MM, MARGIN_MM + 4 + index * lineHeight));
	return doc.output("blob");
}

const toBytes = async (pdf: Blob) => Array.from(new Uint8Array(await pdf.arrayBuffer()));

export const canPrintNatively = () => isTauri();

export async function listPrinters() {
	const printers = await invoke<{ is_default: boolean; name: string }[]>("list_printers");
	return printers.map(({ is_default, name }) => ({ isDefault: is_default, name }));
}

export async function printSilently(printer: string, pdf: Blob) {
	await invoke("print_pdf", { pdf: await toBytes(pdf), printer });
}

export async function openInSystemViewer(pdf: Blob, filename: string) {
	await invoke("open_pdf", { filename, pdf: await toBytes(pdf) });
}
```
