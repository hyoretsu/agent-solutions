# @hyoretsu/agent-solutions

A searchable catalogue of reusable solutions for coding agents and developers: public APIs, backend providers,
libraries, frameworks and recipes. Every entry states when to use it, its limits and gotchas, and ends with a
sanitized, self-contained code example.

## Install and query

```sh
bunx @hyoretsu/agent-solutions search webhook hmac     # or: npx @hyoretsu/agent-solutions ...
bunx @hyoretsu/agent-solutions show signed-webhook-hmac
bunx @hyoretsu/agent-solutions list recipe
```

Commands: `search <terms...>` (ranked; Portuguese and English tags), `show <name>`, `list [kind] [--full]` (compact table by kind; `--full` for the long format),
`index` (rebuild `INDEX.md`), `validate`, `check-public` (validate + no local paths/secrets + every entry has an
`## Example`). Set `AGENT_SOLUTIONS_DIR` to point the CLI at another checkout of the catalogue.

## Using it from an agent

Add to your `AGENTS.md`: before writing an API client, provider, util or choosing a library, run
`bunx @hyoretsu/agent-solutions search <terms>`, reuse a match, and say which entry you used.

## Layout

`entries/<kind>/<name>.md`, where `kind` is one of `api`, `provider`, `library`, `framework`, `recipe`. A `recipe` is a reusable pattern or infra/workflow setup (CD pipeline, offline sync, compose layout) rather than a package.
The file name equals the `name` field (kebab-case).

## Entry format

```
---
name: viacep
kind: api            # api | provider | library | framework | recipe
summary: One line: what it is.
use_when: One line: the problem it solves, phrased as the need ("resolve a CEP into an address").
tags: [cep, address, brazil, cep, endereco]
status: verified     # verified (exercised by hand) | seen-in-use (taken from a project's code) | unverified
checked: 2026-11-30  # last date status was confirmed
source: https://...  # public docs/repo URL, or "original implementation (code not published)"
---
Body: how to use it, limits, gotchas, a measured result if any, then a final `## Example` section with one self-contained, sanitized code block (the mechanism ported so it can be implemented without the original code). Facts only.
```

## Rules for agents

- **Consult before building.** Before writing a client for an external service, a util, a provider, a hook, a
  component or choosing a library/framework, run `search`. Reuse a `verified`/`seen-in-use` entry over inventing
  or picking a new dependency, unless the entry's limits rule it out.
- **Treat `checked` as a date, not a guarantee.** APIs change and rate limits apply. If an entry is old or
  `unverified`, confirm it with one read-only request or the package source before relying on it.
- **Record what you learn.** After you verify an API/library by hand, discover a limit, or find that an entry is wrong,
  update that entry (or add one) in the same task and rerun `index`. Delete entries proven wrong.
- **One entry per solution.** Group provider drivers inside their provider entry. Link related entries with `[[name]]`.
- **Public by design.** This repository is published: no local paths, no `used_in`, no secrets, customer data or
  private hostnames. Examples are ported and generic. Run `agent-solutions check-public` before every commit/push. Do not send project/user details to the services listed here;
  use generic client identifiers.
- Local-boundary rules still apply: an entry never authorises calling a mutating endpoint or crossing the local
  boundary defined in `AGENTS.md`.
