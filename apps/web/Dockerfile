# syntax=docker/dockerfile:1
# Build context is the repo root (npm workspaces share one package-lock.json):
#   docker build -f apps/web/Dockerfile -t pointvault-web .

ARG NODE_IMAGE=node:24.22.3-alpine

# ---- deps: the web app's and the shared package's dependencies, cached until a manifest changes
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci -w apps/web -w packages/shared

# ---- build: `next build` with output: 'standalone' traces the files the server needs into .next/standalone
FROM deps AS build
ENV NEXT_TELEMETRY_DISABLED=1
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN npm run build -w apps/web

# ---- runtime: the standalone server plus the static assets it doesn't copy by itself
FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3001 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3001

HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/web/server.js"]
