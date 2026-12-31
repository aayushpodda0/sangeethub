import { expect, test } from "@playwright/test";

const DEMO_EMAIL = "listener@sangeethub.local";
const DEMO_PASSWORD = process.env.SEED_LISTENER_PASSWORD;
if (!DEMO_PASSWORD)
  throw new Error("Set SEED_LISTENER_PASSWORD before running authenticated E2E tests.");

test("signs in with the demo account and reaches the home dashboard", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Email").fill(DEMO_EMAIL);
  await page.getByLabel("Password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: /sign in|log in/i }).click();

  await expect(page).toHaveURL(/\/home/);
  await expect(page.getByText(/good to see you/i)).toBeVisible();
});

test("dashboard shelves, mix, album saves and persistent search playback", async ({ page }) => {
  await page.route("https://samplelib.com/**", (route) =>
    route.fulfill({ path: "public/afterglow.mp3", contentType: "audio/mpeg" }),
  );
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO_EMAIL);
  await page.getByLabel("Password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByRole("region", { name: "Recently played" })).toBeVisible();
  const picks = page.getByRole("region", { name: "Picked for you" });
  await expect(page.getByText("Welcome back!")).toBeHidden();
  await expect(page.getByLabel("Toggle color theme").locator("svg:visible")).toHaveCount(1);
  await expect(picks.getByRole("button", { name: "Previous Picked for you" })).toBeDisabled();
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: test.info().outputPath("home-" + width + ".png") });
    }
  }
  await page.getByLabel("Toggle color theme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByLabel("Toggle color theme").locator("svg:visible")).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath("home-light.png") });
  await picks.getByRole("button", { name: "Next Picked for you" }).click();
  await expect
    .poll(() => picks.getByRole("list").evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(20);
  await page.getByRole("button", { name: "Play mix" }).click();
  const bar = page.getByRole("region", { name: "Now playing" });
  await expect(bar.getByLabel("Pause", { exact: true })).toBeVisible();
  await picks.locator('[aria-haspopup="dialog"]').first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Play next")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const albums = page.getByRole("region", { name: "New releases" });
  const save = albums.locator('[aria-label^="Save album"][aria-pressed="false"]').first();
  const toggle = albums.getByRole("button", {
    name: (await save.getAttribute("aria-label"))!,
    exact: true,
  });
  await save.press("Space");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/^Saved:/)).toBeVisible();
  await expect(bar.getByLabel("Pause", { exact: true })).toBeVisible();
  await albums.locator('[aria-label^="Play album"]').first().click();
  await expect(albums.locator('[aria-label^="Pause album"]')).toBeVisible();
  await page.getByLabel("Search music").fill("a");
  await page.getByLabel("Search music").press("Enter");
  await expect(page).toHaveURL(/\/search\?q=a/);
  await expect(bar).toBeVisible();
});

test("shows a validation error for an unknown account", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Email").fill("nobody@sangeethub.local");
  await page.getByLabel("Password").fill("WrongPassword123");
  await page.getByRole("button", { name: /sign in|log in/i }).click();

  await expect(page).toHaveURL(/\/login/);
});

test("redirects an unauthenticated visitor away from a protected page", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/login/);
});
