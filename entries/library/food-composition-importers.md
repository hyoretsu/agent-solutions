---
name: food-composition-importers
kind: library
summary: Idempotent importers for USDA, TACO and Open Food Facts datasets into Postgres.
use_when: Load a Brazilian or US food-composition dataset (calories, macros, micronutrients).
tags: [taco, usda, nutricao, tabela-nutricional, alimentos, importer, dataset, food]
status: seen-in-use
checked: 2026-12-01
source: original implementation (code not published)
---
- One CLI with a sub-command per dataset (`usda|taco|off <file>`), one parser module each, all emitting a common normalized record.
- Rules: canonical per-100 g unit; reject foods missing kcal/protein/carb/fat or above 1000 kcal or 105 g (protein+carb+fat) per 100 g; unknown values stay null; round to 3 decimals so unit-conversion noise never looks like an upstream change; upsert on (source, sourceId) for idempotency; portions undefined means keep stored ones.
- Licensing: TBCA (USP) excluded because its terms forbid reuse; cite "TACO 4th ed., NEPA/Unicamp". Related: [[open-food-facts-api]].

## Example

```ts
type Source = "off" | "taco" | "usda";

interface ImportedFood {
  source: Source;
  sourceId: string;
  name: string;
  calories: number; // kcal per 100 g
  protein: number;
  carbs: number;
  fat: number;
  nutrients: Record<string, number>;
  license: string;
}

const isAmount = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const round = (v: number) => Math.round(v * 1000) / 1000;
const plausible = (f: ImportedFood) => f.calories <= 1000 && f.protein + f.carbs + f.fat <= 105;

export function normalize(raw: Record<string, unknown>, source: Source): ImportedFood | null {
  const { kcal, prot, carb, lipid } = raw as Record<string, unknown>;
  if (![kcal, prot, carb, lipid].every(isAmount)) return null;
  const food: ImportedFood = {
    source,
    sourceId: String(raw.id),
    name: String(raw.name),
    calories: round(kcal as number),
    protein: round(prot as number),
    carbs: round(carb as number),
    fat: round(lipid as number),
    nutrients: {},
    license: "see dataset terms",
  };
  return plausible(food) ? food : null;
}

// Idempotent load (Postgres): INSERT ... ON CONFLICT (source, source_id) DO UPDATE SET ...
// Usage: bun run foods:import <usda|taco|off> <file>
```
