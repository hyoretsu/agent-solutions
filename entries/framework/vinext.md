---
name: vinext
kind: framework
summary: "vinext: run a Next.js App Router style app on Vite with the RSC plugin."
use_when: Use the Next App Router API with the Vite toolchain.
tags: [vinext, nextjs, vite, rsc, app-router]
status: seen-in-use
checked: 2026-12-01
source: https://www.npmjs.com/package/vinext
---
- `vinext` 0.0.x (experimental), `@vitejs/plugin-rsc`, `react-server-dom-webpack`, Vite 8; `next ^16.2` is also listed in the same app, so how both coexist is unverified.

## Example

```json
{
  "scripts": {
    "dev": "vinext dev",
    "build": "vinext build",
    "start": "vinext start"
  },
  "dependencies": {
    "vinext": "^0.0.1",
    "next": "^16.2.0",
    "react": "^19",
    "react-dom": "^19"
  },
  "devDependencies": {
    "vite": "^8",
    "@vitejs/plugin-rsc": "*",
    "react-server-dom-webpack": "*"
  }
}
```

Keep the `app/` directory layout (`layout.tsx`, `page.tsx`) unchanged; check the package README for current CLI commands since the project is experimental.
