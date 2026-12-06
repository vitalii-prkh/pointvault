/**
 * Next.js calls register() once when the server starts. With a connection string it sends traces to Application
 * Insights, and the calls to the API carry the trace context, so App Insights shows web, API and databases as one
 * operation. Without one (local, tests, CI) it does nothing.
 */
export async function register() {
  const connectionString = process.env.APPLICATIONINSIGHTS_CONNECTION_STRING;

  if (process.env.NEXT_RUNTIME === 'nodejs' && connectionString) {
    const { useAzureMonitor } = await import('@azure/monitor-opentelemetry');

    useAzureMonitor({
      azureMonitorExporterOptions: { connectionString },
      // Keep every trace. The default (5 traces/s, counted per span, decided separately
      // in each app) drops parts of a page's trace. Traffic here is far too low for sampling to matter.
      tracesPerSecond: 0,
      samplingRatio: 1,
    });
  }
}
