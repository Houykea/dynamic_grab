# The whole product in one image: driver app, partner portal, server and partner API.
# Start it with docker compose (see README.md); it needs a Postgres database.

FROM node:22-slim AS build
WORKDIR /site
COPY frontend/partner-web-portal/package.json frontend/partner-web-portal/package-lock.json ./frontend/partner-web-portal/
COPY frontend/driver-mobile-app/package.json frontend/driver-mobile-app/package-lock.json ./frontend/driver-mobile-app/
COPY backend/api/package.json backend/api/package-lock.json ./backend/api/
RUN (cd frontend/partner-web-portal && npm ci --no-audit --no-fund) \
 && (cd frontend/driver-mobile-app && npm ci --no-audit --no-fund) \
 && (cd backend/api && npm ci --no-audit --no-fund)
COPY . .
RUN (cd frontend/partner-web-portal && npm run build) \
 && (cd frontend/driver-mobile-app && npm run build) \
 && (cd backend/api && npm run build && npm prune --omit=dev)

FROM node:22-slim
ENV NODE_ENV=production PORT=8080 SECRET_FILE=/data/secret
WORKDIR /site
COPY --from=build /site/backend ./backend
COPY --from=build /site/frontend/partner-web-portal/dist ./frontend/partner-web-portal/dist
COPY --from=build /site/frontend/driver-mobile-app/dist ./frontend/driver-mobile-app/dist
RUN mkdir /data && chown node:node /data
USER node
EXPOSE 8080
CMD ["node", "backend/server/server.mjs"]
