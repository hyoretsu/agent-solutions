---
name: namecheap-api
kind: api
summary: Namecheap XML API: domain search, register, renew, lock and custom nameservers.
use_when: Register or renew domains and point their nameservers.
tags: [namecheap, registrador, dominio, registro, renovacao, nameservers, xml]
status: seen-in-use
checked: 2026-12-01
source: https://www.namecheap.com/support/api/intro/
---
- Env `NAMECHEAP_API_KEY`, `NAMECHEAP_API_USER`, `PUBLIC_IP` (sent as `ClientIp`). The outbound IP must be allowlisted or the API returns error 1011150. A sandbox endpoint exists. Worth alerting when the account balance gets low. Pair with [[cloudflare-dns-api]] for nameserver delegation.

## Example

```ts
const BASE = "https://api.namecheap.com/xml.response"; // sandbox: api.sandbox.namecheap.com

export async function nc(command: string, params: Record<string, string> = {}) {
  const qs = new URLSearchParams({
    ApiUser: process.env.NAMECHEAP_API_USER!,
    ApiKey: process.env.NAMECHEAP_API_KEY!,
    UserName: process.env.NAMECHEAP_API_USER!,
    ClientIp: process.env.PUBLIC_IP!, // must be allowlisted
    Command: command,
    ...params,
  });
  const xml = await fetch(`${BASE}?${qs}`).then(r => r.text());
  if (/Status="ERROR"/.test(xml)) throw new Error(xml.match(/<Error[^>]*>([^<]*)/)?.[1]);
  return xml; // parse with an XML parser
}

// nc("namecheap.domains.check", { DomainList: "example.com" });
// nc("namecheap.domains.dns.setCustom", { SLD: "example", TLD: "com", Nameservers: "a.ns.cloudflare.com,b.ns.cloudflare.com" });
```
