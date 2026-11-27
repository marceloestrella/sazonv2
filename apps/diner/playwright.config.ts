import { defineConfig, devices } from '@playwright/test'

const PORT = process.env.DINER_E2E_PORT ?? '5174'
const BASE_URL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'line',
  use: {
    baseURL: BASE_URL,
    viewport: { width: 390, height: 844 },
    // Suppress console warnings from SignalR offline mode
    ignoreHTTPSErrors: true,
  },
  webServer: {
    command: `npx vite --port ${PORT} --strictPort --base /`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 20_000,
  },
  projects: [
    // Chromium avoids WebKit's pointer interception failures on visible free buttons.
    { name: 'mobile', use: { ...devices['iPhone 14'], browserName: 'chromium' } },
  ],
})
