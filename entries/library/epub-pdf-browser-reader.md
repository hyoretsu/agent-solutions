---
name: epub-pdf-browser-reader
kind: library
summary: In-browser EPUB (epubjs) and PDF (react-pdf/pdfjs) readers with zoom and page tracking.
use_when: Show PDF or EPUB files with pagination and a saved reading position.
tags: [epub, pdf, leitor, reader, react-pdf, pdfjs, epubjs]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/wojtekmaj/react-pdf
---
- Gotchas: memoize the `documentOptions` object or canvases reload and render blank; the pdf.js worker and cMaps load from unpkg pinned to `pdfjs.version`; client-only (`'use client'` in Next).
- Zoom: clamp scale between 0.5 and 3 in steps of 0.1; report `numPages` via `onLoadSuccess` and current page via a callback so the host can save the reading position.

## Example

```tsx
"use client";
import { useMemo, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/esm/Page/AnnotationLayer.css";
import "react-pdf/dist/esm/Page/TextLayer.css";

if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
  pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`;
}

const clamp = (n: number) => Math.min(3, Math.max(0.5, n));

export function PdfReader({ url, onPages }: { url: string; onPages: (n: number) => void }) {
  const [pages, setPages] = useState(0);
  const [scale, setScale] = useState(1);
  // Stable object: a new identity on each render reloads the document.
  const options = useMemo(
    () => ({ cMapUrl: `//unpkg.com/pdfjs-dist@${pdfjs.version}/cmaps/`, cMapPacked: true }),
    [],
  );
  return (
    <div>
      <button onClick={() => setScale((s) => clamp(s - 0.1))}>-</button>
      <button onClick={() => setScale((s) => clamp(s + 0.1))}>+</button>
      <Document
        file={url}
        options={options}
        onLoadSuccess={({ numPages }) => {
          setPages(numPages);
          onPages(numPages);
        }}
      >
        {Array.from({ length: pages }, (_, i) => (
          <Page key={i} pageNumber={i + 1} scale={scale} />
        ))}
      </Document>
    </div>
  );
}
```
