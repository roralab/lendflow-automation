
import { defineConfig } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'node:path';

const env = process.env.ENV ?? 'dev';

if (!['dev', 'prod'].includes(env)) {
  throw new Error('ENV must be either dev or prod.');
}

const envFile = path.resolve(`.env.${env}`);
const envResult = dotenv.config({ path: envFile });

// CI has no file: it passes the same variables from the repository secrets.
if (envResult.error && !process.env.CI) {
  throw new Error(`Unable to load environment file: ${envFile}`);
}

const requiredEnvVars = [
  'CUSTOMER_WEB_URL',
  'BANKER_WEB_URL',
  'LOAN_OPS_WEB_URL',
];

for (const key of requiredEnvVars) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  outputDir: './test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],

  use: {
    trace: 'retain-on-failure',
    // Capture screenshots for both passed and failed tests.
    screenshot: 'on',
    // Keep video only when a test fails.
    video: 'retain-on-failure',
    actionTimeout: 10_000,
  },

  projects: [
    {
      // No browser: these tests call the backend directly, or through the customer web when only that
      // address is known.
      name: 'api',
      testDir: './tests/api',
      use: {
        baseURL: process.env.API_URL || process.env.CUSTOMER_WEB_URL,
      },
    },
    {
      name: 'customer-web',
      testDir: './tests/ui/modules/customer-web',
      use: {
        baseURL: process.env.CUSTOMER_WEB_URL,
      },
    },
    {
      name: 'banker-web',
      testDir: './tests/ui/modules/banker-web',
      use: {
        baseURL: process.env.BANKER_WEB_URL,
      },
    },
    {
      name: 'loan-ops-web',
      testDir: './tests/ui/modules/loan-ops-web',
      use: {
        baseURL: process.env.LOAN_OPS_WEB_URL,
      },
    },
  ],
});
