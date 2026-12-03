---
name: uploadthing
kind: library
summary: UploadThing hosted file uploads for Next.js.
use_when: Quick browser file upload with a Next route handler.
tags: [upload, uploadthing, arquivos, next]
status: seen-in-use
checked: 2026-12-01
source: https://docs.uploadthing.com
---
- Next route handler (a `route` file plus a `core` file under an `uploadthing` API path) with `createUploadthing()`; a file route (e.g. `imageUploader: f({ image: { maxFileSize: "4MB", maxFileCount: 3 } })`) with `.middleware` (auth runs before upload; throw to deny) and `.onUploadComplete` (runs on the server). `FileRouter` type exported for the client (`@uploadthing/react`). Gotcha: the sample middleware uses a fake auth stub; wire real auth before use.

## Example

```ts
// core: file router
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";

const f = createUploadthing();

export const ourFileRouter = {
	imageUploader: f({ image: { maxFileSize: "4MB", maxFileCount: 3 } })
		.middleware(async ({ req }) => {
			const user = await getUser(req); // replace with real auth
			if (!user) throw new UploadThingError("Unauthorized");
			return { userId: user.id };
		})
		.onUploadComplete(async ({ metadata, file }) => {
			console.log("upload by", metadata.userId, file.ufsUrl);
			return { uploadedBy: metadata.userId };
		}),
} satisfies FileRouter;
export type OurFileRouter = typeof ourFileRouter;

// route handler: import { createRouteHandler } from "uploadthing/next";
// export const { GET, POST } = createRouteHandler({ router: ourFileRouter });
declare function getUser(req: Request): Promise<{ id: string } | null>;
```
