---
name: fastapi-gemini-knowledge-chatbot
kind: recipe
summary: FastAPI chatbot answering from a JSON knowledge base with Gemini and a human handoff.
use_when: A lightweight Q&A/sales chatbot grounded on a small knowledge file.
tags: [chatbot, fastapi, gemini, base-de-conhecimento, sdr, handoff, uvicorn]
status: seen-in-use
checked: 2026-12-01
source: https://ai.google.dev/gemini-api/docs
---
- One app module plus a `knowledge.json`; deps `fastapi==0.115.0`, `uvicorn`, `google-generativeai==0.8.4`; exposed behind nginx with a 3600 s timeout. Model access: [[gemini-api]].

## Example

```python
import json, os
import google.generativeai as genai
from fastapi import FastAPI
from pydantic import BaseModel

genai.configure(api_key=os.environ["GEMINI_API_KEY"])
model = genai.GenerativeModel("gemini-2.0-flash")
knowledge = json.load(open("knowledge.json", encoding="utf-8"))

SYSTEM = (
    "Answer ONLY from the knowledge base below. If the answer is not there, "
    "reply exactly HANDOFF so a human takes over.\n\n"
    + json.dumps(knowledge, ensure_ascii=False)
)

app = FastAPI()


class Message(BaseModel):
    session_id: str
    text: str


@app.post("/chat")
def chat(msg: Message):
    resp = model.generate_content(f"{SYSTEM}\n\nCustomer: {msg.text}")
    answer = resp.text.strip()
    if answer == "HANDOFF":
        return {"handoff": True, "reply": "Let me connect you with a person."}
    return {"handoff": False, "reply": answer}

# run: uvicorn app:app --host 0.0.0.0 --port 8000
```
