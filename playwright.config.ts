import { defineConfig, devices } from '@playwright/test'

// PW_CHANNEL=chrome uses the installed Chrome instead of Playwright's own build
const channel = process.env.PW_CHANNEL

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173' },
  webServer: [
    { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: true },
    // The archive with made-up games: npx vite build --mode sample builds it
    { command: 'npx vite preview --mode sample --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: true },
  ],
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...(channel && { channel }) } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
})
