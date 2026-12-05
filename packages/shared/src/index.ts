import createClient from 'openapi-fetch';
import type { components, paths } from './generated/api';

export type { components, paths };

/**
 * Request and response bodies of the API, by schema name, e.g. `Schemas['MemberPageDto']`.
 */
export type Schemas = components['schemas'];

/**
 * A fetch client typed from the OpenAPI contract: paths, parameters and bodies are checked at compile time.
 */
export function createApiClient(
  baseUrl: string,
  init?: { fetch?: typeof fetch },
) {
  return createClient<paths>({ baseUrl, ...init });
}

export type ApiClient = ReturnType<typeof createApiClient>;
