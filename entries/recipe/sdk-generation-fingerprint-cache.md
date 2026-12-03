---
name: sdk-generation-fingerprint-cache
kind: recipe
summary: Skip codegen when input and output fingerprints match a cached marker.
use_when: Codegen inside turbo whose re-runs would invalidate downstream task hashes.
tags: [codegen, cache, sha256, turbo, kubb, sdk]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Marker removed before generating (an interrupted run never leaves a valid one); inputs re-fingerprinted after generation (mismatch throws); atomic write via tmp+rename; empty output dir is an error. Guard: [[agent-hook-block-generated-edits]].

## Example

```ts
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const missing = (e: unknown) => e instanceof Error && "code" in e && e.code === "ENOENT";
const sha = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");

export async function directoryFingerprint(dir: string): Promise<string | undefined> {
	const hash = createHash("sha256");
	let files = 0;
	async function visit(path: string, prefix = "") {
		const entries = (await readdir(path, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
		for (const entry of entries) {
			if (entry.isDirectory()) await visit(join(path, entry.name), `${prefix}${entry.name}/`);
			else {
				hash.update(JSON.stringify([prefix + entry.name, sha(await readFile(join(path, entry.name)))]));
				files++;
			}
		}
	}
	try { await visit(dir); } catch (e) { if (missing(e)) return undefined; throw e; }
	return files ? hash.digest("hex") : undefined;
}

export async function generateWhenChanged(o: {
	cacheFile: string;
	outputDirectory: string;
	inputFingerprint: () => Promise<string>;
	generate: () => Promise<void>;
}): Promise<boolean> {
	const input = await o.inputFingerprint();
	try {
		const prev = JSON.parse(await readFile(o.cacheFile, "utf8"));
		if (prev?.input === input && prev.output === (await directoryFingerprint(o.outputDirectory))) return false;
	} catch (e) {
		if (!missing(e) && !(e instanceof SyntaxError)) throw e;
	}
	await rm(o.cacheFile, { force: true }); // interrupted run must not leave a valid marker
	await o.generate();
	if (input !== (await o.inputFingerprint())) throw new Error("Inputs changed during generation; rerun.");
	const output = await directoryFingerprint(o.outputDirectory);
	if (!output) throw new Error("Generation produced no files.");
	await mkdir(dirname(o.cacheFile), { recursive: true });
	const tmp = `${o.cacheFile}.${process.pid}.tmp`;
	try {
		await writeFile(tmp, JSON.stringify({ input, output }));
		await rename(tmp, o.cacheFile); // atomic
	} finally {
		await rm(tmp, { force: true });
	}
	return true;
}
```
