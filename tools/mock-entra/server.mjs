// A stand-in for Microsoft Entra ID, for local development and the automated tests only. It speaks the
// parts of Entra's OAuth 2.0 / OpenID Connect v2.0 endpoints that the console and the API use, and signs
// tokens with a key it generates at startup. Never deploy it: anyone can sign in as anyone.
import {
  createHash,
  createSign,
  generateKeyPairSync,
  randomBytes,
} from 'node:crypto';
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 4010);
// The address that browsers, the console and the API all use, so it's also the issuer in every token.
const AUTHORITY = process.env.AUTHORITY ?? `http://entra.localhost:${PORT}`;
const TENANT_ID =
  process.env.TENANT_ID ?? '00000000-0000-4000-8000-00000000e17a';
const CLIENT_ID =
  process.env.CLIENT_ID ?? '00000000-0000-4000-8000-0000000c11e7';
const CLIENT_SECRET = process.env.CLIENT_SECRET ?? 'mock-entra-secret';
// Short lifetimes let a test watch the console refresh its access token.
const ACCESS_TOKEN_SECONDS = Number(process.env.ACCESS_TOKEN_SECONDS ?? 3600);

const ISSUER = `${AUTHORITY}/${TENANT_ID}/v2.0`;
const API_SCOPE = 'access_as_user';

const USERS = {
  operator: {
    oid: '00000000-0000-4000-8000-000000000001',
    name: 'Olivia Operator',
    email: 'olivia.operator@pointvault.test',
    roles: ['Operator'],
  },
  viewer: {
    oid: '00000000-0000-4000-8000-000000000002',
    name: 'Victor Viewer',
    email: 'victor.viewer@pointvault.test',
    roles: ['Viewer'],
  },
};

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
});
// A new key id per start, like Entra's key rotation: the API sees an unknown kid and fetches the keys again.
const KID = randomBytes(8).toString('hex');
const JWKS = {
  keys: [
    {
      ...publicKey.export({ format: 'jwk' }),
      kid: KID,
      use: 'sig',
      alg: 'RS256',
    },
  ],
};

/**
 * In memory. Codes are single-use. Refresh tokens stay valid after use, as in Entra, so two requests that
 * refresh at the same moment both succeed.
 */
const codes = new Map();
const refreshTokens = new Map();

const base64url = (value) => Buffer.from(value).toString('base64url');

function sign(claims) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(
    JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: KID }),
  );
  const payload = base64url(
    JSON.stringify({
      iss: ISSUER,
      tid: TENANT_ID,
      ver: '2.0',
      iat: now,
      nbf: now,
      ...claims,
    }),
  );
  const signature = createSign('RSA-SHA256')
    .update(`${header}.${payload}`)
    .sign(privateKey, 'base64url');

  return `${header}.${payload}.${signature}`;
}

/** Shaped like an Entra v2.0 access token for an app that exposes the access_as_user scope. */
function accessToken(user) {
  return sign({
    aud: CLIENT_ID,
    azp: CLIENT_ID,
    sub: user.oid,
    oid: user.oid,
    name: user.name,
    preferred_username: user.email,
    scp: API_SCOPE,
    roles: user.roles,
    exp: Math.floor(Date.now() / 1000) + ACCESS_TOKEN_SECONDS,
  });
}

function tokenResponse(userKey, nonce) {
  const user = USERS[userKey];
  const refreshToken = randomBytes(24).toString('base64url');

  refreshTokens.set(refreshToken, { userKey, nonce });

  return {
    token_type: 'Bearer',
    scope: `api://${CLIENT_ID}/${API_SCOPE} openid profile email offline_access`,
    expires_in: ACCESS_TOKEN_SECONDS,
    access_token: accessToken(user),
    refresh_token: refreshToken,
    id_token: sign({
      aud: CLIENT_ID,
      sub: user.oid,
      oid: user.oid,
      name: user.name,
      email: user.email,
      preferred_username: user.email,
      roles: user.roles,
      ...(nonce && { nonce }),
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  };
}

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string';

  res.writeHead(status, {
    'content-type': isJson ? 'application/json' : 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    ...headers,
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

const escapeHtml = (value) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );

function signInPage(url) {
  const links = Object.entries(USERS)
    .map(([key, user]) => {
      const next = new URL(url);
      next.searchParams.set('user', key);
      return `<li><a href="${escapeHtml(next.pathname + next.search)}">Sign in as ${escapeHtml(user.name)}</a> (${user.roles.join(', ')})</li>`;
    })
    .join('');

  return `<!doctype html><title>Mock Entra ID</title>
<body style="font-family: system-ui; max-width: 32rem; margin: 4rem auto">
<h1>Mock Entra ID</h1><p>Local development and tests only. Pick a user:</p><ul>${links}</ul></body>`;
}

function authorize(url, res) {
  const params = url.searchParams;

  if (params.get('client_id') !== CLIENT_ID) {
    return send(res, 400, { error: 'unauthorized_client' });
  }

  const userKey = params.get('user');

  if (!userKey || !USERS[userKey]) {
    return send(res, 200, signInPage(url));
  }

  const code = randomBytes(24).toString('base64url');

  codes.set(code, {
    userKey,
    redirectUri: params.get('redirect_uri'),
    nonce: params.get('nonce'),
    codeChallenge: params.get('code_challenge'),
  });

  const redirect = new URL(params.get('redirect_uri'));

  redirect.searchParams.set('code', code);

  if (params.get('state')) {
    redirect.searchParams.set('state', params.get('state'));
  }

  send(res, 302, '', { location: redirect.toString() });
}

/** The client authenticates with HTTP Basic or with client_id/client_secret in the form body. */
function clientAuthenticated(req, form) {
  const basic = req.headers.authorization?.match(/^Basic (.+)$/i);

  if (basic) {
    const [id, secret] = Buffer.from(basic[1], 'base64')
      .toString()
      .split(':')
      .map(decodeURIComponent);

    return id === CLIENT_ID && secret === CLIENT_SECRET;
  }

  return (
    form.get('client_id') === CLIENT_ID &&
    form.get('client_secret') === CLIENT_SECRET
  );
}

async function token(req, res) {
  let body = '';

  for await (const chunk of req) {
    body += chunk;
  }

  const form = new URLSearchParams(body);

  if (!clientAuthenticated(req, form)) {
    return send(res, 401, { error: 'invalid_client' });
  }

  if (form.get('grant_type') === 'authorization_code') {
    const grant = codes.get(form.get('code'));

    codes.delete(form.get('code'));

    const verifier = form.get('code_verifier');
    const challengeOk =
      !grant?.codeChallenge ||
      createHash('sha256')
        .update(verifier ?? '')
        .digest('base64url') === grant.codeChallenge;

    if (
      !grant ||
      grant.redirectUri !== form.get('redirect_uri') ||
      !challengeOk
    ) {
      return send(res, 400, { error: 'invalid_grant' });
    }

    return send(res, 200, tokenResponse(grant.userKey, grant.nonce));
  }

  if (form.get('grant_type') === 'refresh_token') {
    const grant = refreshTokens.get(form.get('refresh_token'));

    if (!grant) {
      return send(res, 400, { error: 'invalid_grant' });
    }

    return send(res, 200, tokenResponse(grant.userKey));
  }

  send(res, 400, { error: 'unsupported_grant_type' });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, AUTHORITY);
  const path = url.pathname;
  const tenantPath = `/${TENANT_ID}`;

  console.log(`${req.method} ${path}`);

  try {
    if (path === '/healthz') {
      return send(res, 200, { status: 'ok' });
    }

    if (path === `${tenantPath}/discovery/v2.0/keys`) {
      return send(res, 200, JWKS);
    }

    if (path === `${tenantPath}/v2.0/.well-known/openid-configuration`) {
      return send(res, 200, {
        issuer: ISSUER,
        authorization_endpoint: `${AUTHORITY}${tenantPath}/oauth2/v2.0/authorize`,
        token_endpoint: `${AUTHORITY}${tenantPath}/oauth2/v2.0/token`,
        jwks_uri: `${AUTHORITY}${tenantPath}/discovery/v2.0/keys`,
      });
    }

    if (
      req.method === 'GET' &&
      path === `${tenantPath}/oauth2/v2.0/authorize`
    ) {
      return authorize(url, res);
    }

    if (req.method === 'POST' && path === `${tenantPath}/oauth2/v2.0/token`) {
      return await token(req, res);
    }

    // Test-only shortcut, not part of Entra: an access token without the browser sign-in, for the API tests.
    if (req.method === 'GET' && path === `${tenantPath}/test-token`) {
      const user = USERS[url.searchParams.get('user') ?? ''];

      return user
        ? send(res, 200, { access_token: accessToken(user) })
        : send(res, 400, { error: 'unknown user' });
    }

    send(res, 404, { error: 'not_found' });
  } catch (error) {
    console.error(error);
    send(res, 500, { error: 'server_error' });
  }
});

server.listen(PORT, () =>
  console.log(`Mock Entra ID on ${AUTHORITY}, tenant ${TENANT_ID}`),
);

// PID 1 in a container gets no default signal handling, so stop explicitly.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
