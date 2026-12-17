import { defineConfig } from '@playwright/test';
import testSecrets from './e2e/test-secrets.cjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mongoUri = process.env.TEST_MONGO_URI;
if (!mongoUri) {
  throw new Error('TEST_MONGO_URI must point to a dedicated test database before running E2E tests.');
}
const clientPort = process.env.E2E_CLIENT_PORT || '5174';
const apiPort = process.env.E2E_API_PORT || '5510';
const clientOrigin = `http://127.0.0.1:${clientPort}`;
const apiOrigin = `http://127.0.0.1:${apiPort}`;
const e2eDirectory = path.dirname(fileURLToPath(import.meta.url));
const pidDirectory = path.join(e2eDirectory, 'e2e', '.auth');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  globalSetup: './e2e/global-setup.cjs',
  globalTeardown: './e2e/global-teardown.cjs',
  use: {
    baseURL: clientOrigin,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      command: 'node server.js',
      cwd: '../server',
      url: `${apiOrigin}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        MONGO_URI: mongoUri,
        PORT: apiPort,
        CLIENT_URL: clientOrigin,
        NODE_ENV: 'test',
        ALLOW_USER_IMPERSONATION: 'browser-superadmin@test.invalid',
        JWT_ACCESS_SECRET: testSecrets.accessSecret,
        JWT_REFRESH_SECRET: testSecrets.refreshSecret,
        ACCESS_TOKEN_TTL: '4h',
        PLAYWRIGHT_API_PID_FILE: path.join(pidDirectory, 'api-server.pid'),
      },
    },
    {
      command: 'node ./e2e/start-vite.mjs',
      url: clientOrigin,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        VITE_API_TARGET: apiOrigin,
        E2E_CLIENT_PORT: clientPort,
        PLAYWRIGHT_CLIENT_PID_FILE: path.join(pidDirectory, 'vite-server.pid'),
      },
    },
  ],
});
