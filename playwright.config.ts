import { defineConfig, devices } from '@playwright/test'

/**
 * Pruebas de extremo a extremo de la Ficha de Transparencia.
 * Levantan un build de producción local con Supabase y Google Analytics
 * DESACTIVADOS (variables vacías), para no escribir datos en producción.
 *
 *   npm run test:e2e
 *
 * En local usa el Chrome instalado; en CI, el Chromium de Playwright.
 */
const PORT = 3930

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(process.env.CI ? {} : { channel: 'chrome' }) },
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: {
      NEXT_TELEMETRY_DISABLED: '1',
      NEXT_PUBLIC_GA_MEASUREMENT_ID: '',
      SUPABASE_URL: '',
      SUPABASE_ANON_KEY: '',
    },
  },
})
