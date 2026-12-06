/**
 * Liveness for Docker and Container Apps: the Next.js server answers. It doesn't call the API, so an API outage
 * doesn't get the web container restarted.
 */
export function GET() {
  return Response.json({ status: 'ok' });
}
