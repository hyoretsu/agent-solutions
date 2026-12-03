---
name: puppeteer-html-to-pdf
kind: library
summary: Render an HTML/CSS template to a PDF with headless Chromium via Puppeteer.
use_when: Pixel-perfect PDFs (certificates, receipts, diplomas) from HTML.
tags: [puppeteer, pdf, html-para-pdf, chromium, certificado]
status: seen-in-use
checked: 2026-12-01
source: https://pptr.dev
---
- Launch with `--no-sandbox --disable-setuid-sandbox`, `waitUntil: "networkidle0"`, write through a tmp dir. The Docker image needs Chromium dependencies. For text-heavy server reports without a browser use [[pdfkit-qrcode]]; for system-Chromium typesetting see [[html-to-pdf-system-chromium]].

## Example

```ts
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import puppeteer from "puppeteer";

export async function renderPdf(html: string, id: string): Promise<string> {
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });
    const dir = join(process.env.TMPDIR ?? "/tmp", "pdfs");
    await mkdir(dir, { recursive: true });
    const path = join(dir, `doc_${id}.pdf`);
    await page.pdf({
      path,
      format: "A4",
      landscape: true,
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    return path;
  } finally {
    await browser.close();
  }
}
```
