---
name: hyoretsu-utils
kind: library
summary: "Common TS helpers (clamp, haversine, phone formatting, title case, hex/rgba, time conversion, sleep, range): already in the existing @hyoretsu/utils; reuse before writing one."
use_when: "Need a small common helper. Check @hyoretsu/utils first before writing one."
tags: [utils, helpers, haversine, clamp, phone, capitalize, titlecase, hex, rgba, sleep, range, round, distance, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/utils
---
Functions listed in its README: capitalize, clamp, degreesToRadians, directLink (GDrive), distanceBetweenCoordinates, divmod, fixNumber, formatPhoneNumber (BR/US), haversine/archaversine, hexToHsl, hexToRgba, isEven/isOdd, isPowerOf, JsonFixBigInt, measureText, onlyUnique, random, randomId, range, round, sleep, sum, swap, timeConversion, titleCase, validHex, zeroOrOne. Also `createEnumFromArray` (used for domain error enums).
Check this package before adding a helper, then `es-toolkit` ([[es-toolkit]]) for generic collection helpers.

## Example

```ts
const degreesToRadians = (deg: number) => (deg * Math.PI) / 180;
const haversine = (rad: number) => (1 - Math.cos(rad)) / 2;

/** Great-circle distance between [lat, lon] pairs; result in `radius` units (default Earth, meters). */
export function distanceBetweenCoordinates(
	a: [number, number],
	b: [number, number],
	radius = 6378.137 * 1000,
): number {
	const [lat1, lon1] = a.map(degreesToRadians);
	const [lat2, lon2] = b.map(degreesToRadians);
	const h = haversine(lat2 - lat1) + Math.cos(lat1) * Math.cos(lat2) * haversine(lon2 - lon1);
	return Math.abs(2 * radius * Math.asin(Math.sqrt(h)));
}

/** Like CSS clamp(min, value, max). */
export function clamp(min: number, value: number, max: number): number {
	if (min > max) throw new Error("Min value is greater than max value.");
	return Math.min(Math.max(value, min), max);
}
```
