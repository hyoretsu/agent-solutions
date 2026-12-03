---
name: sharp-webp-image-variants
kind: recipe
summary: Re-encode uploads to WebP, serve width variants on demand, name files by content hash, sweep orphans.
use_when: Responsive image resizing and CDN-style variants without a third-party service.
tags: [sharp, webp, srcset, imagem, otimizacao, cdn, s3, hash, orfaos]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- Uploads become WebP at most 1600 px, auto-rotated, metadata stripped (quality 82 originals, 78 variants). `GET /media/:file?width=N` snaps N up to a fixed bucket (96-1600) and caches the variant. Filenames are a UUID-shaped SHA-256 of the bytes, so identical uploads dedupe.
- Frontend builds `srcset` URLs (`?width=N Nw`) and falls back to the original on error (CDN base URL from env `VITE_CDN_URL`). Never re-encode assets whose exact bytes matter (PWA icons, logos). Run a periodic sweep to delete unreferenced files; a one-off script can convert legacy uploads to WebP.

## Example

```ts
import { createHash } from "node:crypto";
import sharp from "sharp";

export const VARIANT_WIDTHS = [96, 144, 192, 288, 400, 480, 640, 800, 1024, 1280, 1600] as const;
export const MAX_ORIGINAL_WIDTH = 1600;

/** Requests snap up to the next bucket to bound storage. */
export const snapVariantWidth = (width: number) =>
	VARIANT_WIDTHS.find(bucket => bucket >= width) ?? VARIANT_WIDTHS[VARIANT_WIDTHS.length - 1];

export const variantFilename = (filename: string, width: number) => `${filename.replace(/\.[^.]+$/, "")}-w${width}.webp`;

export async function optimizeOriginal(input: Uint8Array): Promise<Uint8Array> {
	return new Uint8Array(
		await sharp(input).rotate().resize({ width: MAX_ORIGINAL_WIDTH, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer(),
	);
}

export async function resizeToWebp(input: Uint8Array, width: number): Promise<Uint8Array> {
	return new Uint8Array(await sharp(input).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer());
}

/** Deterministic UUID-shaped name (version nibble 5) from the stored bytes, so identical uploads dedupe. */
export function contentFilename(buffer: Uint8Array, extension: string): string {
	const hex = createHash("sha256").update(buffer).digest("hex");
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}.${extension}`;
}
```
