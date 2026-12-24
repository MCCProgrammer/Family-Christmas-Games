import { defineConfig } from '@playwright/test'

// Set PORT to run several groups of tests side by side, after a build of their own.
const port = process.env.PORT || '3417'
export default defineConfig({
  testMatch: '**/*.spec.ts',
  workers: 1,
  use: {
    baseURL: 'http://localhost:' + port,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: (process.env.PORT ? '' : 'npm run build && ') + 'node --import tsx server.ts',
    env: { PORT: port },
    url: 'http://localhost:' + port,
    timeout: 60000,
  },
})
