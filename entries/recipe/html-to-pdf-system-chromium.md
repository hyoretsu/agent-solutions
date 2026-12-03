---
name: html-to-pdf-system-chromium
kind: recipe
summary: HTML to PDF through the system Chromium with pt-BR hyphenation and a layout guardrail.
use_when: Generate branded multi-page PDFs (e.g. A5 books) from HTML with typographic control.
tags: [pdf, chromium, diagramacao, pyphen, hifenizacao, a5, ebook]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/Kozea/Pyphen
---
- Chromium path from `CHROMIUM_BIN`; the Dockerfile needs `fonts-dejavu-core` and a system pyphen dictionary; `pyphen` hyphenates pt-BR; a layout validator guardrail requires contrast of at least 4.5:1 and no overlap. Related: [[puppeteer-html-to-pdf]].

## Example

```python
import os, re, subprocess, tempfile
import pyphen

dic = pyphen.Pyphen(lang="pt_BR")


def hyphenate(text: str) -> str:
    # insert soft hyphens inside long words only
    return re.sub(r"\w{8,}", lambda m: dic.inserted(m.group(0), hyphen="­"), text)


html = f"""<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<style>
  @page {{ size: A5; margin: 18mm 15mm; }}
  body {{ font-family: 'DejaVu Serif', serif; font-size: 11pt; text-align: justify; hyphens: manual; }}
</style>
<body><p>{hyphenate("Uma extraordinária demonstração de hifenização automática.")}</p></body></html>"""

with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as f:
    f.write(html)

subprocess.run(
    [
        os.environ.get("CHROMIUM_BIN", "chromium"),
        "--headless", "--no-sandbox", "--disable-gpu",
        "--no-pdf-header-footer",
        "--print-to-pdf=out.pdf",
        f"file://{f.name}",
    ],
    check=True,
)
```
