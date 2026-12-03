---
name: pdf-ocr-import
kind: library
summary: PDF text extraction with client-side Tesseract OCR fallback (Portuguese, offline).
use_when: Read text from PDFs or scanned receipts in the browser/Tauri, offline.
tags: [ocr, pdf, tesseract, recibo, extrato, leitura-de-pdf, offline, pdfjs]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/naptha/tesseract.js
---
- Deps: `pdf-parse`, `pdfjs-dist`, `tesseract.js@7`, `@tesseract.js-data/por`. OCR worker is lazy; worker, wasm core and `por` data are served from the app origin (`ocr/core`, `ocr/lang`, `ocr/worker.min.js`) so it works offline and must be copied into the build (a small Vite plugin can emit fixed-name copies and serve them in dev). Uses OEM.LSTM_ONLY and resets the cached worker promise on failure.
- Use OCR only as fallback (e.g. text layer garbled by a wrong font map): render pages with `parser.getScreenshot({ scale: 3, imageDataUrl: true })` and recognize one page at a time to bound memory. The pdf.js worker is bundled via `?url` import and `PDFParse.setWorker(url)`. On a server use [[lazy-pdf-parser-worker]].

## Example

```ts
import type { PDFParse } from "pdf-parse";

let worker: Promise<import("tesseract.js").Worker> | undefined;
const assetUrl = (path: string) => new URL(`${import.meta.env.BASE_URL}${path}`, location.href).href;

function loadOcrWorker() {
	worker ??= import("tesseract.js")
		.then(({ createWorker, OEM }) =>
			createWorker("por", OEM.LSTM_ONLY, {
				corePath: assetUrl("ocr/core"),
				langPath: assetUrl("ocr/lang"),
				workerPath: assetUrl("ocr/worker.min.js"),
			}),
		)
		.catch(error => {
			worker = undefined; // allow a retry after a failed load
			throw error;
		});
	return worker;
}

export async function ocrPdfText(parser: PDFParse) {
	const { pages } = await parser.getScreenshot({ imageBuffer: false, imageDataUrl: true, scale: 3 });
	const ocr = await loadOcrWorker();
	const texts: string[] = [];
	for (const page of pages) texts.push((await ocr.recognize(page.dataUrl)).data.text); // sequential
	return texts.join("\n");
}
```
