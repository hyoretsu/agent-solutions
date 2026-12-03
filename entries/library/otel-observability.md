---
name: otel-observability
kind: library
summary: OpenTelemetry package (Bun AST auto-spans, browser/Tauri SDK) plus a Collector/Tempo/Loki/Prometheus/Grafana stack.
use_when: Full-stack traces, logs and metrics with dashboards for a Bun and React/Tauri app, self-hosted.
tags: [opentelemetry, otel, observabilidade, traces, grafana, loki, tempo, prometheus, web-vitals, tracing]
status: seen-in-use
checked: 2026-12-01
source: https://opentelemetry.io/docs/
---
- Backend SDK is opt-in via `OTEL_EXPORTER_OTLP_ENDPOINT`; frontend via `VITE_OTEL_ENABLED`. Others: `OTEL_CLIENT_VERSIONS`, `OTEL_LOG_LEVEL`, `OTEL_CAPTURE_SUMMARIES`, `OTEL_FUNCTION_MAX_DEPTH` (max 32), `OTEL_FUNCTION_MAX_SPANS` (max 1000), `OTEL_TRACE_URL`. Import the SDK before application modules. Opt out per function with `/* @otel-ignore */`.
- Summaries are sanitized (no SQL params, user ids, exception text). Browsers send traces only through a backend `/telemetry/traces` gateway (64 KiB, 64 spans, 30 batches/min per IP); the Collector stays private. An `x-trace-url` header links a response to its Grafana trace.
- Stack: tail sampling keeps errors, requests over 2 s and 10% of the rest; retention traces 168h, logs 336h, metrics 30d; Grafana :3300, collector :4318; bind-mounted config files need `chmod 644`; 7 provisioned dashboards. The service name is derived in code and must be renamed in code, compose and dashboards.
- Different from [[hyoretsu-profiler]] (CPU) and [[structured-logging-loki-otlp]].
- Health probe sidecar: a static Go probe copied multi-stage into images without curl/wget for compose healthchecks; stack sets `mem_limit`/`cpus`, an `internal: true` network, loopback-only published ports and `${VAR:?}` required passwords.

## Example

```ts
// Minimal opt-in OTLP tracing bootstrap; import this file before any app module.
import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { trace, SpanStatusCode } from "@opentelemetry/api";

const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
if (endpoint) {
	new NodeSDK({
		resource: resourceFromAttributes({ "service.name": "my-service" }),
		traceExporter: new OTLPTraceExporter({ url: `${endpoint}/v1/traces` }),
	}).start();
}

const tracer = trace.getTracer("app");
export async function operation<T>(name: string, fn: () => Promise<T>): Promise<T> {
	return tracer.startActiveSpan(name, async span => {
		try {
			return await fn();
		} catch (error) {
			span.setStatus({ code: SpanStatusCode.ERROR }); // never record exception text or SQL params
			throw error;
		} finally {
			span.end();
		}
	});
}
```
