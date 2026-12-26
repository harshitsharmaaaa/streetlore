import { test, expect } from "@playwright/test";

test.use({ video: { mode: "on", size: { width: 1440, height: 900 } } });

// Records a ~90s demo video of the core narrative:
// map -> place -> ask with citations -> story with audio -> share -> search.
// Run: npx playwright test demo --project=chromium
// Video artifact lands in test-results/.

test("demo flow: record -> understand -> connect -> retrieve -> play", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/map");
  await page.waitForSelector(".leaflet-tile-loaded", { timeout: 20000 });
  await page.waitForTimeout(2500);

  await page.locator(".leaflet-marker-icon").first().click();
  await page.waitForTimeout(1500);
  await page.locator(".leaflet-popup a", { hasText: /open place/i }).click();
  await page.waitForTimeout(2000);

  await page.getByPlaceholder(/ask about/i).fill("What was this place like decades ago?");
  await page.getByRole("button", { name: /^ask$/i }).click();
  await expect(page.getByText(/confidence/i).first()).toBeVisible({ timeout: 90000 });
  await page.waitForTimeout(2500);

  await page.goto("/stories/story-inner-1");
  await expect(page.locator("audio")).toHaveCount(1);
  await page.waitForTimeout(2500);

  await page.getByRole("button", { name: /share with family/i }).click();
  await page.waitForTimeout(2000);

  await page.goto("/search");
  await page.getByPlaceholder(/search memories/i).fill("connaught place");
  await expect(page.locator("a.card").first()).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(2000);
});
