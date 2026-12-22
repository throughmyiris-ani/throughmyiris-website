import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
export const ADMIN = { email: "admin@test.local", password: "test-password-123" };

/**
 * End-to-end tests run against a production build (`npm run build` first) using
 * an isolated copy of the local demo store (.data -> .test-data).
 */
// WebKit on Windows crashes under parallel load, so its projects run one at a time there.
const webkitWorkers = process.platform === "win32" ? 1 : undefined;

export default defineConfig({
  testDir: "e2e",
  globalTeardown: "./e2e/teardown.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 4,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: {
    command: `node e2e/prepare.mjs && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATA_DIR: ".test-data",
      ADMIN_EMAIL: ADMIN.email,
      ADMIN_PASSWORD: ADMIN.password,
      AUTH_SECRET: "e2e-secret-0123456789abcdef0123456789abcdef",
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
      GOOGLE_REFRESH_TOKEN: "",
    },
  },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } } },
    { name: "android-chrome", use: { ...devices["Pixel 7"], channel: "chrome" }, testMatch: /(responsive|navigation|gallery)\.spec\.ts/ },
    { name: "iphone-safari", use: { ...devices["iPhone 15 Pro"] }, workers: webkitWorkers, testMatch: /(responsive|navigation|gallery)\.spec\.ts/ },
    { name: "ipad-safari", use: { ...devices["iPad Pro 11"] }, workers: webkitWorkers, testMatch: /(responsive|navigation)\.spec\.ts/ },
  ],
});
