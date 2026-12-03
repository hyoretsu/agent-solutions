---
name: better-auth
kind: framework
summary: Better Auth, framework-agnostic TypeScript authentication (email/password, OAuth, sessions, 2FA, RBAC).
use_when: Add login, sessions, OAuth or role handling to a TypeScript app instead of rolling auth by hand.
tags: [auth, authentication, login, session, oauth, 2fa, rbac, better-auth]
status: seen-in-use
checked: 2026-12-01
source: https://www.better-auth.com
---
Used on both backend and frontend (`authClient`) in the projects that adopted it. Do not treat a rate-limited (429) `getSession()` as "logged out" in auth guards. A global skill `better-auth` holds the detailed API.
More facts: version 1.6.x with a custom Prisma 8 adapter, [[redis-cache-generation]] secondary storage, React Email reset mails and Tauri origins trusted. Roles `user`/`admin`; signup cannot set a role and the first admin is promoted by a manual DB update. Cross-subdomain cookies: cookie domain computed from `WEB_URL` (first entry; handles `.com` and `.com.br`), disabled on localhost, `basePath` `/auth`, argon2id, `crypto.randomUUID` ids. Extensions need `EXTENSION_ORIGINS` ([[extension-cookie-session-queue]]).
Tauri webviews call the API cross-site, so in production use `advanced.defaultCookieAttributes = { sameSite: "none", secure: true }`; with the default Lax cookies sign-in appears to succeed but the session read comes back empty. A phone-number OTP plugin can reuse a swappable SMS/WhatsApp provider ([[twilio-sms-fetch]]).

## Example

```ts
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { magicLink } from "better-auth/plugins";
import { prisma } from "./prisma";
import { sendMail } from "./mail";

export const auth = betterAuth({
	advanced: {
		defaultCookieAttributes: process.env.NODE_ENV === "production" ? { sameSite: "none", secure: true } : undefined,
	},
	basePath: "/auth",
	database: prismaAdapter(prisma, { provider: "postgresql" }),
	emailAndPassword: {
		enabled: true,
		minPasswordLength: 6,
		password: {
			hash: password => Bun.password.hash(password, { algorithm: "argon2id" }),
			verify: ({ hash, password }) => Bun.password.verify(password, hash, "argon2id"),
		},
		resetPasswordTokenExpiresIn: 60 * 60 * 24 * 7,
		sendResetPassword: async ({ url, user }) => {
			await sendMail(user.email, "Reset your password", url);
		},
	},
	plugins: [
		magicLink({
			expiresIn: 30 * 60,
			sendMagicLink: async ({ email, token }) => {
				await sendMail(email, "Your sign-in link", `${process.env.WEB_URL}/magic?token=${token}`);
			},
		}),
	],
});
```
