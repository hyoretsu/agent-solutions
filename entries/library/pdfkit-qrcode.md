---
name: pdfkit-qrcode
kind: library
summary: PDFKit programmatic A4 reports plus QR code PNG generation.
use_when: Quick server-side PDF reports and QR labels without a browser.
tags: [pdfkit, qrcode, pdf, relatorio, etiqueta]
status: seen-in-use
checked: 2026-12-01
source: https://pdfkit.org/
---
- PDFKit A4: collect chunks into a Buffer (`generatePdf`); `qrcode` for PNG endpoints (inline and download variants). Use [[puppeteer-html-to-pdf]] when the document needs designed layout.

## Example

```ts
import PDFDocument from "pdfkit";
import QRCode from "qrcode";

export function generatePdf(title: string, rows: { heading: string; lines: string[] }[]): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		const doc = new PDFDocument({ margin: 30, size: "A4" });
		const chunks: Uint8Array[] = [];
		doc.on("data", chunk => chunks.push(chunk));
		doc.on("end", () => resolve(Buffer.concat(chunks)));
		doc.on("error", reject);

		doc.fontSize(20).text(title, { align: "center" }).moveDown();
		for (const row of rows) {
			doc.fontSize(14).text(row.heading, { underline: true }).fontSize(12);
			for (const line of row.lines) doc.text(line);
			doc.moveDown();
		}
		doc.end();
	});
}

// PNG buffer for a QR label endpoint (send with content-type image/png).
export const qrPng = (value: string) => QRCode.toBuffer(value, { type: "png", width: 300 });
```
