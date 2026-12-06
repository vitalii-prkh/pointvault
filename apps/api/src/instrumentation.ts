import { useAzureMonitor } from '@azure/monitor-opentelemetry';

/**
 * Preloaded with `node --import ./dist/instrumentation.js`, so OpenTelemetry patches http, express, pg and
 * mongodb before main.js imports them. Without a connection string (local, tests, CI) it does nothing.
 */
const connectionString = process.env.APPLICATIONINSIGHTS_CONNECTION_STRING;

if (connectionString) {
  useAzureMonitor({
    azureMonitorExporterOptions: { connectionString },
    // Keep every trace. The default (5 traces/s, counted per span, decided separately
    // in each app) drops parts of a page's trace. Traffic here is far too low for sampling to matter.
    tracesPerSecond: 0,
    samplingRatio: 1,
  });
}
