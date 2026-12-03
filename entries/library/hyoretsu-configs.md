---
name: hyoretsu-configs
kind: library
summary: "Project ESLint/Biome/tsconfig setup: already shared in the existing @hyoretsu/configs; reuse it."
use_when: Bootstrapping lint/TypeScript config the same way as the other projects.
tags: [config, eslint, biome, tsconfig, lint, tooling, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/configs
---
A devDependency of the template and downstream projects. For a new project start from the `ts-monorepo` template instead of wiring it by hand.

## Example

```jsonc
// biome.json
{ "extends": ["@hyoretsu/configs/biome"] }

// tsconfig.json
{ "extends": ["@hyoretsu/configs/ts"], "include": ["src/**/*.ts"] }
```

```ts
// lint-staged.config.mjs
import { lintStagedConfig } from "@hyoretsu/configs/lint-staged";

export default lintStagedConfig();
```

```ts
// commitlint.config.ts
import type { UserConfig } from "@commitlint/types";

export default { extends: ["@hyoretsu/configs/commitlint"] } satisfies UserConfig;
```
