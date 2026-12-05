# ADR-004: Azure Container Apps, managed databases, Application Insights

- **Status:** Accepted
- **Date:** 2026-12-05

## Context

The API and migrate images are in GitHub Container Registry (ADR-003). They need to run in Azure next to a
PostgreSQL ledger (ADR-001) and a MongoDB-compatible store for activity events, with telemetry that includes two
business metrics, and with every release deployed from CI. It is a demo with little traffic, run by one person on
a budget close to zero.

## Decision

1. **Region:** `polandcentral`, a single region with no failover. It is the closest region to the users and the
   owner in Eastern Europe, and it offers every service used, including PostgreSQL 18 on the B1ms size.
   `swedencentral` was the first choice, but it had no B1ms capacity at deployment time.
2. **Hosting:** Azure Container Apps on the consumption plan. The API is a Container App with 0 to 1 replicas,
   liveness on `/healthz` and readiness on `/readyz`. The migrate image is a manually triggered Container Apps
   job that CI starts before each API update.
3. **PostgreSQL:** Azure Database for PostgreSQL Flexible Server, Burstable B1ms, 32 GB, 7-day backups. Public
   endpoint open to Azure services only, TLS required (`verify-full` from the app).
4. **MongoDB:** Azure Cosmos DB for MongoDB (RU) on the free tier, one database with 1000 RU/s of shared
   throughput.
5. **Secrets:** Container Apps secrets, built by Bicep from the deployment parameters and the Cosmos DB keys. The
   PostgreSQL password lives in a GitHub environment secret and the owner's password manager.
6. **Access:** CI logs in with OIDC as a user-assigned managed identity. Its federated credential accepts only the
   `production` GitHub environment, and that environment accepts only `v*` tags. The identity is Contributor on
   the resource group and nothing else.
7. **Infrastructure as code and governance:** one Bicep file, applied on every release. Everything is in one
   resource group, tagged `project` and `environment`, under a monthly budget alert on the subscription.
8. **Monitoring:** workspace-based Application Insights, fed by the Azure Monitor OpenTelemetry distro: requests
   named by route, PostgreSQL and MongoDB dependencies, and the `RewardRedeemed` and `BonusAwarded` counters
   (points of committed postings only). An email alert fires on more than 5 failed requests in 5 minutes.

## Consequences

- **Good:** about €0 a month while the free amounts last, and no compute cost when idle.
- **Good:** no long-lived Azure credential exists anywhere in GitHub.
- **Good:** a release is migrate, deploy, smoke test, using the same images that passed CI.
- **Good:** the whole environment is one `az deployment group create` away, and deleting the resource group
  removes all of it.
- **Cost:** the first request after an idle period waits for a cold start of a few seconds.
- **Cost:** the PostgreSQL endpoint accepts connections from any Azure IP, so its security rests on TLS and the
  password. Private networking would close this, at the price of a VNet, private endpoints and more setup.
- **Cost:** Cosmos DB for MongoDB is wire-compatible, not MongoDB. The connection string disables retryable
  writes, and the unique index on `eventId` can only be created while the collection is empty.
- **Cost:** the OpenTelemetry distro adds about 160 MB to the API image. It samples requests at 5 per second by
  default; the business metrics are not sampled.
- **Cost:** after the first 12 months, PostgreSQL costs about €13 to €15 a month.
- **Cost:** migrations are forward-only, so rolling back a release rolls back the code but not the schema.

## Alternatives considered

- **App Service for Containers.** Mature, with deployment slots, but no scale to zero on the cheap plans and no
  built-in way to run the migration job.
- **AKS.** Full Kubernetes, far more to operate than one API needs.
- **MongoDB Atlas on Azure.** Real MongoDB with a free cluster, but outside the subscription, its access control
  and the Bicep.
- **Key Vault references for secrets.** Better rotation and auditing, but a vault, an app identity and role
  assignments for a single secret.
- **A service principal with a client secret for CI.** Works everywhere, but it is a secret to store and rotate.
- **Migrations at API start-up.** Simpler, but every replica races to migrate, and a failed migration crashes the
  API instead of stopping the release.
