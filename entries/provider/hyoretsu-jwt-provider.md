---
name: hyoretsu-jwt-provider
kind: provider
summary: "Sign and verify JWTs (jose/jsonwebtoken): already solved by the existing @hyoretsu/providers/jwt; reuse it."
use_when: Issue or verify JSON Web Tokens. Check this existing provider first instead of wiring jose/jsonwebtoken by hand.
tags: [jwt, token, jose, jsonwebtoken, auth, provider, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/providers
---
- `jwtProviders` / `JwtProvidersEnum` (`jose`, `jsonwebtoken`) from `@hyoretsu/providers/jwt`; secret from env `JWT_SECRET`.
- Prefer `jose` (Web Crypto, works on Bun/edge). Install only the chosen driver.
- For app login/session use better-auth ([[better-auth]]) rather than hand-rolled JWTs.

## Example

```ts
import { jwtVerify, SignJWT } from "jose";

const secret = () => new TextEncoder().encode(process.env.JWT_SECRET);

export async function sign({
	subject,
	payload = {},
	alg = "HS256",
	expiresIn = "24h",
}: {
	subject: string;
	payload?: Record<string, unknown>;
	alg?: string;
	expiresIn?: string;
}) {
	return new SignJWT(payload)
		.setProtectedHeader({ alg })
		.setSubject(subject)
		.setIssuedAt()
		.setExpirationTime(expiresIn)
		.sign(secret());
}

export async function verify<T extends object = Record<string, unknown>>(token: string) {
	const { payload } = await jwtVerify(token, secret());
	return payload as T & { exp: number; iat: number; sub: string };
}
```
