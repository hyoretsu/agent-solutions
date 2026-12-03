---
name: hyoretsu-profiler
kind: library
summary: "@hyoretsu/profiler: continuous CPU profiler for Node.js and Bun with Pyroscope/pprof export and trace-to-profile linking."
use_when: Find CPU hot spots in a running Bun/Node service and ship profiles to Pyroscope or pprof.
tags: [profiler, profiling, cpu, pyroscope, pprof, performance, bun, node, opentelemetry, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/profiler
---
Entry points: `createProfiler`, `startProfiling`, `optionsFromEnv`; subpaths `./preload`, `./opentelemetry`, `./exporters`, `./pprof`. Logs are separate: [[hyoretsu-logging-provider]]. The enki project also has an `observability` package.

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
