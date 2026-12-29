import { test } from "@playwright/test";

// Cinematic demo capture — 1920x1080, one webm per scene for editing.
// Run: pnpm exec playwright test video-scenes --project=chromium
const VIEW = { width: 1920, height: 1080 };
test.use({ video: { mode: "on", size: VIEW }, viewport: VIEW });

test("v2 home hero", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(3000);
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(2000);
  await page.mouse.wheel(0, -500);
  await page.waitForTimeout(1500);
});

test("v3 memory map + location", async ({ page }) => {
  await page.goto("/map");
  await page.waitForSelector(".leaflet-tile-loaded", { timeout: 30000 });
  await page.waitForTimeout(3000);
  // pan across India gently
  await page.mouse.move(960, 540);
  await page.mouse.wheel(0, -600);
  await page.waitForTimeout(2500);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(1500);
  await page.locator(".leaflet-marker-icon:has-text('1')").first().dispatchEvent("click");
  await page.waitForTimeout(2500);
  await page.locator(".leaflet-popup a", { hasText: /open place/i }).click();
  await page.waitForTimeout(2500);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(1500);
});

test("v4 ai oral historian", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/interview/loc-chowpatty");
  await page.waitForTimeout(2500);
  await page.getByText("Talk to the AI oral historian").click();
  // wait for first question
  await page.waitForSelector("text=/\\?|What|Can you|Tell me/i", { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.getByPlaceholder(/type your answer/i).fill("We used to eat bhelpuri at the beach every evening, and my grandfather would take us down at dusk.");
  await page.getByRole("button", { name: /^send$/i }).click();
  await page.waitForTimeout(15000);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(3000);
});

test("v5 story studio", async ({ page }) => {
  await page.goto("/stories/story-chowpatty-1");
  await page.waitForTimeout(3000);
  // play original recording
  await page.locator("button[aria-label='Play']").first().click().catch(() => {});
  await page.waitForTimeout(6000);
  await page.locator("button[aria-label='Pause']").first().click().catch(() => {});
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(1500);
  // click a transcript segment to seek
  const seg = page.locator("text=/segment [0-9]/").first();
  await seg.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(1000);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(1500);
});

test("v6 ask this place", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/locations/loc-chowpatty");
  await page.waitForTimeout(2500);
  await page.getByPlaceholder(/ask about/i).fill("What food did people eat at the beach in the seventies?");
  await page.getByRole("button", { name: /^ask$/i }).click();
  await page.getByText(/confidence/i).first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(2000);
});

test("v7 forgotten archive", async ({ page }) => {
  await page.goto("/archive");
  await page.waitForTimeout(2500);
  await page.getByText("Old City Evening, Charminar (demo document)").click();
  await page.waitForTimeout(2500);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(2000);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(2000);
});

test("v8 multilingual story", async ({ page }) => {
  await page.goto("/stories/story-chandni-1");
  await page.waitForTimeout(2500);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(1500);
  const det = page.locator("summary", { hasText: /en-IN|English|hi-IN|bn-IN|ta-IN/ }).first();
  await det.click({ timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(2000);
});

test("v9 map outro", async ({ page }) => {
  await page.goto("/map");
  await page.waitForSelector(".leaflet-tile-loaded", { timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.mouse.wheel(0, -800);
  await page.waitForTimeout(3000);
});
