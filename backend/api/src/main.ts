// Starts the partner API.
//
// Run:  DATABASE_URL=postgres://... npm run dev
// Docs: http://localhost:3000/v1/docs

import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module.js";
import { openapi } from "./openapi.js";

export async function createApp() {
  const app = await NestFactory.create(AppModule, { logger: ["error", "warn"] });

  app.enableCors({
    origin: "*",
    allowedHeaders: ["authorization", "content-type"],
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  });

  // Pretty JSON, easier to read while testing
  app.getHttpAdapter().getInstance().set("json spaces", 2);

  // Public, no key needed: Swagger UI at /v1/docs and the spec at /v1/openapi.json
  SwaggerModule.setup("v1/docs", app, openapi, {
    jsonDocumentUrl: "v1/openapi.json",
    customSiteTitle: "EV Pathway partner API",
  });

  return app;
}

// Start the server when this file is run directly (the tests only import createApp)
if (import.meta.url === `file://${process.argv[1]}`) {
  const app = await createApp();
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`Partner API on http://localhost:${port}/v1/docs`);
}
