import type { Options } from "tsup";

export const tsup: Options = {
	clean: true,
	entry: ["cli.ts"],
	format: ["esm"],
	outDir: "dist",
	platform: "node",
	target: "node20",
};
