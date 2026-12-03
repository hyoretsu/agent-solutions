---
name: google-drive-appdata
kind: api
summary: Google Drive hidden appDataFolder used as per-user JSON sync storage.
use_when: Give an offline-first app free per-user cloud backup/sync with no backend storage.
tags: [google-drive, appdata, sync, backup, sincronizar, nuvem, offline-first, oauth]
status: seen-in-use
checked: 2026-12-01
source: https://developers.google.com/drive/api/guides/appdata
---
- Only the `drive.appdata` scope. Direct `fetch` to `www.googleapis.com/drive/v3/files` and `/upload/drive/v3/files?uploadType=multipart` (hand-built multipart body); find the snapshot file by name, then PATCH or POST.
- Token comes from the Better Auth Google provider (`accessType: "offline"`, `prompt: "consent"`; env `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`); the frontend calls `authClient.getAccessToken({ providerId: "google" })`.
- Merge is pure last-write-wins per row id on `updated_at`, with tombstones (`deleted_at`). Sync on mount, on focus and every 5 min, best-effort with a re-entrancy guard.
- Gotcha: whole snapshots, no per-row diff, no conflict UI. Pairs with [[offline-first-sqlite-dual-executor]].

## Example

```ts
const FILE = "sync.json";
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

async function findFile(token: string) {
  const q = encodeURIComponent(`name='${FILE}'`);
  const r = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)`,
    { headers: auth(token) },
  ).then(r => r.json());
  return r.files?.[0]?.id as string | undefined;
}

export async function pushSnapshot(token: string, snapshot: unknown) {
  const id = await findFile(token);
  const boundary = "b" + Math.random().toString(16).slice(2);
  const meta = id ? {} : { name: FILE, parents: ["appDataFolder"] };
  const body =
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(snapshot)}\r\n` +
    `--${boundary}--`;
  const url = id
    ? `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=multipart`
    : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
  await fetch(url, {
    method: id ? "PATCH" : "POST",
    headers: { ...auth(token), "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });
}

export async function pullSnapshot(token: string) {
  const id = await findFile(token);
  if (!id) return null;
  return fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, {
    headers: auth(token),
  }).then(r => r.json());
}

// Last-write-wins per row with tombstones.
export const pick = (a: any, b: any) => (b.updated_at > a.updated_at ? b : a);
```
