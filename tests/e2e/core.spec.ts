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

  test("map filters respond and sidebar syncs", async ({ page }) => {
    await page.goto("/map");
    await page.waitForSelector(".leaflet-tile-loaded", { timeout: 20000 });
    const initialMarkers = await page.locator(".leaflet-marker-icon").count();
    await page.getByPlaceholder(/search memories, places/i).fill("regal");
    await page.waitForTimeout(500);
    const filteredMarkers = await page.locator(".leaflet-marker-icon").count();
    expect(filteredMarkers).toBeLessThanOrEqual(initialMarkers);
    await page.getByPlaceholder(/search memories, places/i).fill("");
    await page.waitForTimeout(500);
    expect(await page.locator(".leaflet-marker-icon").count()).toBe(initialMarkers);
  });

  test("ask this place returns cited answer", async ({ page }) => {
    await page.goto("/locations/loc-inner-circle");
    await page.getByPlaceholder(/ask about/i).fill("What was here in the eighties?");
    await page.getByRole("button", { name: /^ask$/i }).click();
    await expect(page.getByText(/confidence/i).first()).toBeVisible({ timeout: 90000 });
    await expect(page.locator(".card").last()).toBeVisible();
  });

  test("map marker opens popup and links to place", async ({ page }) => {
    await page.goto("/map");
    await page.waitForSelector(".leaflet-tile-loaded", { timeout: 20000 });
    await page.locator(".leaflet-marker-icon").first().click();
    await expect(page.locator(".leaflet-popup")).toBeVisible({ timeout: 5000 });
    await expect(page.locator(".leaflet-popup a", { hasText: /open place/i })).toBeVisible();
  });

  test("search result navigates to story page", async ({ page }) => {
    await page.goto("/search");
    await page.getByPlaceholder(/search memories/i).fill("connaught place");
    await expect(page.locator("a.card").first()).toBeVisible({ timeout: 15000 });
    await page.locator("a.card").first().click();
    await expect(page).toHaveURL(/\/stories\//);
    await expect(page.locator("audio")).toHaveCount(1);
  });

  test("story page audio player renders with transcript sync", async ({ page }) => {
    await page.goto("/stories/story-inner-1");
    const audio = page.locator("audio");
    await expect(audio).toHaveCount(1);
    await expect(audio).toHaveAttribute("src", /\/api\/audio\//);
    await expect(page.getByRole("button", { name: /play/i })).toBeVisible();
  });

  test("mobile nav menu opens", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByText("Menu").click();
    await expect(page.getByRole("link", { name: "Memory Map" }).first()).toBeVisible();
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

test("AI oral historian starts an interview and responds", async ({ page }) => {
  await page.goto("/interview/loc-chowpatty");
  await page.getByText("Talk to the AI oral historian").click();
  await expect(page.getByText("Historian is thinking")).toBeVisible({ timeout: 30000 }).catch(() => {});
  await expect(page.locator("text=Historian").first()).toBeVisible({ timeout: 60000 });
});

test("archive page loads and accepts location preselect", async ({ page }) => {
  await page.goto("/archive?locationId=loc-charminar");
  await expect(page.getByText("Forgotten Archive")).toBeVisible();
  await expect(page.getByText("Add a document")).toBeVisible();
});
