---
name: cloudflare-turnstile
kind: api
summary: Cloudflare Turnstile server-side captcha verification.
use_when: Bot protection on login, signup and forms.
tags: [captcha, turnstile, cloudflare, bot, anti-spam, siteverify]
status: seen-in-use
checked: 2026-12-01
source: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
---
- `POST https://challenges.cloudflare.com/turnstile/v0/siteverify` with the secret (`TURNSTILE_SECRET_KEY`) and the client token.
- Gotcha: a simple implementation may return true when the secret is unset (fail-open): fine for dev, wrong for production. The example fails closed in production.

## Example

```ts
export async function verifyTurnstile(token: string, remoteIp?: string): Promise<boolean> {
	const secret = process.env.TURNSTILE_SECRET_KEY;
	if (!secret) return process.env.NODE_ENV !== "production"; // fail closed in production

	const body = new URLSearchParams({ secret, response: token });
	if (remoteIp) body.set("remoteip", remoteIp);

	const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
		method: "POST",
		headers: { "content-type": "application/x-www-form-urlencoded" },
		body,
	});
	if (!res.ok) return false;

	const json = (await res.json().catch(() => null)) as { success?: boolean } | null;
	return Boolean(json?.success);
}
```
