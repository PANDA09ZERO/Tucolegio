FROM node:24-trixie-slim AS build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --include=dev
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build

FROM node:24-trixie-slim AS runtime
ENV NODE_ENV=production
# trixie trae el cliente 17, la misma versión mayor que Supabase.
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client-17 && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/backend/dist ./dist
COPY backend/scripts ./scripts
COPY database /app/database
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
