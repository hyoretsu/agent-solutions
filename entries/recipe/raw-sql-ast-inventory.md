---
name: raw-sql-ast-inventory
kind: recipe
summary: TypeScript-compiler AST scan that inventories raw SQL strings with Postgres-specific flags and tiers.
use_when: Plan an ORM or query-builder migration with a measurable backlog.
tags: [sql, ast, auditoria, migracao, inventario, typescript-compiler]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API
---
- Finds string/template literals that read as full SQL, tags `on-conflict`, `recursive`, `advisory-lock`, `insert-select`, `json-operator`, `collate`, sorts into tiers (blocked, review, typed-raw, candidate); `--list`, `--json` flags. Counts are approximate (SQL built from fragments counts piece by piece).

## Example

```ts
import ts from "typescript";
import { readFileSync } from "node:fs";

const looksLikeSql = /^\s*(select\b[\s\S]+\bfrom|insert\s+into|update\s+\w+\s+set|delete\s+from|with\b[\s\S]+\bselect)/i;
const flags: Record<string, RegExp> = {
	"on-conflict": /on\s+conflict/i,
	recursive: /with\s+recursive/i,
	"advisory-lock": /pg_advisory/i,
	"insert-select": /insert\s+into[\s\S]+select/i,
	"json-operator": /->>?|#>>?|@>/,
	collate: /\bcollate\b/i,
};

export function inventory(files: string[]) {
	const found: { file: string; line: number; flags: string[] }[] = [];
	for (const file of files) {
		const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
		const visit = (node: ts.Node) => {
			if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
				const text = ts.isTemplateExpression(node) ? node.getText().slice(1, -1) : node.text;
				if (looksLikeSql.test(text)) {
					const hit = Object.entries(flags).filter(([, re]) => re.test(text)).map(([k]) => k);
					found.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1, flags: hit });
					return; // do not count nested pieces
				}
			}
			ts.forEachChild(node, visit);
		};
		visit(sf);
	}
	return found;
}
const tier = (f: { flags: string[] }) => (f.flags.length > 1 ? "blocked" : f.flags.length ? "review" : "candidate");
```
