# The partner API (NestJS) as a container.
# Build from this folder (partner-api), because the API also reads docs/openapi.json.
#
#   docker build -t evp-partner-api .
#   docker run -p 3000:3000 -e DATABASE_URL=postgres://... evp-partner-api
#
# Or run it with its own Postgres: docker compose up (see docker-compose.yml).

# ---- Build: compile TypeScript, then keep only the runtime packages ----
FROM node:22-alpine AS build
WORKDIR /app/nest

COPY nest/package.json nest/package-lock.json ./
RUN npm ci

COPY nest/tsconfig.json ./
COPY nest/src ./src
RUN npm run build && npm prune --omit=dev

# ---- Run ----
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app/nest

COPY --from=build /app/nest/node_modules ./node_modules
COPY --from=build /app/nest/dist ./dist
COPY nest/package.json ./
COPY nest/scripts ./scripts
COPY docs/openapi.json /app/docs/openapi.json

USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/v1/openapi.json > /dev/null || exit 1

CMD ["node", "dist/main.js"]
