import { randomUUID } from "node:crypto";
import { test, expect, type APIRequestContext } from "@playwright/test";

async function signup(request: APIRequestContext) {
  const username = "qa_" + randomUUID().slice(0, 8);
  const email = username + "@sangeethub.local";
  const password = randomUUID() + "Az1";
  const signup = await request.post("/api/auth/signup", {
    data: { name: "QA Listener", username, email, password },
  });
  expect(signup.status()).toBe(201);
  const { csrfToken } = await (await request.get("/api/auth/csrf")).json();
  await request.post("/api/auth/callback/credentials", {
    form: { email, password, csrfToken, json: "true" },
  });
  expect((await (await request.get("/api/auth/session")).json()).user.email).toBe(email);
}

test("new listeners get catalog picks without invented history", async ({ page }) => {
  await signup(page.request);
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "Discovery mix" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Set preferences" })).toHaveAttribute("href", "/onboarding");
  await expect(page.getByRole("region", { name: "Recently played" })).toHaveCount(0);
  const picks = page.getByRole("region", { name: "Popular picks" });
  const like = picks.locator('button[aria-label^="Like "]').first();
  const label = await like.getAttribute("aria-label");
  const duplicates = page.getByRole("button", { name: label!, exact: true });
  await expect(duplicates).toHaveCount(2);
  await like.click();
  await expect(duplicates.last()).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/^Liked:/)).toBeVisible();
});

test("independent listeners can collaborate without losing appends or duplicating tracks", async ({
  page,
  browser,
  baseURL,
}) => {
  const guest = await browser.newContext({ baseURL });
  try {
    const a = page.request,
      b = guest.request;
    await Promise.all([signup(a), signup(b)]);
    const {
      data: { tracks },
    } = await (await a.get("/api/search?q=a")).json();
    const created = await a.post("/api/playlists", { data: { name: "Together " + Date.now() } });
    const url = "/api/playlists/" + (await created.json()).data.id;
    expect((await a.patch(url, { data: { isCollaborative: true } })).ok()).toBeTruthy();
    const invite = await a.post(url + "/invite");
    const joined = await b.post("/api/playlists/join/" + (await invite.json()).data.token);
    expect(joined.ok()).toBeTruthy();
    const add = (client: APIRequestContext, index: number) =>
      client.post(url + "/tracks", { data: { trackId: tracks[index].id } });
    const results = await Promise.all([add(a, 0), add(b, 1), add(a, 2), add(b, 2)]);
    expect(results.map((r) => r.status()).sort()).toEqual([201, 201, 201, 409]);
    const entries = async () =>
      (await (await a.get(url)).json()).data.tracks as {
        playlistTrackId: string;
        position: number;
      }[];
    const original = await entries();
    expect(original.map((t) => t.position)).toEqual([0, 1, 2]);
    expect((await a.delete(url + "/tracks/" + original[1].playlistTrackId)).ok()).toBeTruthy();
    expect((await add(b, 3)).status()).toBe(201);
    const ids = (await entries()).map((t) => t.playlistTrackId).reverse();
    expect(
      (await b.patch(url + "/tracks/reorder", { data: { orderedPlaylistTrackIds: ids } })).status(),
    ).toBe(200);
    expect((await entries()).map((t) => t.playlistTrackId)).toEqual(ids);
    await page.goto("/insights");
    const sample = { trackId: tracks[0].id, playbackId: randomUUID() };
    const record = (listenedMs: number) =>
      a.post("/api/history", { data: { ...sample, listenedMs } });
    const writes = await Promise.all([record(1000), record(2500), record(2500), record(500)]);
    expect(writes.map((r) => r.status()).sort()).toEqual([200, 200, 200, 201]);
    expect(
      (
        await a.post("/api/history", {
          data: { ...sample, trackId: tracks[1].id, listenedMs: 3000 },
        })
      ).status(),
    ).toBe(409);
    expect((await (await a.get("/api/insights")).json()).data).toMatchObject({
      totalPlays: 1,
      totalListeningSeconds: 2.5,
    });
    expect((await (await b.get("/api/insights")).json()).data.totalPlays).toBe(0);
    const recommendations = (await (await a.get("/api/recommendations")).json()).data
      .recommendations;
    expect(recommendations.length).toBeGreaterThan(0);
    for (const item of recommendations) expect(item.explanation.code).not.toBe("SIMILAR_LISTENERS");
    await page.reload();
    await expect(page.getByText("Measured listening time")).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("insights.png"), fullPage: true });
  } finally {
    await guest.close();
  }
});
test("party clients synchronize, recover from blocked autoplay and rejoin", async ({
  page,
  browser,
  baseURL,
}) => {
  const guest = await browser.newContext({ baseURL });
  try {
    await Promise.all([signup(page.request), signup(guest.request)]);
    const other = await guest.newPage();
    for (const client of [page, other]) {
      await client.route("https://samplelib.com/**", (r) =>
        r.fulfill({ path: "public/afterglow.mp3", contentType: "audio/mpeg" }),
      );
    }
    // Keep normal decoding, but model a browser requiring a user gesture once.
    await other.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      let blocked = true;
      HTMLMediaElement.prototype.play = function () {
        if (blocked) {
          blocked = false;
          return Promise.reject(new DOMException("Gesture required", "NotAllowedError"));
        }
        return play.call(this);
      };
    });
    const created = await page.request.post("/api/party", { data: { name: "QA Room" } });
    const room = "/party/" + (await created.json()).data.roomCode;
    await Promise.all([page.goto(room), other.goto(room)]);
    for (const client of [page, other])
      await expect(client.getByRole("heading", { name: "QA Room" })).toBeVisible();
    await page.getByLabel("Search tracks to add to queue").fill("a");
    await page.getByRole("button", { name: "Add", exact: true }).first().click();
    await expect(other.getByLabel("Vote up")).toBeVisible();
    await other.getByLabel("Vote up").click();
    await expect(other.getByLabel("Vote up")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Vote up")).toHaveAttribute("aria-pressed", "false");
    await page.getByLabel("Skip to next track").click();
    await other.getByRole("button", { name: "Resume room audio" }).click({ timeout: 10000 });
    const media = (client: typeof page) => client.locator("main audio");
    const position = (client: typeof page) =>
      media(client).evaluate((e: HTMLAudioElement) => e.currentTime);
    await expect.poll(() => position(other)).toBeGreaterThan(0.5);
    await expect
      .poll(async () => Math.abs((await position(page)) - (await position(other))))
      .toBeLessThan(1.5);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await expect(media(other)).toHaveJSProperty("paused", true);
    await guest.setOffline(true);
    await expect(other.getByRole("button", { name: "Reconnect" })).toBeVisible({ timeout: 12000 });
    await guest.setOffline(false);
    await expect(other.getByRole("button", { name: "Reconnect" })).toHaveCount(0);
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(media(other)).toHaveJSProperty("paused", false);
  } finally {
    await guest.close();
  }
});
test("a failed source records nothing, then a retry and natural repeats record measured playback", async ({
  page,
}) => {
  await signup(page.request);
  let unavailable = true;
  await page.route("https://samplelib.com/**", (route) =>
    unavailable
      ? route.fulfill({ status: 404 })
      : route.fulfill({
          status: 302,
          headers: { location: new URL("/afterglow.mp3", page.url()).href },
        }),
  );
  const {
    data: { tracks },
  } = await (await page.request.get("/api/search?q=a")).json();
  await page.goto("/tracks/" + tracks[0].id);
  const player = page.getByRole("region", { name: "Now playing", exact: true });
  const stats = async () => (await (await page.request.get("/api/insights")).json()).data;
  await page
    .getByRole("button", { name: "Play " + tracks[0].title, exact: true })
    .first()
    .click();
  await expect(player.getByRole("alert")).toBeVisible();
  expect((await stats()).totalPlays).toBe(0);
  unavailable = false;
  await player.getByRole("button", { name: "Play", exact: true }).click();
  const seek = player.getByLabel("Seek", { exact: true });
  await expect.poll(async () => Number(await seek.inputValue())).toBeGreaterThan(0);
  await player.getByLabel("Repeat: off").click();
  for (const count of [2, 3]) {
    if (count === 3) await player.getByLabel("Repeat: all").click();
    await seek.fill("31");
    await expect.poll(async () => Number(await seek.inputValue())).toBeGreaterThan(30);
    await expect.poll(async () => (await stats()).totalPlays).toBe(count);
    await expect.poll(async () => Number(await seek.inputValue())).toBeLessThan(10);
  }
  await player.getByRole("button", { name: "Pause", exact: true }).click();
  const measured = await stats();
  expect(measured.totalListeningSeconds).toBeGreaterThan(0);
  expect(measured.totalListeningSeconds).toBeLessThan(25);
  await player.getByLabel("Toggle queue").click();
  await expect(player.getByLabel("Playback queue")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(player.getByLabel("Playback queue")).toHaveCount(0);
});
