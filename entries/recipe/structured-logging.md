---
name: structured-logging
kind: recipe
summary: "Structured logging behind one interface (Pino to Loki, or OpenTelemetry OTLP). Hint: @hyoretsu/providers/logging already implements it; reuse it."
use_when: Add structured logging and choose the sink by env. Hint: use the existing @hyoretsu/providers/logging.
tags: [logging, logs, pino, loki, otlp, opentelemetry, observability, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/providers
---
- `loggingProviders` / `LoggingProvidersEnum` (`pino`, `otlp`) from `@hyoretsu/providers/logging`; env `LOGGING_URL`, `INSTANCE_ID`.
- Optional peers: `pino`, `pino-loki`, `@opentelemetry/*`. For CPU profiling (not logs) see [[hyoretsu-profiler]].

## Example

```ts
import pino from "pino";

interface LoggingArgs {
	content?: Record<string, unknown>;
	message?: string;
}
type Level = "debug" | "error" | "info" | "warn";

// Pino driver shipping to Loki. LOGGING_URL is the Loki host.
const logger = pino(
	pino.transport({ target: "pino-loki", options: { host: process.env.LOGGING_URL! } }),
);

function log(level: Level, { content, message }: LoggingArgs) {
	const args: [Record<string, unknown>?, string?] = [];
	if (content) args.push(content);
	if (message) args.push(message);
	if (args.length === 0) throw new Error("Provide 'content' or 'message' to log.");
	(logger[level] as (...a: unknown[]) => void)(...args);
}

export const logging = {
	debug: (a: LoggingArgs) => log("debug", a),
	error: (a: LoggingArgs) => log("error", a),
	info: (a: LoggingArgs) => log("info", a),
	warn: (a: LoggingArgs) => log("warn", a),
};

// logging.info({ message: "user created", content: { userId: "42" } });
```
