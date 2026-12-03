---
name: postgresjs-session-auth
kind: recipe
summary: Minimal Next.js auth without ORM or NextAuth: postgres.js, DB sessions with hashed tokens, bcryptjs, validated local uploads.
use_when: A tiny app with one admin, server actions and local-disk uploads.
tags: [postgres.js, sessao, cookie, bcryptjs, nextjs, server-actions, upload]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Cookie holds a random token (7-day TTL); the `sessions` table stores its sha256. Uploads: size cap 5 MB, magic-byte check for PNG/JPEG/WebP, UUID filenames under `UPLOAD_DIR`, served by a `/media` route. postgres.js singleton `max: 5`. Dockerfile: oven/bun multi-stage, builds with a dummy `DATABASE_URL`, entrypoint fixes volume permissions. Includes a Playwright smoke test.

## Example

```ts
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!, { max: 5 });
const COOKIE = "session";
const MAX_AGE = 60 * 60 * 24 * 7;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string) {
	const token = randomBytes(32).toString("base64url");
	await sql`INSERT INTO sessions (token_hash, user_id, expires_at)
		VALUES (${hashToken(token)}, ${userId}, now() + interval '7 days')`;
	(await cookies()).set(COOKIE, token, {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax",
		path: "/",
		maxAge: MAX_AGE,
	});
}

export async function currentUser() {
	const token = (await cookies()).get(COOKIE)?.value;
	if (!token) return null;
	const rows = await sql<{ id: string; email: string }[]>`
		SELECT users.id, users.email FROM sessions
		JOIN users ON users.id = sessions.user_id
		WHERE sessions.token_hash = ${hashToken(token)} AND sessions.expires_at > now()
		LIMIT 1`;
	return rows[0] ?? null;
}

export async function destroySession() {
	const store = await cookies();
	const token = store.get(COOKIE)?.value;
	if (token) await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
	store.delete(COOKIE);
}
```
