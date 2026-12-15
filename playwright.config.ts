import { defineConfig } from '@playwright/test';

/**
 * Prüft gebaute Versionen aus `out/`, ausgeliefert von `wrangler dev` genau so,
 * wie Cloudflare sie ausliefert (samt `_headers`), eingebettet in eine Seite,
 * die sich wie die Prüfungsansicht von tech-exam verhält.
 *
 * `RESERVE_BUILDS` nennt die Builds (`wtp-1-9-1,wep-1-9-1`); jeder bekommt
 * einen eigenen Port ab 8800.
 */
export const BUILDS = (process.env.RESERVE_BUILDS ?? 'wtp-1-9-1,wep-1-9-1').split(',').filter(Boolean);
export const portOf = (build: string) => 8800 + BUILDS.indexOf(build);

export default defineConfig({
  testDir: './tests/e2e',
  // Pyodide laden dauert, auf einem CI-Rechner erst recht.
  timeout: 180_000,
  expect: { timeout: 90_000 },
  workers: 1,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { browserName: 'chromium', trace: 'off' },
  webServer: [
    { command: 'node tests/e2e/harness-server.mjs', port: 8790, reuseExistingServer: !process.env.CI },
    ...BUILDS.map(build => ({
      command: `npx wrangler dev --config out/${build}/wrangler.json --port ${portOf(build)} --ip 127.0.0.1`,
      url: `http://localhost:${portOf(build)}/reserve.json`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    })),
  ],
});
