import { test, expect } from "@playwright/test";

test("guest playback advances, can seek, loop, mute, restart and switch visualizers", async ({
  page,
}) => {
  const history: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/history")) history.push(req.method());
  });
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const audio = page.locator("main audio");
  const time = () => audio.evaluate((e: HTMLAudioElement) => e.currentTime);
  await button("Play preview").click();
  await expect.poll(time).toBeGreaterThan(0.5);
  await button("Pause preview").click();
  await expect.poll(() => audio.evaluate((e: HTMLAudioElement) => e.paused)).toBe(true);
  await button("Mute preview").click();
  await expect(audio).toHaveJSProperty("muted", true);
  await button("Loop preview").click();
  await expect(audio).toHaveJSProperty("loop", true);
  await page.getByLabel("Seek preview").fill("31.5");
  await expect.poll(time).toBeGreaterThan(31);
  await button("Play Afterglow").click();
  await expect.poll(time).toBeLessThan(5);
  await button("Pause Afterglow").click();
  await button("Restart preview").click();
  await expect.poll(time).toBe(0);
  for (const mode of ["Waves", "Globe", "Orbit"]) {
    await button(mode).click();
    await expect(button(mode)).toHaveAttribute("aria-pressed", "true");
  }
  expect(history).toEqual([]);
});

test("guest preview fits phone, tablet and desktop with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
    expect(
      await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth),
      "Content at " + width + "px",
    ).toBe(true);
    if ([375, 1280].includes(width)) {
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.screenshot({
        path: test.info().outputPath("preview-" + width + ".png"),
        fullPage: true,
      });
    }
  }
  await page.getByLabel("Toggle color theme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveCSS("color", "rgb(98, 43, 36)");
  await page.mouse.move(0, 0);
  await page.screenshot({ path: test.info().outputPath("preview-light.png"), fullPage: true });
});
