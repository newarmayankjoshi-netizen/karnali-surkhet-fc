// Menu and language switching.
const { test, expect, open } = require("./helpers");

test("menu opens and closes (phones and tablets) or nav links are visible (desktop)", async ({ page }) => {
  await open(page, "index.html");
  const menu = page.locator("#menu");
  if (await menu.isVisible()) {
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#links a").first()).toBeVisible();
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "false");
  } else {
    await expect(page.locator("#links a").first()).toBeVisible();
  }
});

test("language button switches to Nepali and back, and the choice is remembered", async ({ page }) => {
  await page.goto("/index.html");
  const lang = page.locator(".lang").first();
  await lang.click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ne");
  await page.goto("/club.html");
  await expect(page.locator("html")).toHaveAttribute("lang", "ne");
  await page.locator(".lang").first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("missing pages show the 404 page, even several folders deep", async ({ page }) => {
  const res = await page.goto("/news/2026/does-not-exist");
  expect(res.status()).toBe(404);
  await expect(page.locator("#year")).toHaveText(String(new Date().getFullYear()));
  const menu = page.locator("#menu");
  if (await menu.isVisible()) {
    await menu.click();
    await expect(page.locator("#links")).toHaveClass(/open/);
  }
});
