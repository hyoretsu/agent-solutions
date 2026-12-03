---
name: contabo-api
kind: api
summary: Contabo VPS/VDS/Storage API: OAuth token and instance create/cancel/list.
use_when: Provision or cancel Contabo servers from code.
tags: [contabo, vps, vds, hosting, provisionar, instancia, cloud]
status: seen-in-use
checked: 2026-12-01
source: https://api.contabo.com
---
- Token: OpenID password grant at `auth.contabo.com`; cached `ky.extend` client to `api.contabo.com/v1` with a fresh `X-Request-Id` UUID per call; reset the cache if token creation fails. Env `CONTABO_CLIENT_ID`, `CONTABO_USERNAME` (+ secret and password).
- `POST /v1/compute/instances` takes a product id (Cloud VPS SSD V153-V158, NVMe V159-V164, VDS V8-V16, Storage V93-V105); regions `EU`, `US-east`, `SIN`, `JPN`, `IND`, `UK`, `AUS`; add-ons `backup`, `privateNetworking`, `additionalIps`. Listing paginates (a failed page invalidates the result). No billing/balance endpoint. Cancellation is scheduled on Contabo's side.

## Example

```ts
import ky from "ky";
import { randomUUID } from "node:crypto";

let client: typeof ky | null = null;

async function getClient() {
  if (client) return client;
  try {
    const { access_token } = await ky
      .post("https://auth.contabo.com/auth/realms/contabo/protocol/openid-connect/token", {
        body: new URLSearchParams({
          client_id: process.env.CONTABO_CLIENT_ID!,
          client_secret: process.env.CONTABO_CLIENT_SECRET!,
          username: process.env.CONTABO_USERNAME!,
          password: process.env.CONTABO_PASSWORD!,
          grant_type: "password",
        }),
      })
      .json<{ access_token: string }>();

    client = ky.extend({
      prefixUrl: "https://api.contabo.com/v1",
      headers: { Authorization: `Bearer ${access_token}` },
      hooks: { beforeRequest: [req => req.headers.set("x-request-id", randomUUID())] },
    });
    return client;
  } catch (err) {
    client = null; // reset cache when token creation fails
    throw err;
  }
}

export async function createInstance(productId: string, region: string, imageId: string) {
  const api = await getClient();
  return api.post("compute/instances", { json: { productId, region, imageId, period: 1 } }).json();
}
```
