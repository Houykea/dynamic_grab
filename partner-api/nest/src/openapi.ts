// Loads the API spec from partner-api/docs/openapi.json for Swagger.

import { readFileSync } from "node:fs";

const file = new URL("../../docs/openapi.json", import.meta.url);

export const openapi = {
  ...JSON.parse(readFileSync(file, "utf8")),
  servers: [{ url: "/", description: "This server" }],
};
