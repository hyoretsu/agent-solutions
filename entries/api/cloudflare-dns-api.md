---
name: cloudflare-dns-api
kind: api
summary: Cloudflare as single DNS authority: idempotent zones, activation polling, record CRUD, scan, BIND import/export.
use_when: Manage DNS records programmatically or delegate a domain to Cloudflare.
tags: [cloudflare, dns, zona, nameservers, bind, registros, dominio]
status: seen-in-use
checked: 2026-12-01
source: https://developers.cloudflare.com/api/
---
- Env `CLOUDFLARE_API_TOKEN` (Zone Read/Edit + DNS Read/Edit; works without `account.id`). Edit records individually, never replace the whole set. The record scan is asynchronous and incomplete: review it. BIND import capped at 256 KiB. Free zones pending 28 days are removed. Remove DS/DNSSEC records before changing nameservers. Reconcile scripts should be dry-run by default and need an explicit apply flag.

## Example

```ts
const API = "https://api.cloudflare.com/client/v4";
const headers = {
  Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
  "Content-Type": "application/json",
};

async function cf<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, { ...init, headers });
  const body = await res.json();
  if (!body.success) throw new Error(JSON.stringify(body.errors));
  return body.result as T;
}

// Idempotent zone: reuse if it already exists.
export async function ensureZone(name: string) {
  const found = await cf<{ id: string; name_servers: string[] }[]>(`/zones?name=${name}`);
  if (found[0]) return found[0];
  return cf<{ id: string; name_servers: string[] }>("/zones", {
    method: "POST",
    body: JSON.stringify({ name, type: "full" }),
  });
}

// Edit records one by one, never replace the whole set.
export const addRecord = (zoneId: string, type: string, name: string, content: string) =>
  cf(`/zones/${zoneId}/dns_records`, {
    method: "POST",
    body: JSON.stringify({ type, name, content, ttl: 1, proxied: false }),
  });

// Poll until the registrar delegation is detected.
export const triggerActivationCheck = (zoneId: string) =>
  cf(`/zones/${zoneId}/activation_check`, { method: "PUT" });
```
