---
name: google-fonts-dynamic-loader
kind: recipe
summary: Build a Google Fonts CSS2 URL and inject the <link> once per family at runtime.
use_when: User-selectable brand fonts.
tags: [google-fonts, fonte, tema, branding, css2, runtime]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Weights 400-900, `display=swap`; inject one `<link>` per family id from a hook; page URLs such as `fonts.google.com/specimen` are treated as non-font files (they fail CORS) and load via the stylesheet instead. Uploaded font files get an `@font-face` whose `format()` hint follows the extension.

## Example

```ts
const WEIGHTS = "400;500;600;700;800;900";

export function googleFontsUrl(families: string[]) {
	const params = families
		.filter(family => family.trim())
		.map(family => `family=${encodeURIComponent(family.trim()).replace(/%20/g, "+")}:wght@${WEIGHTS}`);
	return `https://fonts.googleapis.com/css2?${params.join("&")}&display=swap`;
}

/** Injects (once per family) a stylesheet link so the family works in `font-family`. */
export function loadGoogleFont(family: string | null | undefined) {
	if (typeof document === "undefined" || !family?.trim()) return;
	if (["arial", "times new roman"].includes(family.trim().toLowerCase())) return;

	const id = `google-font-${family.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
	if (document.getElementById(id)) return;

	const link = document.createElement("link");
	link.id = id;
	link.rel = "stylesheet";
	link.href = googleFontsUrl([family]);
	document.head.appendChild(link);
}

/** Google Fonts page URLs are not font files. */
export const isFontFile = (url?: string | null): url is string => !!url && !/^https?:\/\/fonts\.google\.com\//i.test(url);
```
