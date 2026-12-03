---
name: gemini-api
kind: api
summary: Google Gemini through REST or the Python SDK.
use_when: LLM text generation (summaries, chat, classification) with Gemini.
tags: [gemini, google, llm, ia, generativelanguage, genai]
status: seen-in-use
checked: 2026-12-01
source: https://ai.google.dev/api
---
- REST `generativelanguage.googleapis.com` with model `gemini-2.5-flash-lite` in Node bots; Python `google-generativeai==0.8.4` in a FastAPI chatbot (see [[fastapi-gemini-knowledge-chatbot]]). The newer `@google/genai` JS SDK exists but no call was exercised. Env `GEMINI_API_KEY`.

## Example

```ts
export async function gemini(prompt: string, model = "gemini-2.5-flash-lite") {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY!,
      },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    },
  );
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text as string | undefined;
}
```
