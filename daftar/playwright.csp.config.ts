import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/csp',
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4175',
    locale: 'fa-IR',
    timezoneId: 'Asia/Tehran',
    ...devices['Desktop Chrome'],
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/csp-report-only-server.mjs',
    url: 'http://127.0.0.1:4175/__health',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
