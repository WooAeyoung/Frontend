import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  webServer: process.env.PLAYWRIGHT_BASE_URL?.startsWith('http://127.0.0.1:5173') ? {
    command: 'npm run dev -- --host 127.0.0.1',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
  } : undefined,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'https://wooaeyoung-pet-nutrition.vercel.app',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  reporter: [['list']],
})
