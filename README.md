# PointVault

[![CI](https://github.com/vitalii-prkh/pointvault/actions/workflows/ci.yml/badge.svg)](https://github.com/vitalii-prkh/pointvault/actions/workflows/ci.yml)

PointVault is a loyalty points wallet API. Members earn points, redeem them for rewards, and generate activity
events such as check-ins and purchases. It is an evidence project for building a production-style backend with
NestJS and TypeScript, PostgreSQL for the double-entry points ledger, MongoDB for activity telemetry, and
deployment to Azure with Docker, GitHub Actions and Application Insights.

> **Status:** Phase 7. An operator console (Next.js) runs next to the API, locally and on Azure.

## Requirements

- Node.js 24 (`nvm use` reads `.nvmrc`)
- A recent npm (`npm install -g npm@latest`). npm 11.5 crashes on install with
  `Cannot read properties of null (reading 'edgesOut')`.
- Docker, for PostgreSQL, MongoDB and the API container

## Quick start

Run the whole stack in containers (API, PostgreSQL, MongoDB; migrations apply automatically):

```bash
npm install
npm run stack:up
```

Or run the API locally in watch mode against the containerised databases:

```bash
npm install
cp apps/api/.env.example apps/api/.env
npm run db:up
npm run db:migrate
npm run dev:api
```

Both use port 3000, so stop one before starting the other (`npm run stack:down`), or set `API_PORT=3002` for
the stack. The operator console runs on port 3001: in the stack, or with `npm run dev:web` next to `dev:api`.

| URL                                     | What                                          |
| --------------------------------------- | --------------------------------------------- |
| http://localhost:3000/docs              | Swagger UI                                    |
| http://localhost:3000/docs/openapi.json | OpenAPI contract                              |
| http://localhost:3000/healthz           | Liveness probe: the process is up             |
| http://localhost:3000/readyz            | Readiness probe: both databases are reachable |
| http://localhost:3001                   | Operator console                              |

## Scripts

Run from the repo root.

| Script                 | What it does                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------- |
| `npm run dev:api`      | Start the API in watch mode                                                        |
| `npm run build`        | Build every workspace                                                              |
| `npm run lint`         | Lint every workspace (oxlint)                                                      |
| `npm test`             | Unit tests (Vitest)                                                                |
| `npm run test:e2e`     | End-to-end tests, app in-process against the test databases. Needs `db:up` first   |
| `npm run test:stack`   | Black-box HTTP tests against the running container stack. Needs `stack:up` first   |
| `npm run db:up`        | Start only PostgreSQL and MongoDB                                                  |
| `npm run db:down`      | Stop all containers. Data is kept in Docker volumes                                |
| `npm run db:migrate`   | Apply Prisma migrations to the dev database                                        |
| `npm run stack:up`     | Build the API image and start the whole stack; waits until `/readyz` is green      |
| `npm run stack:down`   | Stop the whole stack                                                               |
| `npm run stack:logs`   | Follow the API container logs                                                      |
| `npm run typecheck`    | Type-check every workspace (`tsc --noEmit`)                                        |
| `npm run dev:web`      | Start the operator console in watch mode (port 3001), against the API on port 3000 |
| `npm run test:browser` | Playwright browser tests against the running console. Needs `stack:up` first       |
| `npm run api:contract` | Export the OpenAPI contract and regenerate the typed client in `packages/shared`   |

The e2e suite uses the separate `pointvault_test` databases (`apps/api/.env.test`) and applies migrations to them
itself, so it never touches dev data. Test levels and the choice of Vitest:
[ADR-002](docs/adr/ADR-002-test-runner.md).

## Docker image

`apps/api/Dockerfile` is a multi-stage build from the repo root:

```bash
docker build -f apps/api/Dockerfile -t pointvault-api .
```

- **runtime** (default): Node 24 Alpine, production dependencies only, runs as the non-root `node` user,
  `HEALTHCHECK` on `/healthz`, and shuts down cleanly on `SIGTERM`.
- **migrate**: one-shot `prisma migrate deploy`. docker-compose runs it before the API starts.

## CI

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main` and `v*` tags:

1. Lint, type check, unit tests and build.
2. E2e tests against PostgreSQL and MongoDB from `docker-compose.yml` (in parallel with 1).
3. Build the API and migrate images, start the stack from them, run the stack tests, and on `main` and tags push
   the same images to GitHub Container Registry.

| Image                                     | Tags                                                         |
| ----------------------------------------- | ------------------------------------------------------------ |
| `ghcr.io/vitalii-prkh/pointvault-api`     | `sha-<commit>`; `main`; on releases `X.Y.Z`, `X.Y`, `latest` |
| `ghcr.io/vitalii-prkh/pointvault-migrate` | the same                                                     |

Registry and tagging decision: [ADR-003](docs/adr/ADR-003-registry-and-image-tags.md).

## Deployment

Releases (`v*` tags) deploy to Azure from CI, after the tests pass and the images are pushed:

1. Run `prisma migrate deploy` with the release's migrate image, as a Container Apps job.
2. Deploy `infra/main.bicep` with the release's image tag: Container Apps, PostgreSQL Flexible Server, Cosmos DB
   for MongoDB, Application Insights.
3. Smoke-test `/readyz` on the public URL.

GitHub logs in to Azure with OIDC, so no Azure credential is stored, and only from the `production` environment,
which accepts only `v*` tags.

Live API: <https://ca-pointvault-api.thankfulfield-dc549f93.polandcentral.azurecontainerapps.io/docs>.
It scales to zero, so the first request after a pause takes a few seconds.

Application Insights receives requests by route, PostgreSQL and MongoDB dependencies, and two business metrics:

| Metric           | Value                                                  |
| ---------------- | ------------------------------------------------------ |
| `RewardRedeemed` | Points redeemed, counted once per committed redemption |
| `BonusAwarded`   | Purchase bonus points, counted once per order          |

Hosting decisions: [ADR-004](docs/adr/ADR-004-azure-hosting.md).

## API

| Method | Path                                           | Result                                                                            |
| ------ | ---------------------------------------------- | --------------------------------------------------------------------------------- |
| `GET`  | `/healthz`                                     | `200`, process is up                                                              |
| `GET`  | `/readyz`                                      | `200` when both databases answer, `503` otherwise                                 |
| `POST` | `/api/members`                                 | `201`, member with an empty wallet; `409` if the email exists                     |
| `GET`  | `/api/members?search=&limit=&cursor=`          | `200`, a page of members with balances, newest first                              |
| `GET`  | `/api/members/:id`                             | `200`, member; `404` if unknown                                                   |
| `POST` | `/api/wallet/earn`                             | `201`, ledger entry; `404` for an unknown member                                  |
| `POST` | `/api/wallet/redeem`                           | `201`, ledger entry; `409` if the balance is too low; `404` for an unknown member |
| `GET`  | `/api/wallet/:memberId`                        | `200`, balance; `404` for an unknown member                                       |
| `GET`  | `/api/wallet/:memberId/entries?limit=&cursor=` | `200`, a page of ledger entries, newest first; `404` for an unknown member        |
| `GET`  | `/api/activity?memberId=&limit=`               | `200`, the member's latest events from MongoDB                                    |
| `POST` | `/api/activity/check-in`                       | `202`, event stored in MongoDB                                                    |
| `POST` | `/api/activity/purchase`                       | `202`, event stored; awards 1 point per whole currency unit                       |

Invalid or unknown fields return `400`.

`earn` and `redeem` accept an optional `Idempotency-Key` header. A retry with the same key returns the original
entry instead of applying it twice; the same key with a different request returns `409`. A purchase uses its
`orderId` as the key, so a retried purchase never pays the bonus twice.

Lists use cursor pagination: pass a page's `nextCursor` as `cursor` to get the next one; it is `null` on the
last page.

## Web console

`apps/web` is the operator console: Next.js (App Router), Tailwind CSS and shadcn/ui. Staff search members,
open one, see the balance, ledger and activity, and record purchases, check-ins and redemptions.

- Server Components read from the API, and Server Actions write to it. The browser never calls the API, so
  `API_URL` stays private and no CORS is needed.
- The API client is typed from the OpenAPI contract in `packages/shared`. CI regenerates the contract and fails if
  it changed without being committed (`npm run api:contract`).
- Tests: Vitest for formatting, components and Server Actions; Playwright against the container stack.
- No login yet: the console is meant for a trusted network until authentication is added.

Frontend decisions: [ADR-005](docs/adr/ADR-005-web-console.md).

## Repository layout

```
apps/api         NestJS REST API, Prisma schema and migrations, Dockerfile
apps/web         Next.js operator console, Dockerfile
packages/shared  OpenAPI contract, generated types, typed API client
docs/adr         Architecture decision records
infra            Bicep for Azure, database init scripts for docker-compose
```

Why PostgreSQL for points and MongoDB for events:
[ADR-001](docs/adr/ADR-001-database-architecture.md).

## Roadmap

- [x] **Phase 1:** NestJS REST API, validation, Swagger UI, unit and e2e tests
- [x] **Phase 2:** PostgreSQL (Prisma) ledger, MongoDB (Mongoose) activity events, ADR-001
- [x] **Phase 3:** Dockerfile, docker-compose, integration tests against the container stack
- [x] **Phase 4:** AZ-900 certification
- [x] **Phase 5:** GitHub Actions CI: tests, Docker build, push to registry
- [x] **Phase 6:** Deploy to Azure, Application Insights custom metrics

After the roadmap:

- [x] **Phase 7:** Operator console: Next.js, Tailwind CSS, shadcn/ui, typed API client, Playwright
