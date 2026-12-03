---
name: component-fixture-playwright
kind: recipe
summary: Each Playwright spec mounts one real component from a tiny HTML/TSX page served by Vite, with stubbed data layer.
use_when: Real-browser tests of overlays, scroll, toasts or masks without a backend or Storybook.
tags: [playwright, component-testing, fixtures, vite, radix]
status: seen-in-use
checked: 2026-12-01
source: https://playwright.dev/docs/test-configuration
---
- A fixture is a minimal `*.html` page (`<div id="root">` + a module script) and a `*Fixture.tsx` that mounts the real component and exposes handles on `window` for the spec. Runs against real CSS and Radix portals; data-layer stubs are assigned directly (e.g. `service.accounts.getAll = async () => ...`) and store state set before render. One Playwright config per feature, each starting Vite on its own strict port via `webServer`, with desktop and mobile device projects and `workers: 1`.

## Example

```ts
// playwright.toasts.config.ts
import { defineConfig, devices } from "@playwright/test";

const port = 55561;
export default defineConfig({
	testDir: "./tests/browser",
	testMatch: "toasts.spec.ts",
	workers: 1,
	projects: [
		{ name: "desktop", use: { ...devices["Desktop Chrome"] } },
		{ name: "mobile", use: { ...devices["Pixel 7"] } },
	],
	use: { baseURL: `http://127.0.0.1:${port}`, headless: !process.env.DISPLAY },
	webServer: {
		command: `bunx vite --host 127.0.0.1 --port ${port} --strictPort`,
		url: `http://127.0.0.1:${port}/tests/browser/fixtures/toasts.html`,
		reuseExistingServer: false,
	},
});

// tests/browser/fixtures/ToastFixture.tsx
//   import { createRoot } from "react-dom/client";
//   import { Toaster } from "@/components/ui/Sonner";
//   import { toast } from "@/lib/toast";
//   (window as any).notifications = toast;
//   createRoot(document.getElementById("root")!).render(<Toaster richColors />);

// tests/browser/toasts.spec.ts
//   test("shows a toast", async ({ page }) => {
//     await page.goto("/tests/browser/fixtures/toasts.html");
//     await page.evaluate(() => (window as any).notifications.success("Saved"));
//     await expect(page.getByText("Saved")).toBeVisible();
//   });
```
