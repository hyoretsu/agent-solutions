---
name: disposable-test-environment-runner
kind: recipe
summary: Test runner with unit/integration/e2e tiers on disposable Docker services, a classification manifest and vacuous-pass protection.
use_when: Tests that cannot pass vacuously or touch shared infrastructure.
tags: [test-runner, docker, hermetico, testes-descartaveis, manifest, junit]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Disposable services (random namespace, containers with `--pull=never` bound to a free `127.0.0.1` port, temporary databases) or external admin connections that create/drop only namespaced resources (databases, Redis keys `{ns}_*`, RabbitMQ queues/exchanges via the management API). Cleanup runs on SIGINT/SIGTERM and at exit.
- Every test file must be classified exactly once in a JSON manifest; a JUnit report with any skipped, pending, todo or empty suite fails the run; refuses a non-Unix Docker socket; outbound HTTP blocked except loopback; `TEST_COMMAND_TIMEOUT_MS`, `--changed`, `--coverage` flags.

## Example

```ts
import { readdir } from "node:fs/promises";
import { join } from "node:path";

const namespace = `test_${crypto.randomUUID().replaceAll("-", "")}`;
const containers: string[] = [];
const timeout = Number(process.env.TEST_COMMAND_TIMEOUT_MS ?? 120_000);

async function run(command: string[]) {
	const proc = Bun.spawn(command, { stdout: "pipe", stderr: "pipe", timeout });
	const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
	if (code) throw new Error(`${command.join(" ")} failed (${code})\n${out}${err}`);
	return out.trim();
}

async function startService(name: string, image: string, port: number, env: string[] = []) {
	const container = `${namespace}_${name}`;
	containers.push(container);
	const probe = Bun.serve({ fetch: () => new Response(), hostname: "127.0.0.1", port: 0 });
	const hostPort = probe.port;
	probe.stop(true);
	await run(["docker", "run", "--pull=never", "-d", "--name", container, "-p", `127.0.0.1:${hostPort}:${port}`,
		...env.flatMap(value => ["-e", value]), image]);
	return hostPort;
}

export function assertClassified(discovered: string[], classified: string[]) {
	if (classified.length !== new Set(classified).size || discovered.some(f => !classified.includes(f)) || classified.some(f => !discovered.includes(f)))
		throw new Error("Classify every test file exactly once in the manifest.");
}
export function assertCompleteReport(junitXml: string) {
	if (/<(?:skipped|pending|todo)\b|\b(?:skipped|disabled|pending|todo)="[1-9]/.test(junitXml) || !/<testcase\b/.test(junitXml))
		throw new Error("Skipped, pending or empty suite");
}
export function assertLocalDockerSocket(host: string) {
	if (!host.startsWith("unix:///")) throw new Error("Disposable tests require a local Unix Docker socket");
}

async function cleanup() {
	for (const name of containers.reverse()) await run(["docker", "rm", "-f", "-v", name]).catch(console.error);
}
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => void cleanup().then(() => process.exit(1)));
// then: start services, export their URLs as env, run `bun test --reporter=junit`, assertCompleteReport(), cleanup().
