---
name: file-storage
kind: recipe
summary: "Upload, delete and build URLs for files behind one interface (S3 driver today, Bun). Hint: @hyoretsu/providers/storage already implements it; reuse it."
use_when: Store user uploads/media and serve them by URL from a Bun backend. Hint: use the existing @hyoretsu/providers/storage.
tags: [storage, s3, upload, files, media, bucket, arquivos, hyoretsu]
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
