// Automated website tests. Run with `npm test` (website + contact form server).
// See tests/README.md for what's covered and how to add tests.
const { defineConfig, devices } = require("@playwright/test");

const PORT = Number(process.env.KSFC_TEST_PORT || 4173);
const desktop = size => ({ viewport: size, timezoneId: "Asia/Kathmandu" });

module.exports = defineConfig({
  testDir: "tests",
  testMatch: "*.spec.js",
  testIgnore: "live/**",
  fullyParallel: true,
  forbidOnly: true,
  // Running all browsers at full speed overloads an ordinary PC (especially
  // Safari/iPhone emulation) and checks time out at random. Use half the CPU,
  // allow more time per check, and retry once; tests that only pass on retry
  // are still listed as "flaky" in the report.
  workers: Number(process.env.KSFC_TEST_WORKERS) || "50%",
  retries: 1,
  expect: { timeout: 10_000 },
  timeout: 60_000,
  reporter: [["list"], ["html", { outputFolder: "tests/report", open: "never" }]],
  outputDir: "tests/results",
  // Record only retries so successful tests don't fill the disk with temporary traces.
  use: { baseURL: `http://localhost:${PORT}`, trace: "on-first-retry" },
  webServer: { command: "node tests/server.js", port: PORT, reuseExistingServer: false, env: { PORT: String(PORT) } },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"], ...desktop({ width: 1440, height: 900 }) } },
    { name: "desktop-safari", use: { ...devices["Desktop Safari"], ...desktop({ width: 1440, height: 900 }) } },
    { name: "laptop", use: { ...devices["Desktop Chrome"], ...desktop({ width: 1280, height: 800 }) } },
    { name: "tablet", use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true, timezoneId: "Asia/Kathmandu" } },
    { name: "iphone", use: { ...devices["iPhone 13"], timezoneId: "Asia/Kathmandu" } },
    { name: "android", use: { ...devices["Pixel 5"], timezoneId: "Asia/Kathmandu" } },
    { name: "small-phone", use: { ...devices["Pixel 5"], viewport: { width: 320, height: 640 }, timezoneId: "Asia/Kathmandu" } },
  ],
});
