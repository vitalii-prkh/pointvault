import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  // A self-contained server in .next/standalone, for the Docker image.
  output: 'standalone',
  // npm workspaces hoist dependencies to the repo root, so file tracing must start there.
  outputFileTracingRoot: path.join(import.meta.dirname, '../..'),
  // packages/shared is TypeScript source; Next compiles it like the app's own code.
  transpilePackages: ['@pointvault/shared'],
  // Loaded with a plain Node import at runtime instead of being bundled: it patches Node modules itself.
  serverExternalPackages: ['@azure/monitor-opentelemetry'],
  // Don't write AGENTS.md (notes for AI coding tools) on every `next dev`.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
