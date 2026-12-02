// Checks against the real, deployed website. Run after every deploy:
//   npm run test:live
// Sends no emails and no analytics data (data collection requests are blocked).
const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "live",
  reporter: [["list"]],
  outputDir: "results-live",
  retries: 1,
  use: { baseURL: process.env.SITE_URL || "https://karnalisurkhetfc.com", timezoneId: "Asia/Kathmandu" },
  projects: [
    { name: "live-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "live-iphone", use: { ...devices["iPhone 13"] } },
  ],
});
