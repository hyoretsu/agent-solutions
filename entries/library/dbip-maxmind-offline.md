---
name: dbip-maxmind-offline
kind: library
summary: Offline IP geolocation and datacenter/bot ASN detection with DB-IP Lite .mmdb files via the maxmind package.
use_when: Free IP-to-location or bot filtering with no per-request API cost.
tags: [geoip, maxmind, dbip, mmdb, asn, bot, geolocalizacao]
status: seen-in-use
checked: 2026-12-01
source: https://db-ip.com/db/lite.php
---
- DB-IP City Lite and ASN Lite (CC BY 4.0, attribution required) as `.mmdb` files downloaded by a script at install/Docker build time; a monthly CD cron rebuilds the image for the new database. Degrades gracefully when files are missing. Combine with a user-agent check for bot filtering.

## Example

```ts
import { readFileSync, existsSync } from "node:fs";
import maxmind, { type CityResponse, type AsnResponse, type Reader } from "maxmind";

let city: Reader<CityResponse> | null = null;
let asn: Reader<AsnResponse> | null = null;

export async function initGeo(dir = process.env.GEO_DIR ?? "./geo") {
	if (existsSync(`${dir}/dbip-city-lite.mmdb`)) city = new maxmind.Reader(readFileSync(`${dir}/dbip-city-lite.mmdb`));
	if (existsSync(`${dir}/dbip-asn-lite.mmdb`)) asn = new maxmind.Reader(readFileSync(`${dir}/dbip-asn-lite.mmdb`));
}

// Autonomous system numbers of clouds / crawlers to ignore (example values).
const BOT_ASNS = new Set([16509, 14618, 15169, 8075]);

export function lookup(ip: string) {
	const c = city?.get(ip);
	const a = asn?.get(ip);
	return {
		country: c?.country?.iso_code ?? null,
		region: c?.subdivisions?.[0]?.iso_code ?? null,
		city: c?.city?.names?.en ?? null,
		asn: a?.autonomous_system_number ?? null,
		isBotNetwork: a ? BOT_ASNS.has(a.autonomous_system_number ?? 0) : false,
	};
}
```
