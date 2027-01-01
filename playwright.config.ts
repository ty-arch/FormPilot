import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
const url = 'http://127.0.0.1:5188';
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: url,
    trace: 'retain-on-failure',
    channel:
      process.env.PLAYWRIGHT_CHANNEL ||
      (!process.env.CI && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
        ? 'chrome'
        : undefined),
  },
  webServer: {
    command: 'pnpm --filter @formpilot/web dev --host 127.0.0.1 --port 5188 --strictPort',
    url,
    timeout: 90000,
  },
});
