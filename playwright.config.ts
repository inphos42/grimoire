import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const PREINSTALLED_SHELL =
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3000';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    headless: true,
    launchOptions: fs.existsSync(PREINSTALLED_SHELL)
      ? { executablePath: PREINSTALLED_SHELL }
      : undefined,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  // When running outside an already-managed dev server, set START_PREVIEW=1.
  webServer: process.env.START_PREVIEW
    ? {
        command: 'npm run preview -- --host 127.0.0.1 --port 4173',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: true,
        timeout: 30_000,
      }
    : undefined,
});
