import { useAzureMonitor } from '@azure/monitor-opentelemetry';

/**
 * Preloaded with `node --import ./dist/instrumentation.js`, so OpenTelemetry patches http, express, pg and
 * mongodb before main.js imports them. Without a connection string (local, tests, CI) it does nothing.
 */
const connectionString = process.env.APPLICATIONINSIGHTS_CONNECTION_STRING;

if (connectionString) {
  useAzureMonitor({ azureMonitorExporterOptions: { connectionString } });
}
