# ADR-003: GitHub Container Registry, immutable image tags, build once

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

CI builds two images from `apps/api/Dockerfile`: the API (`runtime` target) and a one-shot migration job
(`migrate` target). They need a registry that CI can push to and the Azure deployment can pull from, and a tagging
scheme that says exactly which commit is running.

## Decision

1. **GitHub Container Registry** (`ghcr.io/<owner>/pointvault-api`, `ghcr.io/<owner>/pointvault-migrate`). CI
   authenticates with the built-in `GITHUB_TOKEN`; only the image job has `packages: write`, and only push events
   (not pull requests) log in.
2. **Build once, test, push the same image.** The workflow builds both images, starts the stack from them with
   `docker compose up --no-build`, runs the stack tests, and pushes those exact images. Nothing is rebuilt after
   the tests.
3. **Tags:** every pushed image gets `sha-<short commit>`. Pushes to `main` add `main`. Release tags `vX.Y.Z` add
   `X.Y.Z`, `X.Y` and `latest`. Deployments reference `sha-…` or `X.Y.Z`, never `latest`.
4. **Two images, one version.** The migrate image is tagged like the API image, so a deployment runs the
   migrations that belong to the code it starts.

## Consequences

- **Good:** no registry credentials to create, store or rotate; the package is linked to the repo and its access
  follows the repo.
- **Good:** a rollback is a redeploy of the previous tag; the `org.opencontainers.image.revision` label maps any
  image back to its commit.
- **Good:** what passed the tests is what ships.
- **Cost:** pulling a private GHCR image from Azure needs a GitHub token in Azure. Making the packages public
  avoids that, and the code is public anyway.
- **Cost:** images built with the `--load` path carry no provenance attestation. Acceptable until images are
  signed.

## Alternatives considered

- **Azure Container Registry.** Same network as the Azure deployment and Entra ID-based pulls (managed
  identity), but a paid resource from day one and a service principal or OIDC federation for CI. Reconsider if
  the images become private and the deployment moves to managed identity.
- **Docker Hub.** Well known, but pull rate limits on the free plan and a separate account and token.
- **Rebuild and push in a separate job after the tests.** Simpler YAML, but the pushed image is not the tested one.
