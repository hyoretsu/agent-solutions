---
name: numerical-methods
kind: library
summary: "numerical-methods: the user's numerical-analysis library (built while studying Computer Science at UFPB)."
use_when: Need root finding, interpolation, integration or other classic numerical methods in TypeScript.
tags: [math, numerical, methods, calculo, interpolation, integration, roots]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/numerical-methods
---
- v0.13.7, ESM + CJS; deps `mathjs ^11`, `@hyoretsu/utils`. README is one line; docs are the TypeScript types. Functions are strings in `x` evaluated with mathjs; most return `{ result, details }` (per-iteration details).
- Root finding: `bisection`, `falsePosition`, `secant` (`{func, interval, precision, options?}`), `newtonRaphson` (`{func, initialX, precision}`, uses mathjs `derivative`); options `{bail, conditionsWhitelist, maxIterations, origFunc, relativeError}`. Optimization: `minMaxBisection({func, interval, target: "min"|"max", precision})`.
- Interpolation: `lagrangeInterpolation`, `vandermondeInterpolation`, `newtonInterpolation` (`{x[], y[], targetX?}` returns the polynomial string; Newton adds divided differences). Integration: `trapezoidalRule`, `simpsonRule13` (`{func, pointN, x:[a,b]}` returns value + error estimate).
- Linear systems: `gaussianElimination`, `gaussJacobi`, `gaussSeidel` (with `spectralRadius`), `doolittleLuDecomposition`, `luComposition`. No ODE solvers. Index also exports `categorizedMethods`, `allMethods`, `paramsList` (meant for UI generation).

## Example

```ts
import { evaluate } from "mathjs";

// Bisection on a string function of x; returns the root estimate and per-iteration details.
export function bisection({ func, interval: [a, b], precision = 1e-5 }: {
	func: string;
	interval: [number, number];
	precision?: number;
}) {
	const details: { iteration: number; x: number; interval: [number, number] }[] = [];
	let iteration = 0;

	while (true) {
		const mid = (a + b) / 2;
		const midResult = evaluate(func, { x: mid });
		details.push({ iteration, x: mid, interval: [a, b] });

		if (Math.abs(b - a) < precision || Math.abs(midResult) < precision) {
			return { result: { x: mid, iterations: iteration + 1 }, details };
		}

		if (Math.sign(midResult) === Math.sign(evaluate(func, { x: a }))) a = mid;
		else b = mid;
		iteration += 1;
	}
}

// bisection({ func: "x^3 - x - 2", interval: [1, 2], precision: 1e-6 }).result.x // ~1.5214
```
