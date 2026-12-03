---
name: branding-variants
kind: recipe
summary: White-label builds selected by a VARIANT slug with branding stored in the DB.
use_when: Several branded builds (web and Tauri) of one app.
tags: [white-label, variants, branding, theme, tauri, multi-tenant-build]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Name, theme colors, fonts and native identifiers live in DB records served by an admin-only `/variants` API; a `prepare-variant` build script bakes them into the build and restores defaults each run; a variant-matrix script drives CI. Docker takes `--build-arg VARIANT` and BuildKit secret `DATABASE_URL`. Turbo caching is off for branding tasks; an empty `VARIANT` falls back to template defaults.
- Build-time injection variant: a pre-build `inject` step with a minimal `.env` parser (outside production) reads the tenant row selected by `COMPANY_SLUG` from the DB and writes a generated branding module, theme colors, icons and favicon; the `export` task chains `inject` before OpenAPI generation.

## Example

```ts
// prepare-variant: run before the build; reads branding from DB, writes a generated module.
import { writeFileSync } from "node:fs";
import { SQL } from "bun";

const slug = process.env.VARIANT ?? "";
const defaults = { name: "App", primary: "#2563eb", appId: "com.example.app" };

async function load() {
	if (!slug) return defaults; // empty VARIANT -> template defaults
	const db = new SQL(process.env.DATABASE_URL!);
	const [row] = await db`SELECT name, primary_color AS primary, app_id AS "appId" FROM variants WHERE slug = ${slug}`;
	await db.close();
	if (!row) throw new Error(`Unknown variant: ${slug}`);
	return { ...defaults, ...row };
}

const branding = await load();
writeFileSync("src/branding.generated.ts", `export const branding = ${JSON.stringify(branding, null, 2)} as const;\n`);
writeFileSync("src/theme.generated.css", `:root { --color-primary: ${branding.primary}; }\n`);
console.log(`Prepared variant "${slug || "default"}"`);
```
