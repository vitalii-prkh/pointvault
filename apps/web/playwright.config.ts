import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests against a running console: by default the docker-compose stack. This config starts nothing.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.WEB_URL ?? 'http://localhost:3001',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // The full Chromium build in new headless mode; CI installs it with `playwright install --no-shell`.
      use: { ...devices['Desktop Chrome'], channel: 'chromium' },
    },
  ],
});
