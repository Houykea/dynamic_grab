# The whole product in one image: driver app, partner portal, server and partner API.
# Start it with docker compose (see README.md); it needs a Postgres database.

FROM node:22-slim AS build
WORKDIR /site
COPY partner/package.json partner/package-lock.json ./partner/
COPY mobile/package.json mobile/package-lock.json ./mobile/
COPY backend/api/package.json backend/api/package-lock.json ./backend/api/
RUN (cd partner && npm ci --no-audit --no-fund) \
 && (cd mobile && npm ci --no-audit --no-fund) \
 && (cd backend/api && npm ci --no-audit --no-fund)
COPY . .
RUN (cd partner && npm run build) \
 && (cd mobile && npm run build) \
 && (cd backend/api && npm run build && npm prune --omit=dev)

FROM node:22-slim
ENV NODE_ENV=production PORT=8080 SECRET_FILE=/data/secret
WORKDIR /site
COPY --from=build /site/backend ./backend
COPY --from=build /site/partner/dist ./partner/dist
COPY --from=build /site/mobile/dist ./mobile/dist
RUN mkdir /data && chown node:node /data
USER node
EXPOSE 8080
CMD ["node", "backend/server/server.mjs"]
