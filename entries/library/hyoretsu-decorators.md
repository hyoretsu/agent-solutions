---
name: hyoretsu-decorators
kind: library
summary: "Nest.js DTO validation/transform decorators (optional/required query fields, multipart, array/boolean transforms): already in the existing @hyoretsu/decorators."
use_when: Nest.js DTOs needing optional/required query fields, multipart handling or array/boolean transforms. Check this first.
tags: [decorators, nestjs, nest, dto, class-validator, class-transformer, multipart, hyoretsu]
status: seen-in-use
checked: 2026-12-01
source: https://github.com/hyoretsu/npm-packages/tree/main/packages/decorators
---
Decorators: `isOptional` (class-validator `ValidateIf`), `queryRequired` (param decorator, throws `BadRequestException`), `multipart` (Nest + `@fastify/multipart`: validates the form with class-validator and uploads files with `@aws-sdk/client-s3`), `TransformToArray`/`TransformToBoolean` (class-transformer). Peers: `@nestjs/common`, `@fastify/multipart`. Not for Elysia projects (they use TypeBox DTOs).

## Example

```ts
import { BadRequestException, createParamDecorator, type ExecutionContext } from "@nestjs/common";
import { Transform } from "class-transformer";
import { ValidateIf } from "class-validator";

// Skips validation when the value is null, undefined or "".
export const IsOptional = () => ValidateIf((_obj, value) => value !== null && value !== undefined && value !== "");

// Param decorator: @QueryRequired("id") id: string
export const QueryRequired = createParamDecorator((key: string, ctx: ExecutionContext) => {
	const value = ctx.switchToHttp().getRequest().query[key];
	if (value === undefined) throw new BadRequestException(`Missing required query param: '${key}'`);
	return value;
});

// "a, b,c" -> ["a", "b", "c"]
export const TransformToArray = () =>
	Transform(({ value }) => {
		if (!value) return undefined;
		if (Array.isArray(value)) return value;
		return value.split(",").map((item: string) => item.trim()).filter(Boolean);
	});

// Query strings arrive as "true"/"false".
export const TransformToBoolean = () => Transform(({ value }) => value === "true");
```
