/**
 * Section 28 - a click changes the screen before the server answers.
 *
 * Owner report, 2026-12-25: "when I click something to happen, the user
 * experience is really bad". The cause was never the server alone: every write
 * waited for a preflight, the write and a re-read before anything moved.
 *
 * So every test here HOLDS the write open and asserts the screen already
 * changed. On a fast local API the old code would pass a plain "it appears"
 * check. Each held request is counted, so none of this can pass vacuously.
 *
 * Nothing is written to the database: the writes are answered by the test.
 */
import type { Page, Route } from "@playwright/test";

import { copy } from "@/lib/copy";

import { apiJson, expect, test } from "./fixtures";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
};

async function episodeId(page: Page): Promise<string> {
  const list = await apiJson<{ items: { youtube_id: string }[] }>(
    page,
    "/api/episodes?limit=1",
  );
  expect(list.items[0], "the API returned no episode to open").toBeTruthy();
  return list.items[0]!.youtube_id;
}

/** Hold one kind of write until `release` is called, then answer it. */
async function holdWrite(page: Page, url: RegExp, method: string) {
  let hits = 0;
  let release!: (answer: { status: number; body: unknown }) => void;
  const answer = new Promise<{ status: number; body: unknown }>((resolve) => {
    release = resolve;
  });
  await page.route(url, async (route: Route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (request.method() !== method) return route.fallback();
    hits += 1;
    const { status, body } = await answer;
    return route.fulfill({
      status,
      headers: CORS,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  return { release, hits: () => hits };
}

const MOMENT = {
  id: 990001,
  timestamp_sec: 65,
  label: "Историята с колата",
  score: 0,
  created_at: "2026-12-25T10:00:00Z",
  author: "demo",
  is_mine: true,
};

test("28.1 a rating closes the sheet and shows before the server answers", async ({
  page,
}) => {
  await page.goto(`/e/${await episodeId(page)}`);
  const write = await holdWrite(page, /\/api\/episodes\/[^/]+\/rating$/, "PUT");

  await page.getByRole("button", { name: copy.episode.rate }).first().click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("radio").nth(7).click();
  await sheet.getByRole("button", { name: copy.rating.save }).click();

  await expect(sheet).toHaveCount(0);
  await expect.poll(write.hits).toBe(1);
  write.release({
    status: 200,
    body: {
      score: 8,
      episode_id: 1,
      public_score: 8,
      elite_score: null,
      rating_count: 1,
      elite_rating_count: 0,
    },
  });
  await expect(page.getByText(copy.rating.savedToast)).toBeVisible();
});

test("28.2 a new moment is in the list before the server answers, and can be edited", async ({
  page,
}) => {
  const id = await episodeId(page);
  // The re-read after the write must know the row, like the real API would.
  let current = MOMENT;
  let saved = false;
  let ownershipReads = 0;
  await page.route(/\/api\/episodes\/[^/]+\/moments$/, (route) =>
    route.request().method() === "GET" && saved
      ? route.fulfill({ status: 200, headers: CORS, json: [current] })
      : route.fallback(),
  );
  await page.route(/\/api\/episodes\/[^/]+\/me$/, async (route) => {
    if (route.request().method() !== "GET" || !saved) return route.fallback();
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), my_moment_ids: [MOMENT.id] },
    });
    ownershipReads += 1;
  });
  const add = await holdWrite(page, /\/api\/episodes\/[^/]+\/moments$/, "POST");
  const edit = await holdWrite(page, /\/api\/moments\/990001$/, "PATCH");

  await page.goto(`/e/${id}`);
  await page.getByRole("button", { name: copy.episode.momentAdd }).click();
  await page.getByPlaceholder(copy.episode.momentTimePlaceholder).fill("1:05");
  await page.getByPlaceholder(copy.episode.momentWhatPlaceholder).fill(MOMENT.label);
  await page.getByRole("button", { name: copy.episode.momentSave, exact: true }).click();

  await expect(page.getByText(MOMENT.label)).toBeVisible();
  await expect.poll(add.hits).toBe(1);
  // No id yet, so nothing to edit or delete.
  await expect(page.getByRole("button", { name: copy.episode.momentEdit })).toHaveCount(0);

  saved = true;
  add.release({ status: 201, body: MOMENT });
  await page.getByRole("button", { name: copy.episode.momentEdit }).click();

  const label = page.getByPlaceholder(copy.episode.momentWhatPlaceholder);
  await expect(label).toHaveValue(MOMENT.label);
  await expect(page.getByPlaceholder(copy.episode.momentTimePlaceholder)).toHaveValue("1:05");
  await label.fill("Историята с влака");
  await page.getByRole("button", { name: copy.episode.momentEditSave, exact: true }).click();

  await expect(page.getByText("Историята с влака")).toBeVisible();
  await expect.poll(edit.hits).toBe(1);
  current = { ...MOMENT, label: "Историята с влака" };
  edit.release({ status: 200, body: current });
  await expect(page.getByText(copy.episode.momentEdited)).toBeVisible();
  // One re-read per write. Removing the routes under the second one answers it
  // twice ("Route is already handled"), so it has to finish first.
  await expect.poll(() => ownershipReads).toBeGreaterThanOrEqual(2);
  await page.unrouteAll({ behavior: "wait" });
});

test.describe("when the save fails", () => {
  test.use({ allowedConsoleErrors: [/Failed to load resource.*500/] });

  test("28.3 a moment that did not save leaves the list and gives the text back", async ({
    page,
  }) => {
    const write = await holdWrite(page, /\/api\/episodes\/[^/]+\/moments$/, "POST");
    await page.goto(`/e/${await episodeId(page)}`);
    await page.getByRole("button", { name: copy.episode.momentAdd }).click();
    await page.getByPlaceholder(copy.episode.momentWhatPlaceholder).fill(MOMENT.label);
    await page.getByRole("button", { name: copy.episode.momentSave, exact: true }).click();
    await expect(page.getByText(MOMENT.label)).toBeVisible();
    await expect.poll(write.hits).toBe(1);

    write.release({ status: 500, body: { detail: "boom" } });

    await expect(page.getByPlaceholder(copy.episode.momentWhatPlaceholder)).toHaveValue(
      MOMENT.label,
    );
    await expect(page.locator("form").getByRole("alert")).toBeVisible();
    await expect(page.getByText(MOMENT.label)).toHaveCount(0);
  });
});

test("28.4 a suggested person is listed before the server answers", async ({ page }) => {
  const write = await holdWrite(page, /\/participants\/batch$/, "POST");
  await page.goto(`/e/${await episodeId(page)}`);

  await page.getByRole("button", { name: copy.episode.castAdd }).click();
  await page.getByRole("button", { name: copy.episode.castPick }).first().click();
  // Typed once, in the search box. The suggest row carries it into the form.
  await page.getByPlaceholder(copy.picker.search).fill("Тестов Човек");
  await page.getByRole("option", { name: copy.picker.customNamed("Тестов Човек") }).click();
  await expect(page.getByPlaceholder(copy.episode.castCustomPlaceholder)).toHaveValue(
    "Тестов Човек",
  );
  await page.getByRole("button", { name: copy.episode.castSubmitAll(1) }).click();

  await expect(page.locator("li", { hasText: "Тестов Човек" })).toBeVisible();
  await expect.poll(write.hits).toBe(1);
  write.release({ status: 201, body: [] });
  await expect(page.getByText(copy.episode.castProposed)).toBeVisible();
});

test("28.5 an episode you opened is one tap away from the front page", async ({ page }) => {
  const id = await episodeId(page);
  await page.goto("/episodes");
  await page.evaluate(() => localStorage.clear());

  await page.goto(`/e/${id}`);
  await expect(page.locator("h1")).toBeVisible();
  await page.goto("/");

  const rail = page.getByTestId("latest-watched");
  await expect(rail.locator(`a[href="/e/${id}"]`)).toHaveCount(1);

  // Filtering means looking for something else, so the row steps aside.
  await page.goto("/episodes?sort=oldest");
  await expect(page.locator('main a[href^="/e/"]').first()).toBeVisible();
  await expect(rail).toHaveCount(0);
});

test("28.9 the latest row carries my rating and survives Load more", async ({ page }) => {
  const list = await apiJson<{
    items: { youtube_id: string; title: string; channel_name: string }[];
    meta: { has_more: boolean };
  }>(page, "/api/episodes?limit=9&sort=newest");
  const [rated, unrated] = list.items;
  expect(unrated, "two episodes are needed").toBeTruthy();
  expect(list.meta.has_more, "nothing to load more of").toBe(true);

  let asked = 0;
  await page.route(/\/api\/me\/scores$/, (route) => {
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: CORS });
    }
    asked += 1;
    return route.fulfill({
      headers: CORS,
      json: { scores: { [rated!.youtube_id]: 8 } },
    });
  });
  await page.addInitScript(
    (items) =>
      window.localStorage.setItem("podcast-index.recent-episodes", JSON.stringify(items)),
    [rated!, unrated!].map((item) => ({
      youtubeId: item.youtube_id,
      title: item.title,
      channelName: item.channel_name,
      openedAt: Date.now(),
    })),
  );

  await page.goto("/episodes");
  const row = page.getByTestId("latest-watched");
  const card = (id: string) => row.locator(`a[href="/e/${id}"]`);
  await expect(card(rated!.youtube_id).getByTestId("my-score")).toContainText("8");
  await expect(card(unrated!.youtube_id)).toBeVisible();
  await expect(card(unrated!.youtube_id).getByTestId("my-score")).toHaveCount(0);
  expect(asked).toBeGreaterThan(0);

  await page.getByRole("link", { name: copy.browse.loadMore }).click();
  await page.waitForURL(/limit=18/);
  await expect(page.locator("main .grid a[href^='/e/']")).toHaveCount(18);
  await expect(card(rated!.youtube_id).getByTestId("my-score")).toContainText("8");
});

test("28.10 both nav bars start with Channels, and Channels opens with search", async ({
  page,
  isMobile,
}) => {
  await page.goto("/channels");
  const nav = page.getByRole("navigation", {
    name: isMobile ? copy.nav.primaryNav : copy.nav.sectionNav,
  });
  const hrefs = await nav
    .getByRole("link")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  expect(hrefs).toEqual(["/channels", "/episodes", "/search", ...(isMobile ? ["/me"] : [])]);
  await expect(
    page.getByRole("main").getByRole("button", { name: copy.search.trigger }),
  ).toBeVisible();
});
