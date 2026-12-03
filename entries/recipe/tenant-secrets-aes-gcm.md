---
name: tenant-secrets-aes-gcm
kind: recipe
summary: Encrypt per-tenant integration secrets at rest with AES-256-GCM and authenticate machines by scoped tokens.
use_when: Store API tokens and webhook secrets per tenant safely and give each integration scoped access.
tags: [criptografia, segredos, aes-gcm, multi-tenant, token, escopos, rotacao]
status: seen-in-use
checked: 2026-12-01
source: https://nodejs.org/api/crypto.html#cryptocreatecipherivalgorithm-key-iv-options
---
- Secrets (inbound token, webhook secret, provider token) are AES-256-GCM encrypted in the database; each integration has per-operation scopes (e.g. `links:read`, `payments:create`); machine auth through an `x-access-token` header.
- Signed links use HMAC-SHA256 with a secret of at least 32 chars and a `*_PREVIOUS` secret to rotate without breaking old links.

Wire format : `v1:iv:tag:ciphertext` in hex (12-byte IV, 32-byte hex key validated by regex, env `PLATFORM_CONFIG_ENCRYPTION_KEY`) so the algorithm can rotate; tokens at rest are stored as SHA-256 (`hashPlatformToken`). Variant `v2:<version>` derives the key with HKDF from versioned app secrets (`BETTER_AUTH_SECRETS=id:secret,...`; secrets at least 32 chars, duplicate ids rejected) and a dedicated 64-hex key var as alternative.

## Example

```ts
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function key(): Buffer {
	const raw = process.env.PLATFORM_CONFIG_ENCRYPTION_KEY;
	if (!raw || !/^[a-f0-9]{64}$/i.test(raw)) throw new Error("PLATFORM_CONFIG_ENCRYPTION_KEY must be 32 bytes in hex");
	return Buffer.from(raw, "hex");
}

export function encryptSecret(value: string): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", key(), iv);
	const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
	return ["v1", iv.toString("hex"), cipher.getAuthTag().toString("hex"), encrypted.toString("hex")].join(":");
}

export function decryptSecret(value: string): string {
	const [version, iv, tag, data] = value.split(":");
	if (version !== "v1" || !iv || !tag || data === undefined) throw new Error("Invalid stored secret");
	const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "hex"));
	decipher.setAuthTag(Buffer.from(tag, "hex"));
	return Buffer.concat([decipher.update(Buffer.from(data, "hex")), decipher.final()]).toString("utf8");
}

// Machine tokens are stored only as SHA-256 and compared by hash.
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
```
