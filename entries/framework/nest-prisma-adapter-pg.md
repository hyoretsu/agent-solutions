---
name: nest-prisma-adapter-pg
kind: framework
summary: NestJS 10/11 backend with Prisma 7 + @prisma/adapter-pg, passport-jwt, Swagger, guards and global exception filter.
use_when: Scaffold a Nest API quickly with a proven skeleton.
tags: [nest, nestjs, prisma, postgres, jwt, swagger, passport, guard, rbac, pgbouncer]
status: seen-in-use
checked: 2026-12-01
source: https://docs.nestjs.com
---
- Bootstrap: `ValidationPipe`, Swagger at `/api` with bearer auth (`ENABLE_SWAGGER`, `ENABLE_CORS` flags), global exception filter, body limit, `request-ip`, passport-jwt/local, `@nestjs/schedule`, optional `@nestjs/throttler`/helmet.
- Guards: role and granular permission decorators; tenancy by an `@OrganizationId()` param decorator.
- `prisma.config.ts` with fallback DB URLs so `prisma generate` works in Docker without env; `DIRECT_URL` falls back to `DATABASE_URL`; custom client output (copy it into `dist`); PgBouncer in production (`DATABASE_URL` via pooler, `DIRECT_URL` direct).
- Dockerfile: multi-stage node:20-slim, `prisma generate` before build, `openssl` installed, sharp installed with `--os=linux --cpu=x64`; a one-shot migrate service gates the API (`service_completed_successfully`), migrations backward compatible.
- Avoid `redis KEYS` pattern deletes at scale (use SCAN); use real crypto (AES-GCM), not ad-hoc ciphers.

## Example

```ts
// prisma.service.ts
import { Injectable, OnModuleInit } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  constructor() {
    super({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  }
  onModuleInit() {
    return this.$connect();
  }
}

// main.ts
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  if (process.env.ENABLE_CORS === "true") app.enableCors();
  if (process.env.ENABLE_SWAGGER === "true") {
    const doc = new DocumentBuilder().setTitle("API").addBearerAuth().build();
    SwaggerModule.setup("api", app, SwaggerModule.createDocument(app, doc));
  }
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
```
