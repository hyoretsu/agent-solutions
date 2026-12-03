---
name: hyoretsu-storage-provider
kind: provider
summary: "Upload/delete files and build URLs in S3 (Bun): already solved by the existing @hyoretsu/providers/storage; reuse it."
use_when: Store user uploads/media in an S3 bucket from a Bun backend. Check this existing provider first.
tags: [storage, s3, upload, files, media, bucket, arquivos, provider, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/providers
---
- `storageProviders` / `StorageProvidersEnum` (`s3`). Interface `uploadFile({ buffer, contentType, filename })`, `deleteFile(filename)`, `getUrl(filename, { expiresIn? })`. The driver uses **Bun's built-in `S3Client`** (Bun runtime only, no AWS SDK): credentials/endpoint come from the env Bun reads for S3; `S3_PREFIX` sets a folder inside the bucket.
- `resolveProvider(storageProviders, process.env.STORAGE_DRIVER)` (root export) picks the driver.

## Example

```ts
import { S3Client } from "bun"; // credentials/endpoint/bucket come from the env Bun reads for S3

const client = new S3Client();
const prefix = process.env.S3_PREFIX?.replace(/^\/+|\/+$/g, "");
const key = (filename: string) => (prefix ? `${prefix}/${filename}` : filename);

export const storage = {
	uploadFile: async ({ buffer, contentType, filename }: { buffer: Buffer; contentType: string; filename: string }) => {
		await client.file(key(filename)).write(buffer, { type: contentType });
	},
	deleteFile: async (filename: string) => {
		await client.file(key(filename)).delete();
	},
	getUrl: (filename: string, { expiresIn = 3600 }: { expiresIn?: number } = {}) =>
		client.file(key(filename)).presign({ expiresIn, method: "GET" }),
};
```
