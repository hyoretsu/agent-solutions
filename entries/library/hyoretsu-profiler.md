---
name: hyoretsu-profiler
kind: library
summary: "CPU profiling of a running Node/Bun service with Pyroscope/pprof export: already solved by the existing @hyoretsu/profiler."
use_when: Find CPU hot spots in a running service. Check this first.
tags: [profiler, profiling, cpu, pyroscope, pprof, performance, bun, node, opentelemetry, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/profiler
---
Entry points: `createProfiler`, `startProfiling`, `optionsFromEnv`; subpaths `./preload`, `./opentelemetry`, `./exporters`, `./pprof`. Logs are separate: [[structured-logging-loki-otlp]]. The enki project also has an `observability` package.

## Example

```ts
import { startProfiling } from "@hyoretsu/profiler";

// Env: PYROSCOPE_SERVER_ADDRESS (destination), PROFILER_ENABLED=false to disable.
// Without a destination the handle is a disabled no-op, so this is safe everywhere.
await using profiler = await startProfiling({ appName: "api" });

console.log(profiler.enabled, profiler.stats());
```

```sh
# Zero-code alternative: configure entirely through env and preload
PYROSCOPE_SERVER_ADDRESS=http://pyroscope:4040 bun --preload @hyoretsu/profiler/preload app.ts
node --import @hyoretsu/profiler/preload app.js
```
