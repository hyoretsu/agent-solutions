---
name: nextauth-v5-credentials
kind: framework
summary: NextAuth v5 (beta) with a Credentials provider that logs in against an existing JWT API.
use_when: Next.js app that authenticates against a separate backend.
tags: [next-auth, nextauth, credentials, middleware, jwt, nextjs]
status: seen-in-use
checked: 2026-12-01
source: https://authjs.dev/getting-started/authentication/credentials
---
- `next-auth ^5.0.0-beta.18` with Next 16/React 19: `authorize` calls the API, cookie/token helpers live in a services layer, and a route middleware protects pages. Always read secrets from env, with no hard-coded fallback. Alternative: [[better-auth]].

## Example

```ts
// auth.ts
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

export const { auth, handlers, signIn, signOut } = NextAuth({
	session: { strategy: "jwt" },
	pages: { signIn: "/login" },
	providers: [
		Credentials({
			credentials: { email: {}, password: {} },
			async authorize(credentials) {
				const res = await fetch(`${process.env.API_URL}/auth/login`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(credentials),
				});
				if (!res.ok) return null;
				const { user, token } = await res.json();
				return { id: user.id, name: user.name, email: user.email, apiToken: token };
			},
		}),
	],
	callbacks: {
		jwt: ({ token, user }) => (user ? { ...token, apiToken: (user as { apiToken: string }).apiToken } : token),
		session: ({ session, token }) => ({ ...session, apiToken: token.apiToken as string }),
	},
});

// app/api/auth/[...nextauth]/route.ts:  export const { GET, POST } = handlers;
// middleware.ts:                        export { auth as middleware } from "./auth";
```
