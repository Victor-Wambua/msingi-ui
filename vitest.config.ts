import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// Locally, point MSI_CHROMIUM at an existing Chromium/Chrome binary to skip the Playwright download.
const executablePath = process.env.MSI_CHROMIUM || undefined;

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    testTimeout: 10_000,
    // Real pointer and keyboard input is global to the page, so test files must not run in parallel
    fileParallelism: false,
    api: { port: 4192, strictPort: false },
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({ launchOptions: { executablePath } }),
      instances: [{ browser: 'chromium', viewport: { width: 1100, height: 800 } }],
    },
  },
});
