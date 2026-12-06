# ADR-005: Next.js operator console with server-side API access and a generated client

- **Status:** Accepted
- **Date:** 2026-12-06

## Context

Staff need a UI to find members, see their balance, ledger and activity, and record purchases, check-ins and
redemptions. The API (NestJS) already exists, documented by OpenAPI, and runs on Azure Container Apps (ADR-004).
The UI is an internal tool: correctness and clear errors matter more than visual polish, and there is no login yet.

## Decision

1. **Next.js (App Router) in `apps/web`,** a server-rendered operator console in the same npm workspace repo.
2. **All API access on the server.** Server Components read, Server Actions write. The browser only talks to the
   console, so the API URL is server configuration, there is no CORS, and no API detail reaches the client bundle.
   There is no client-side data library.
3. **Contract-first types.** The API exports its OpenAPI document without a database (Nest preview mode). The
   document and the types generated from it (`openapi-typescript`) are committed in `packages/shared`, with a
   typed `openapi-fetch` client. CI regenerates both and fails on any difference.
4. **Tailwind CSS 4 and shadcn/ui** (Radix primitives). The components are copied into the repo and owned like
   the rest of the code.
5. **Idempotent forms.** Each render of the redeem form carries a new `Idempotency-Key`, so a double submit is
   applied once. A purchase uses the order number, which the API already treats as its idempotency key.
6. **Tests at two levels.** Vitest covers formatting, components and the Server Actions with the API mocked.
   Playwright drives a real browser against the container stack in CI.
7. **One trace per page view.** The console uses the same Azure Monitor OpenTelemetry distro as the API, from
   Next.js `instrumentation.ts`, and adds `traceparent` to every API request. Application Insights shows the page,
   its API calls and their database queries as one operation.
8. **Deployment** as a standalone Next.js image, `pointvault-web`, in a second Container App, released with the
   same tag as the API.

## Consequences

- **Good:** a changed API endpoint breaks the console's build, not its users.
- **Good:** reads work without client JavaScript, and forms use plain HTML form posts underneath.
- **Good:** one image and one tag per release for API, migrations and console.
- **Cost:** no authentication yet. The console can do everything the public API can, so it belongs on a trusted
  network until a login is added.
- **Cost:** `openapi-typescript` declares TypeScript 5 as a peer, and the repo uses TypeScript 6. The generator
  runs through `npx` at a pinned version instead of being a dependency.
- **Cost:** both apps scale to zero, so the first page view after a pause waits for two cold starts.
- **Cost:** every console request is a server round trip; there is no client cache.

## Alternatives considered

- **A Vite single-page app with TanStack Query.** Simpler hosting, but the browser would call the API directly:
  CORS, a public API URL, and no server-side place for idempotency keys.
- **Hand-written API types.** No generator, but they drift from the API without anyone noticing.
- **`@hey-api/openapi-ts`.** Supports TypeScript 6, but it generates a whole SDK and is still before 1.0.
- **A component library with runtime styling (MUI, Chakra).** Faster to start, but heavier and harder to restyle
  than owned Tailwind components.
- **Azure Static Web Apps for the console.** Cheap static hosting, but Server Components and Server Actions need a
  Node server.
