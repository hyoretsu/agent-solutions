---
name: ipinfo-lite
kind: api
summary: IPinfo Lite: country for an IP over a Bearer-auth REST call.
use_when: Get a country (and default currency/locale) from an IP at signup without a local database.
tags: [ipinfo, geoip, pais, ip, country, currency]
status: seen-in-use
checked: 2026-12-01
source: https://ipinfo.io/developers/lite-api
---
- `GET https://api.ipinfo.io/lite/{ip}` with `Authorization: Bearer $IPINFO_TOKEN`; errors are swallowed and return null. Paired with `elysia-ip` for the client IP and `country-to-currency`, `i18n-iso-countries`, `react-country-flag` on the frontend. Keyless alternative: [[ip-geolocation-fallback]]; offline alternative: [[dbip-maxmind-offline]].

## Example

```ts
export async function getCountryFromIp(ip: string) {
  try {
    const res = await fetch(`https://api.ipinfo.io/lite/${ip}`, {
      headers: { Authorization: `Bearer ${process.env.IPINFO_TOKEN}` },
    });
    if (!res.ok) return null;
    const data = await res.json(); // { ip, country_code, country, continent_code, ... }
    return (data.country_code as string) ?? null;
  } catch {
    return null; // geolocation is best-effort
  }
}
```
