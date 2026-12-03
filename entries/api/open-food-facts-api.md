---
name: open-food-facts-api
kind: api
summary: Open Food Facts product API: nutrition data from a barcode (EAN), no key.
use_when: Look up a packaged product's nutrition/name from its barcode.
tags: [open-food-facts, barcode, ean, nutrition, food, codigo-de-barras, nutricao, alimentos]
status: seen-in-use
checked: 2026-12-01
source: https://openfoodfacts.github.io/openfoodfacts-server/api/
---
- `GET https://world.openfoodfacts.org/api/v2/product/<code>.json`; success is `status === 1` with a `product`.
- Send a custom `User-Agent` (OFF asks clients to identify themselves) and a timeout (`AbortSignal.timeout(5000)`).
- Look in your own DB first and store one imported food on a miss. Never query per keystroke; for bulk use the JSONL dump through [[food-composition-importers]].
- ODbL license: attribution and share-alike. Minerals/vitamins come in grams, so convert.

## Example

```ts
export async function lookupBarcode(code: string) {
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json`, {
    headers: { "User-Agent": "MyApp/1.0 (contact via project page)" },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (data.status !== 1 || !data.product) return null;

  const n = data.product.nutriments ?? {};
  return {
    name: data.product.product_name as string,
    kcalPer100g: n["energy-kcal_100g"] as number | undefined,
    proteinPer100g: n.proteins_100g as number | undefined,
    carbsPer100g: n.carbohydrates_100g as number | undefined,
    fatPer100g: n.fat_100g as number | undefined,
  };
}
```
