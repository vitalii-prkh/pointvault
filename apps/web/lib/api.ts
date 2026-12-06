import 'server-only';
import { context, propagation } from '@opentelemetry/api';
import { createApiClient } from '@pointvault/shared';

/**
 * The API client, for Server Components and Server Actions only. The browser never calls the API directly,
 * so the API URL stays private and no CORS is needed. API_URL is read at runtime, so one image fits every
 * environment.
 */
export const api = createApiClient(
  process.env.API_URL ?? 'http://localhost:3000',
);

// Next.js traces its fetch calls but doesn't send the trace context. Adding `traceparent` here makes each API
// request part of the page's operation in Application Insights. Without telemetry this adds nothing.
api.use({
  onRequest({ request }) {
    propagation.inject(context.active(), request.headers, {
      set: (headers, key, value) => headers.set(key, value),
    });

    return request;
  },
});
