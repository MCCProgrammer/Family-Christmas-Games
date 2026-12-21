import { defineConfig } from '@playwright/test'

export default defineConfig({
  testMatch: '**/*.spec.ts',
  workers: 1,
  use: { baseURL: 'http://localhost:3417', channel: 'chrome', viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'npm run build && node --import tsx server.ts',
    env: { PORT: '3417' },
    url: 'http://localhost:3417',
    timeout: 60000,
  },
})
