---
name: push-notifications-providers
kind: provider
summary: Web Push (VAPID), FCM v1 and APNs without Firebase SDKs, including Tauri apps.
use_when: Send push notifications to web, Android and iOS from a backend.
tags: [push, notificacao, fcm, apns, vapid, web-push, tauri, android, ios]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/web-push-libs/web-push
---
- Web Push through `web-push` (env `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `WEB_PUSH_SUBJECT`); FCM v1 with a service-account JWT signed by `jose` RS256 exchanged at `https://oauth2.googleapis.com/token` (env `FCM_SERVICE_ACCOUNT_JSON`), then `POST https://fcm.googleapis.com/v1/projects/{project}/messages:send`; APNs over `node:http2` with an ES256 JWT (env `APNS_PRIVATE_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_TOPIC`, `APNS_ENVIRONMENT`; headers `apns-collapse-id` truncated to 64, `apns-push-type: alert`, `apns-topic`; host `api.push.apple.com` or `api.sandbox.push.apple.com`).
- Throw `PushConfigurationMissing` and `PushDestinationExpired` (web 404/410, FCM `UNREGISTERED`, APNs 410) so dead destinations can be pruned. Tauri apps need a push plugin on the native side.
- Web-push hardening: allowlist subscription endpoints by host suffix (FCM, Mozilla, Windows, Apple), require HTTPS, reject credentials in the URL or non-443 ports, check `p256dh` (87-88 chars) and `auth` (22-24 chars) lengths; subscribe under `pg_advisory_xact_lock(hashtextextended(endpoint,0))` with `ON CONFLICT (endpoint)` upsert so a device switching accounts clears old queued deliveries; send with `TTL` 86400 and `timeout` 10000. Delivery rows can be produced by a Postgres trigger and drained with [[db-leased-retry-queue]].

## Example

```ts
import { importPKCS8, SignJWT } from "jose";
import webpush from "web-push";

export class PushDestinationExpired extends Error {}

export async function sendWebPush(
	sub: { endpoint: string; keys: { auth: string; p256dh: string } },
	message: object,
) {
	const publicKey = process.env.WEB_PUSH_PUBLIC_KEY!;
	const privateKey = process.env.WEB_PUSH_PRIVATE_KEY!;
	const subject = process.env.WEB_PUSH_SUBJECT!; // mailto: or https: URL
	try {
		await webpush.sendNotification(sub, JSON.stringify(message), {
			TTL: 3600,
			timeout: 15_000,
			vapidDetails: { publicKey, privateKey, subject },
		});
	} catch (error) {
		if ([404, 410].includes(Number((error as { statusCode?: number }).statusCode)))
			throw new PushDestinationExpired();
		throw error;
	}
}

export async function sendFcm(token: string, title: string, body: string) {
	const account = JSON.parse(process.env.FCM_SERVICE_ACCOUNT_JSON!) as {
		private_key: string;
		client_email: string;
		project_id: string;
	};
	const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
		.setProtectedHeader({ alg: "RS256" })
		.setIssuer(account.client_email)
		.setAudience("https://oauth2.googleapis.com/token")
		.setIssuedAt()
		.setExpirationTime("1h")
		.sign(await importPKCS8(account.private_key, "RS256"));
	const oauth = await fetch("https://oauth2.googleapis.com/token", {
		method: "POST",
		body: new URLSearchParams({ assertion, grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer" }),
	});
	const { access_token } = (await oauth.json()) as { access_token: string };
	const response = await fetch(
		`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(account.project_id)}/messages:send`,
		{
			method: "POST",
			headers: { authorization: `Bearer ${access_token}`, "content-type": "application/json" },
			body: JSON.stringify({ message: { token, notification: { title, body } } }),
		},
	);
	if (!response.ok) throw new Error(`FCM HTTP ${response.status}`);
}
```
