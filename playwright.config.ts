import { defineConfig, devices } from '@playwright/test'

const names = (process.env.READMEZOOM_BROWSERS ?? 'chromium').split(',')
const browsers = {
  chromium: { ...devices['Desktop Chrome'] },
  chrome: { ...devices['Desktop Chrome'], channel: 'chrome' },
  edge: { ...devices['Desktop Edge'], channel: 'msedge' },
  firefox: { ...devices['Desktop Firefox'] },
  webkit: { ...devices['Desktop Safari'] },
}

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  workers: 2,
  use: { baseURL: 'http://127.0.0.1:4173' },
  projects: names.map(name => {
    const settings = browsers[name as keyof typeof browsers]
    if (!settings) throw new Error(`Unknown browser: ${name}`)
    return { name, use: settings }
  }),
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
})
