import { defineConfig } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
// Keep browser test profiles on the project drive, outside the Windows system temp.
if (process.platform === 'win32') {
  const browserTemp = resolve('.cache/browser-temp');
  mkdirSync(browserTemp, { recursive: true });
  process.env.TEMP = browserTemp;
  process.env.TMP = browserTemp;
}
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45000,
  use: { baseURL: 'http://127.0.0.1:5173', channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', headless: true, viewport: { width: 1440, height: 1080 }, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'npm run dev', url: 'http://127.0.0.1:5173', reuseExistingServer: true, env: { VITE_ENABLE_DEMO: 'true' } },
});
