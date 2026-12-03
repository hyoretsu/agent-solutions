---
name: app-links-generator
kind: recipe
summary: Generate apple-app-site-association and assetlinks.json from env.
use_when: Universal/app links for a web+native app.
tags: [universal-links, assetlinks, aasa, deep-link, tauri]
status: seen-in-use
checked: 2026-12-01
source: https://developer.apple.com/documentation/xcode/supporting-associated-domains
---
- Build-time script writing `.well-known/apple-app-site-association`, `.well-known/assetlinks.json` into the public dir plus a Tauri config overlay with the `deep-link` plugin (host + path prefix). Env `PUBLIC_WEB_URL`, `APPLE_TEAM_ID`, `ANDROID_SHA256_CERT_FINGERPRINT`, `TAURI_BUNDLE_ID`; without them it prints a notice and exits 0, with `--strict` they are mandatory; HTTPS required. Android package name is the bundle id with `-` replaced by `_`. See [[tauri]].

## Example

```ts
import path from "node:path";

const strict = process.argv.includes("--strict");
const need = (name: string) => {
	const value = process.env[name]?.trim();
	if (!value && strict) throw new Error(`${name} is required for production app links.`);
	return value;
};
const webUrl = need("PUBLIC_WEB_URL");
const teamId = need("APPLE_TEAM_ID");
const fingerprint = need("ANDROID_SHA256_CERT_FINGERPRINT");
const bundleId = process.env.TAURI_BUNDLE_ID?.trim() || "com.example.app";
if (!webUrl || !teamId || !fingerprint) {
	console.info("App links skipped: missing env.");
	process.exit(0);
}
const url = new URL(webUrl);
if (url.protocol !== "https:") throw new Error("PUBLIC_WEB_URL must use HTTPS.");

const dir = path.resolve(import.meta.dir, "../public/.well-known");
await Bun.$`mkdir -p ${dir}`;
await Bun.write(
	path.join(dir, "apple-app-site-association"),
	JSON.stringify({
		applinks: {
			details: [
				{
					appIDs: [`${teamId}.${bundleId}`],
					components: [{ "/": "/auth/verify-email" }, { "/": "/auth/reset-password" }],
				},
			],
		},
	}, null, 2),
);
await Bun.write(
	path.join(dir, "assetlinks.json"),
	JSON.stringify([
		{
			relation: ["delegate_permission/common.handle_all_urls"],
			target: {
				namespace: "android_app",
				package_name: bundleId.replaceAll("-", "_"),
				sha256_cert_fingerprints: [fingerprint],
			},
		},
	], null, 2),
);
await Bun.write(
	path.resolve(import.meta.dir, "../src-tauri/tauri.links.conf.json"),
	JSON.stringify({
		bundle: { iOS: { developmentTeam: teamId } },
		plugins: { "deep-link": { mobile: [{ host: url.host, pathPrefix: ["/auth"] }] } },
	}, null, 2),
);
