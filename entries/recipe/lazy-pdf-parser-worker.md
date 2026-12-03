---
name: lazy-pdf-parser-worker
kind: recipe
summary: Memoized dynamic import of pdf-parse that wires the pdf.js worker via import.meta.resolve and resets on failure.
use_when: Server-side PDF text extraction in a Bun build.
tags: [pdf, pdfjs, bun, bundle, worker, pdf-parse]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/mehmet-kozan/pdf-parse
---
- Sets the worker with `import.meta.resolve`, keeps package-relative native deps working when bundled, and resets the cached promise on failure so a retry can work. Browser/Tauri counterpart: [[pdf-ocr-import]].

## Example

```ts
let parserModule: Promise<typeof import("pdf-parse")> | undefined;

/** Load PDF.js only when an import happens. */
export function loadPdfParser() {
	parserModule ??= import("pdf-parse")
		.then(module => {
			module.PDFParse.setWorker(new URL("./pdf.worker.mjs", import.meta.resolve("pdf-parse")).href);
			return module;
		})
		.catch(error => {
			parserModule = undefined; // let the next call retry
			throw error;
		});
	return parserModule;
}

export async function pdfText(bytes: Uint8Array) {
	const { PDFParse } = await loadPdfParser();
	const parser = new PDFParse({ data: bytes });
	try {
		return (await parser.getText()).text;
	} finally {
		await parser.destroy();
	}
}
```
