import { test, expect } from "@playwright/test";

test.describe("core journeys", () => {
  test("landing page renders and links work", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /memory map/i }).first()).toBeVisible();
  });

  test("memory map loads real tiles and markers", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/map");
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15000 });
    await page.waitForSelector(".leaflet-tile-loaded", { timeout: 20000 });
    const markers = await page.locator(".leaflet-marker-icon").count();
    expect(markers).toBeGreaterThanOrEqual(7);
    const tileSrc = await page.locator(".leaflet-tile").first().getAttribute("src");
    expect(tileSrc).toContain("arcgisonline.com");
    expect(errors).toEqual([]);
  });

  test("place page shows memories and ask box", async ({ page }) => {
    await page.goto("/locations/loc-inner-circle");
    await expect(page.getByRole("heading", { name: /connaught place/i }).first()).toBeVisible();
    await expect(page.getByText(/through time/i)).toBeVisible();
    await expect(page.getByPlaceholder(/ask about/i)).toBeVisible();
  });

  test("interview page shows generated prompts", async ({ page }) => {
    await page.goto("/interview/loc-inner-circle");
    await expect(page.getByText(/memory interview/i)).toBeVisible();
    await expect(page.getByText(/question 1 of/i)).toBeVisible();
  });

  test("story page shows transcript, audio, provenance", async ({ page }) => {
    await page.goto("/stories/story-inner-1");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/transcript & evidence/i)).toBeVisible();
    await expect(page.getByText(/provenance/i).first()).toBeVisible();
  });

  test("search returns results for a known query", async ({ page }) => {
    await page.goto("/search");
    await page.getByPlaceholder(/search memories/i).fill("connaught place");
    await expect(page.getByText(/memories? found/i)).toBeVisible({ timeout: 15000 });
  });

  test("share collection page renders", async ({ page }) => {
    await page.goto("/share/x6eu3p0cmy3aplap");
    await expect(page.getByText(/family collection/i)).toBeVisible();
  });

  test("admin moderation queue renders", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: /review queue/i })).toBeVisible();
  });
});
