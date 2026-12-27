# Load more lost ratings (2026-12-27)

Owner: "when I click Load more it starts refreshing and some of my ratings just disappear".

## What happened, reproduced on the live site

| Click | What the page did |
|---|---|
| 1st | "Latest you watched" vanished: `?limit=18` counted as a filter |
| 3rd | The 12 newest episodes vanished, two ratings turned into `?`, the page jumped 1,000 px |
| 7th to 9th | One rating went 5.0, `?`, 5.0, `?` |

**Cause:** "Load more" grows `limit`, and every `limit` is its own entry in Next's fetch
cache. `revalidate: 60` does not mean "at most 60 seconds old": the first visitor after that
still gets the OLD copy, days old on a quiet site, and only then is it refreshed.

## Fix

- Every read that shows a score is uncached: episode list, episode, channel grid,
  leaderboard, person. The API answers a list in ~210 ms from Bulgaria, almost all of it distance.
- The cache also hid short API dropouts, so a read whose connection drops is now asked once
  more (`retryDroppedReads`). Without it one blip broke the whole page (React error 441).
- Still cached: channels, topics, people, per-kind totals, the sitemap and the "similar
  episodes" picks. Scores there can lag behind.
- The latest row shows unless a real filter is set (`isDefault(filters)`).

## Also

- `GET /api/me/scores`: the member's own ratings as one map `{youtube_id: score}`. The latest
  row shows them as a star and a whole number, so they never read as the community average.
- Both nav bars: Channels, Episodes, Search (then Profile). Desktop had no Search
  entry since the old home page went away. The big search field is on top of `/channels`.

## Same day, second round

- `/channels` went back to the plain rows of the old home page: picture, name, episode count.
  The cards with one bar per episode and year are gone, and so are their seven grid reads.
- The leaderboard is out of the nav, the footer and the sitemap: "top rated" and "elite" had 0
  episodes on the live site. The page and API stay, for when there are enough ratings.

## Known limit

"Load more" stops at 100 episodes (`MAX_API_LIMIT`), so older ones are reached through the
filters, search or the channel grids.

Tests: `tests/live-scores.spec.ts`, `e2e/instant-feedback.spec.ts` 28.9 and 28.10,
`test_api_engagement.py`.
