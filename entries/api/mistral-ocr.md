---
name: mistral-ocr
kind: api
summary: Mistral OCR with structured document annotation for receipts and invoices.
use_when: Extract structured data from a PDF or photo of a document using LLM-based OCR.
tags: [ocr, mistral, nota-fiscal, recibo, pdf, documento, llm, annotation]
status: seen-in-use
checked: 2026-12-01
source: https://docs.mistral.ai/capabilities/document_ai/
---
- `POST https://api.mistral.ai/v1/ocr`, model `mistral-ocr-latest`, `document_annotation_format` plus a prompt for the schema; env `MISTRAL_API_KEY`.
- Flow: merge uploaded images/PDFs into one PDF (`pdf-lib`), upload to S3 through [[hyoretsu-storage-provider]], pass a signed URL as `document_url`. Call with no client timeout (slow) and map HTTP errors to a domain error. Offline alternative: [[pdf-ocr-import]].

## Example

```ts
export async function scanReceipt(signedUrl: string) {
  const res = await fetch("https://api.mistral.ai/v1/ocr", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "mistral-ocr-latest",
      document: { type: "document_url", document_url: signedUrl },
      document_annotation_format: {
        type: "json_schema",
        json_schema: {
          name: "receipt",
          strict: true,
          schema: {
            type: "object",
            properties: {
              merchant: { type: "string" },
              total: { type: "number" },
              date: { type: "string" },
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: { name: { type: "string" }, price: { type: "number" } },
                },
              },
            },
          },
        },
      },
    }),
  });
  if (!res.ok) throw new Error(`ocr failed: ${res.status}`);
  const data = await res.json();
  return JSON.parse(data.document_annotation);
}
```
