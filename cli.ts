#!/usr/bin/env node
// Query and maintain the solutions catalogue (see README.md).
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Catalogue root: AGENT_SOLUTIONS_DIR, else the package root (this file sits at the root, or in dist/ once built). */
const ROOT = process.env.AGENT_SOLUTIONS_DIR
	? join(process.env.AGENT_SOLUTIONS_DIR)
	: existsSync(join(import.meta.dirname, "entries"))
		? import.meta.dirname
		: join(import.meta.dirname, "..");
const KINDS = ["api", "provider", "library", "framework", "recipe"] as const;
const STATUSES = ["verified", "seen-in-use", "unverified"] as const;

interface Entry {
	body: string;
	checked: string;
	kind: string;
	name: string;
	path: string;
	source: string;
	status: string;
	summary: string;
	tags: string[];
	use_when: string;
}

function parse(path: string): Entry {
	const text = readFileSync(path, "utf8");
	const match = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
	if (!match) throw new Error(`${path}: missing frontmatter`);

	const fields: Record<string, string> = {};
	for (const line of match[1].split("\n")) {
		const field = line.match(/^([a-z_]+):\s*(.*?)\s*(?:#.*)?$/);
		if (field) fields[field[1]] = field[2];
	}

	const tags = (fields.tags ?? "")
		.replace(/^\[|\]$/g, "")
		.split(",")
		.map(tag => tag.trim())
		.filter(Boolean);

	return {
		body: match[2],
		checked: fields.checked ?? "",
		kind: fields.kind ?? "",
		name: fields.name ?? "",
		path,
		source: fields.source ?? "",
		status: fields.status ?? "",
		summary: fields.summary ?? "",
		tags,
		use_when: fields.use_when ?? "",
	};
}

function load(): Entry[] {
	return KINDS.flatMap(kind =>
		readdirSync(join(ROOT, "entries", kind))
			.filter(file => file.endsWith(".md"))
			.map(file => parse(join(ROOT, "entries", kind, file))),
	).sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
}

function fold(value: string): string {
	return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function score(entry: Entry, terms: string[]): number {
	let total = 0;
	for (const term of terms) {
		let hit = 0;
		if (fold(entry.name).includes(term)) hit += 5;
		if (entry.tags.some(tag => fold(tag).includes(term))) hit += 4;
		if (fold(entry.use_when).includes(term)) hit += 3;
		if (fold(entry.summary).includes(term)) hit += 2;
		if (fold(entry.body).includes(term)) hit += 1;
		if (hit === 0) return 0; // every term must match somewhere
		total += hit;
	}
	return total;
}

const line = (entry: Entry) => `- [${entry.kind}] **${entry.name}** (${entry.status}) — ${entry.summary} Use when: ${entry.use_when}`;

const STATUS_STYLE: Record<string, { color: number; mark: string }> = {
	"seen-in-use": { color: 36, mark: "●" },
	unverified: { color: 33, mark: "○" },
	verified: { color: 32, mark: "✔" },
};

/** Greedy word wrap to `room` columns; no wrapping when the room is too small or unbounded. */
function wrap(text: string, room: number): string[] {
	if (!(room > 20) || text.length <= room) return [text];
	const lines: string[] = [];
	let current = "";
	for (const word of text.split(" ")) {
		if (current && current.length + 1 + word.length > room) {
			lines.push(current);
			current = word;
		} else current = current ? `${current} ${word}` : word;
	}
	return [...lines, current];
}

/** Compact, aligned listing grouped by kind; summaries wrap at the terminal width when attached to one. */
function table(rows: Entry[]): string {
	if (rows.length === 0) return "No entries.";
	const tty = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
	const paint = (code: number | string, text: string) => (tty ? `\x1b[${code}m${text}\x1b[0m` : text);
	const width = process.stdout.isTTY ? (process.stdout.columns ?? 100) : Number.POSITIVE_INFINITY;
	const nameWidth = Math.max(...rows.map(entry => entry.name.length));
	const statusWidth = Math.max(...rows.map(entry => entry.status.length)) + 2;
	const room = width - (2 + nameWidth + 2 + statusWidth + 2);
	const indent = 2 + nameWidth + 2 + statusWidth + 2;
	const out: string[] = [];
	for (const kind of KINDS) {
		const group = rows.filter(entry => entry.kind === kind);
		if (group.length === 0) continue;
		out.push(`${out.length ? "\n" : ""}${paint("1;4", kind)} ${paint(2, `(${group.length})`)}`);
		for (const entry of group) {
			const style = STATUS_STYLE[entry.status] ?? { color: 0, mark: "?" };
			const [first, ...rest] = wrap(entry.summary, room);
			const status = `${style.mark} ${entry.status}`.padEnd(statusWidth);
			out.push(`  ${paint(1, entry.name.padEnd(nameWidth))}  ${paint(style.color, status)}  ${paint(2, first)}`);
			for (const more of rest) out.push(`${" ".repeat(indent)}${paint(2, more)}`);
		}
	}
	return out.join("\n");
}

function validate(entries: Entry[]): string[] {
	const problems: string[] = [];
	const names = new Set<string>();
	for (const entry of entries) {
		const where = entry.path.replace(`${ROOT}/`, "");
		if (!entry.path.endsWith(`/${entry.kind}/${entry.name}.md`)) problems.push(`${where}: file must be entries/<kind>/<name>.md`);
		if (!(KINDS as readonly string[]).includes(entry.kind)) problems.push(`${where}: invalid kind "${entry.kind}"`);
		if (!(STATUSES as readonly string[]).includes(entry.status)) problems.push(`${where}: invalid status "${entry.status}"`);
		if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.checked)) problems.push(`${where}: checked must be YYYY-MM-DD`);
		for (const key of ["summary", "use_when", "source"] as const) if (!entry[key]) problems.push(`${where}: missing ${key}`);
		if (entry.tags.length === 0) problems.push(`${where}: missing tags`);
		if (names.has(entry.name)) problems.push(`${where}: duplicate name "${entry.name}"`);
		names.add(entry.name);
	}
	return problems;
}

/** Public-repo hygiene: no local paths, secrets-looking strings or leftover used_in. */
function leaks(): string[] {
	const out: string[] = [];
	for (const entry of load()) {
		const text = readFileSync(entry.path, "utf8");
		const where = entry.path.replace(`${ROOT}/`, "");
		if (/^used_in:/m.test(text)) out.push(`${where}: used_in must not be published`);
		if (/(~\/|\/home\/|\/Users\/|Projects\/)/.test(text)) out.push(`${where}: local path`);
		if (/(sk|pk)_(live|test)_[A-Za-z0-9]{10,}|BEGIN (RSA |EC )?PRIVATE KEY|AKIA[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{20,}\./.test(text)) out.push(`${where}: secret-looking string`);
		if (!/^## Example/m.test(text)) out.push(`${where}: missing ## Example`);
	}
	return out;
}

const [command, ...args] = process.argv.slice(2);
const entries = load();

switch (command) {
	case "search": {
		const terms = args.map(fold).filter(Boolean);
		if (terms.length === 0) throw new Error("usage: solutions.ts search <terms...>");
		const ranked = entries
			.map(entry => ({ entry, points: score(entry, terms) }))
			.filter(row => row.points > 0)
			.sort((a, b) => b.points - a.points);
		console.log(ranked.length ? ranked.map(row => line(row.entry)).join("\n") : "No matches. Broaden the terms or check `list`.");
		break;
	}
	case "show": {
		const entry = entries.find(row => row.name === args[0]);
		if (!entry) throw new Error(`no entry named "${args[0]}"`);
		console.log(readFileSync(entry.path, "utf8"));
		break;
	}
	case "list": {
		const full = args.includes("--full");
		const kind = args.find(arg => !arg.startsWith("--"));
		if (kind && !(KINDS as readonly string[]).includes(kind)) throw new Error(`unknown kind "${kind}" (${KINDS.join(", ")})`);
		const rows = kind ? entries.filter(entry => entry.kind === kind) : entries;
		console.log(full ? rows.map(line).join("\n") : table(rows));
		break;
	}
	case "index": {
		const body = KINDS.map(kind => `## ${kind}\n\n${entries.filter(entry => entry.kind === kind).map(line).join("\n") || "_none yet_"}`).join("\n\n");
		writeFileSync(join(ROOT, "INDEX.md"), `# Solutions index\n\nGenerated by \`agent-solutions index\`. Do not edit by hand; see README.md.\n\n${body}\n`);
		console.log(`INDEX.md rebuilt with ${entries.length} entries.`);
		break;
	}
	case "validate": {
		const problems = validate(entries);
		console.log(problems.length ? problems.join("\n") : `OK: ${entries.length} entries valid.`);
		process.exit(problems.length ? 1 : 0);
		break;
	}
	case "check-public": {
		const problems = [...validate(entries), ...leaks()];
		console.log(problems.length ? problems.join("\n") : `OK: ${entries.length} entries safe to publish.`);
		process.exit(problems.length ? 1 : 0);
		break;
	}
	default:
		console.error("usage: solutions.ts <search|show|list [kind] [--full]|index|validate|check-public> [args]");
		process.exit(2);
}
