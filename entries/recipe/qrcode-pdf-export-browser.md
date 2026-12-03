---
name: qrcode-pdf-export-browser
kind: recipe
summary: Browser QR code (image/SVG) with download plus printable PDF export from the same data.
use_when: Shareable link as QR, or a printable table/flyer.
tags: [qrcode, pdf, jspdf, download, imprimivel, svg]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- `qrcode` in the browser renders PNG/SVG for a URL (lazy `import("qrcode")` keeps it out of the main bundle); the same data feeds a PDF built with jsPDF. Server-side QR: [[pdfkit-qrcode]].

## Example

```ts
import { jsPDF } from "jspdf";

export async function qrDataUrl(url: string) {
	const { default: QRCode } = await import("qrcode");
	return QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 4, width: 1024 });
}

export function downloadDataUrl(dataUrl: string, filename: string) {
	const link = document.createElement("a");
	link.href = dataUrl;
	link.download = filename;
	link.click();
}

export async function exportQrPdf(url: string, title: string) {
	const doc = new jsPDF({ format: "a4", unit: "mm" });
	doc.setFont("helvetica", "bold");
	doc.setFontSize(22);
	doc.text(title, 105, 30, { align: "center" });
	doc.addImage(await qrDataUrl(url), "PNG", 45, 50, 120, 120);
	doc.setFont("helvetica", "normal");
	doc.setFontSize(12);
	doc.text(url, 105, 185, { align: "center" });
	doc.save(`${title}.pdf`);
}
```
