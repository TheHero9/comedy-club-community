# 📊 STATUS

**Updated:** 2026-12-26
**Overall:** 🚀 **LIVE AGAIN since 2026-10-30, lean** (no Celery worker or Beat, no nightly index rebuilds, AI training crawlers blocked; ~$26 to ~$15/month by the October measurements): [`specs/27-lean-production/01-cost-cuts.md`](../specs/27-lean-production/01-cost-cuts.md). Production is the master copy again: 1,883 episodes, 64,093 transcript segments. Switched off 2026-10-13 to 2026-10-30 ([`specs/10-deployment/03-switched-off.md`](../specs/10-deployment/03-switched-off.md)). Before that: 🚀 **LIVE IN PRODUCTION at https://comedycommunity.club** (2026-08-15). Web on Vercel, API + Celery + Postgres + Redis + Meilisearch on Railway, Clerk production auth, 7 channels / **1,862** episodes / 579 transcripts served (100 non-podcast clips removed 08-15). Launch smoke test 13/13. Full topology and the six deployment gotchas: [`specs/10-deployment/`](../specs/10-deployment/01-production-setup.md).

> 🔒 **2026-12-26: security pass built** (atomic rate limit, token origin check, uploads judged by
> their bytes, Next.js 16.5.3, weekly package check). Whether the API runs it: compare
> `/api/health` with `git log`. Spec: [`specs/29-security-pass/`](../specs/29-security-pass/01-bypasses-and-fixes.md).

> 🚀 **2026-12-25: instant clicks + performance pass, LIVE** (API `282e8ad`, web `2b921ba`). Optimistic
> writes everywhere, own moments editable, front page is `/episodes` with "Latest you
> watched", fewer Clerk lookups, indexing out of the request, caption re-checks in the sync.
> Spec: [`specs/28-instant-clicks/`](../specs/28-instant-clicks/01-every-click-answers.md).

> 🆕 **2026-10-30: the catalogue is current again, locally.** `manage.py sync_new_episodes`
> added the 21 episodes uploaded since 2026-08-15 (20 with transcripts, +2,760 segments):
> **1,883** episodes, **64,093** segments, both indexes equal to Postgres. Before the run
> the 2026-10-13 production backup was restored into local, so the local DB now holds
> everything production held (8 users, 6 ratings, 23 moments) and is the master copy
> while production is off. The previous local DB is kept as `podcast_local_20261030`.
> Spec: [`specs/26-new-episode-pipeline/02-implementation-plan.md`](../specs/26-new-episode-pipeline/02-implementation-plan.md).

> ⚠️ Still deferred before the membership-verification flow is used by real users:
> R2 + signed URLs for verification screenshots (`NEXT_TIME.md` § Security).

> 🆕 **2026-08-11 hardening sweep:** 7 real bugs found and fixed, including the
> root cause of the "unexplained flaky E2E" recorded below on 2026-08-10 - it was
> **Postgres connection exhaustion**, disguised as a data mismatch by Next's
> stale fetch cache. Full write-up: [`specs/09-edge-case-hardening/`](../specs/09-edge-case-hardening/01-findings.md).

> Wave definitions live in [`specs/01-initial-build/01-waves.md`](../specs/01-initial-build/01-waves.md).

---

## Wave board

| # | Wave | Status | Notes |
|---|------|--------|-------|
| 1 | Monorepo + infra skeleton | ✅ | Postgres/Redis/Meili healthy |
| 2 | Django API foundation | ✅ | Ninja + OpenAPI + health |
| 3 | Domain models + admin | ✅ | 17 models, 27 tables |
| 4 | Ingestion: yt-dlp backfill | ✅ | 74 episodes, 0 errors |
| 5 | Celery + scheduled sync | 🟡 | Worker + beat + 9 tasks LIVE. Data API path awaits `YOUTUBE_API_KEY`; yt-dlp fallback active. |
| 6 | Next.js foundation + typed client | ✅ | Next 16 App Router + Tailwind v4 + shadcn/ui + `@ccc/api-types` generated from OpenAPI. `typecheck`/`lint`/`build` green, home page renders live `/api/health`. |
| 7 | Public browse (SEO) | ✅ | Home, channels, channel + **ratings grid**, episode detail, browse, search. All Server Components. |
| 8 | Clerk auth end to end | ✅ | **Complete 2026-08-15.** Clerk production instance on comedycommunity.club; frontend via pluggable ViewerAuthProvider (keyless builds keep the dev identity, so the suite runs unchanged). |
| 9 | Ratings, watch log, favorites | ✅ | |
| 10 | Membership + verification + scores | ✅ | |
| 11 | Community content | ✅ | |
| 12 | Meilisearch | ✅ | Bulgarian typo tolerance verified |
| 13 | People, moderation, leaderboards | ✅ | |
| 14 | **Visual redesign** | ✅ | Whole frontend rebuilt from `Designs/design_handoff_podcast_index/`. All 10 routes, dark + light, Bulgarian copy, transposed mobile ratings grid. See [`specs/07-visual-redesign/`](../specs/07-visual-redesign/01-implementation.md). |
| 15 | **Post-launch UX pass** | ✅ | **2026-08-15.** The owner's first full walkthrough of the live site, turned into 31 tracked items and all 31 built - including EN/BG i18n with **English as the new default**, a curated channel order, a title-first search split with working pagination, and the Clerk identity bug that showed a raw `user_...` id as both name and handle. See [`specs/11-ux-feedback/`](../specs/11-ux-feedback/01-backlog.md). |
| 16 | **Search honesty + memberships + full-view grid** | ✅ | **2026-08-16.** Three lying counts on `/search` fixed and multi-word matching made loose-but-labelled; self-managed channel memberships whose month count is **derived, never stored**; the profile-icon ladder (machinery only, artwork pending); the fullscreen channel grid replacing "Fit to screen". See [`specs/12-search-and-memberships/`](../specs/12-search-and-memberships/01-search-counts-and-matching.md). |
| 17 | **UX feedback, round 3** | ✅ | **2026-08-16.** Fourteen items from the owner's walkthrough the same day. Machine-suggested topic labels are now visibly distinct from members' (`is_auto`, derived from `added_by` - no new column); the header avatar follows the icon picker; icons on every section heading; `/search` centred on its field with a real submit button and no scroll reset on "load more"; the description always collapsed; the watched button stops claiming you have watched an episode you have not. **The fullscreen grid shipped in wave 16 is deleted** - the cell count is the problem, not the viewport. See [`specs/13-ux-feedback-round-3/`](../specs/13-ux-feedback-round-3/01-changes.md). |

Legend: ⬜ not started · 🔵 in progress · 🟡 partial/blocked · ✅ done

---

## 🆕 2026-08-16

**Search: every number on the page is now exact and named.** The owner searched
`царичи`, got a heading saying "2 episodes" over eight cards and a line
advertising 13 spoken episodes above six of them. Three independent defects:
the heading counted only the label half; "13 episodes" was an artefact of a
**segment** page size rather than an episode count; and the spoken section was
capped at six with no "load more". `/api/search/transcripts` now pages over
episodes (Meilisearch `distinct`), all counts come from exhaustive
`page`/`hitsPerPage` rather than `estimatedTotalHits` (which reported 3,852
distinct episodes on a 1,961-episode catalogue), and both halves paginate.

**Search: loose matching, labelled.** `matchingStrategy: "frequency"` replaces
Meilisearch's `last`, which threw away the last word typed - in Bulgarian
usually the noun. Hits that matched only some words are kept but rendered in
their own "Partial matches" section, with the boundary computed exactly from the
strict match count rather than guessed.

**Memberships are self-managed.** `/me/memberships`: pick a channel, enter your
month count and renewal day once. 🚨 The count is **derived from a single
`member_since` anchor on every read**, so it ticks over on renewal day with no
nightly job to fail. A claim earns the badge and the profile icons; only an
admin-verified membership feeds the Elite score.

**Profile icons: machinery shipped, artwork pending.** Catalogue +
unlock-by-months-per-channel + picker + server-side enforcement are all live
against `podcast/data/avatar_icons.py`, which currently holds one placeholder.
Adding the real icons is an append to that tuple - no migration, no code.

**The channel grid gained a fullscreen "Full view"** (years as columns, episodes
down, nothing scrolls) and lost "Fit to screen", which scaled the grid without
shrinking its container and so added a page scrollbar over empty space.
⚠️ **"Full view" was itself removed the same day** - see the round-3 entry below.

Migration `0007` adds two nullable/blank columns
(`ChannelMembership.renewal_day`, `UserProfile.avatar_key`).

Gates: **1,485 pytest + 210 Vitest + 391 Playwright green**, ruff clean, no
migration drift, and all 35 perf budgets pass - `web:search-broad` came back
inside budget at 170.6 KB (was a waived 193.1 KB against 180 KB), so its waiver
was deleted per the ratchet rule.

### 🚀 Deployed to production 2026-08-16, commit `94247cc`

All three Railway services rebuilt from that commit by hand (`api` first, then
`celery-worker`, then `celery-beat` - the workers bake code into their own
images, and only `api` carries the migration). Migration `0007` applied cleanly:
`Applying podcast.0007_channelmembership_renewal_day_userprofile_avatar_key... OK`.

**The API now reports which commit it is running**, which is how this was
verified and how every future deploy should be:

```
$ curl -s https://api.comedycommunity.club/api/health
{"status":"ok", ..., "version":"94247cc"}
```

Production smoke test, all green: exact search counts (`царичи` → 2 labelled,
13 spoken episodes, all 13 reachable), loose matching labelled correctly
(`историята с колата` → 4 full + 11 partial), all 20 avatar images served,
`/me/avatars` 401s rather than 500s, the fullscreen grid renders 1,225 cells
with zero inner scroll, and no console errors.

⚠️ **Automatic API deploys are written but NOT armed.** `.github/workflows/deploy-api.yml`
is `workflow_dispatch`-only until a `RAILWAY_TOKEN` secret exists, so **a push
to `main` still deploys the web only** and the API needs a manual trigger. See
[`specs/10-deployment/02-auto-deploy.md`](../specs/10-deployment/02-auto-deploy.md).

---

## 🔄 Wave 17 - UX feedback, round 3 (2026-08-16)

The owner walked the app the same day wave 16 shipped. Fourteen items, all
built. Full write-up: [`specs/13-ux-feedback-round-3/`](../specs/13-ux-feedback-round-3/01-changes.md).

**Machine labels no longer masquerade as community labels.** All 2,565 topic
links in the catalogue were written by `import_topic_labels` and rendered
exactly like a member's. Auto chips are now dashed with a spark and a line of
copy. 🚨 `is_auto` is **derived from `added_by`**, not a new column - the system
account already exists so `--clear` can be exact, and a second stored copy would
drift. 🚨 `added_by IS NULL` means a **deleted member**, never the machine.

**"Full view" is gone, one day after shipping.** It fit 1,225 cells in one frame
with no inner scroll and passed six E2E tests, and it still read as noise at
that density. The lesson is that "the whole channel at once" is a cell-count
problem; shrinking the viewport cannot solve it. Removing the overlay took the
flagship channel page from **916 KB to 841 KB** (it was a Client Component).

**The rest:** the header avatar follows the icon picker (it reads the same
`["me"]` query the picker invalidates); `lucide-react` marks on every page and
section heading; `/search` centred on its field with the topics drawer deleted
and a real submit button added; `scroll={false}` on both load-more links; the
episode description always collapsed rather than sometimes; the channel avatar
on membership rows; the avatar itself opens the profile editor; and the watched
button no longer says "Watched" with a red tick while the episode is unwatched.

**No migration.** Every change is additive on the API side or presentational.

Gates: **1,679 pytest + 210 Vitest + 386 Playwright green** (5 pre-existing
skips), ruff clean, no migration drift, 35/35 perf budgets pass.

⚠️ Two false alarms during verification, both environmental: a `next start`
left over from an earlier session owned port 3200 (so every probe hit a stale
build and `scroll={false}` looked broken), and the long-running `next dev` on
3000 had exhausted its heap.

✅ **The first is now impossible to repeat silently.** `npm run serve`
(`scripts/serve-local.mjs`) frees the port by pid, builds, starts, and compares
the build id in the served HTML against `apps/web/.next/BUILD_ID`, **exiting
non-zero on a mismatch**. Starting a local web server by hand is a documented
mistake. Same idea as `/api/health` reporting its commit.

**Process rulings, same day:** the full E2E suite runs before a **push**, not on
every iteration (scoped specs while working, even for `lib/copy.ts`); no visual
screenshot walkthroughs (the owner reviews the result); the benchmark stays.

---

## ✅ Verification evidence

**Every claim below is a committed, re-runnable test.** Run them all with
`npm run test` from the repo root.

Before 2026-08-08 this section listed manual, throwaway checks. They were real
checks, but nothing in the repo could repeat them, so the next change silently
un-verified the app. `specs/02-test-hardening/` replaced them with automated
suites; the counts here come from actual runs.

### Automated suites

| Suite | Command | Result |
|-------|---------|--------|
| Backend | `cd apps/api && uv run pytest -q` | **423 passed** |
| Frontend unit + contract | `cd apps/web && npx vitest run` | **166 passed** (19 of them the perf budgets, which skip if no server is up) |
| Frontend E2E | `cd apps/web && npx playwright test` | **369 passed** (desktop 1280x800 + mobile 390x844, against a production build) |
| Everything, cold start | `npm run test` | **958 passed** |
| Performance | `npm run benchmark` | See `specs/05-performance/` |
| Static gates | `npx turbo typecheck lint build` | **4/4 successful** |
| Python lint | `cd apps/api && uv run ruff check .` | All checks passed |

### What the suites actually pin down

| Area | Guarded by |
|------|-----------|
| 7 routes render with live data | `e2e/public-browse.spec.ts` |
| Dead channel + episode URLs return a **hard 404** | `e2e/status-codes.spec.ts`, incl. a structural guard that no `app/loading.tsx` exists |
| Ratings grid matches the API cell for cell | `e2e/ratings-grid.spec.ts` - walks every cell, pins identity by `href` + `aria-label` |
| Bulgarian search, incl. typo tolerance and mojibake | `e2e/search.spec.ts` |
| Typed client: every status, timeout, abort, parse, verb, Cyrillic round trip | `tests/api-client.spec.ts` |
| Score bands agree with `podcast/services/grid.py` | `tests/score-bands.spec.ts` - parses the Python thresholds |
| No hardcoded UI strings, no em-dash, no emoji in JSX | `tests/copy.spec.ts` (exact-match ratchet, currently empty) |
| Committed `generated.ts` matches live OpenAPI | `tests/contract.spec.ts` + `scripts/check-api-types-drift.mjs` |
| Dark theme on first paint; **all three** families loaded with Cyrillic coverage | `e2e/invisible-failures.spec.ts` |
| Both ratings-grid orientations match the API cell for cell | `e2e/ratings-grid.spec.ts` 3.1-3.4 |
| The mobile transpose keeps its promises: no page scroll, no grid scroll, 44px cells | `e2e/ratings-grid.spec.ts` 3.10 |
| Every episode of a channel is a crawlable link on its grid page | `e2e/public-browse.spec.ts` 1.4c |
| No unexpected browser console errors on any route | `e2e/fixtures.ts` console guard, on by default |
| No horizontal page overflow at 390px | `e2e/invisible-failures.spec.ts` |
| Recheck-button toasts: healthy / degraded / unreachable / slow | `e2e/resilience.spec.ts` |
| axe: zero critical or serious violations, 7 routes x 2 viewports | `e2e/a11y.spec.ts` |
| Hostile query strings, NUL bytes, SQLi, traversal, emoji, 3 KB values on every route | `e2e/edge-cases.spec.ts` (55 cases x 2 viewports) |
| A NUL byte is a 400 everywhere, incl. a sweep over every parameterless GET | `podcast/tests/test_null_bytes.py` |
| A query that tokenizes to nothing returns 0 hits, not the catalogue | `podcast/tests/test_search_unsearchable_queries.py` |
| `CONN_MAX_AGE` stays 0 in dev and 600 in prod | `podcast/tests/test_db_connection_policy.py` |
| `seed_demo` is idempotent and `--clear` is its exact inverse | `podcast/tests/test_seed_demo.py` |
| The web `limit` clamp equals the API's `MAX_LIMIT` (parsed from the Python) | `tests/filter-model.spec.ts` |
| The four `/me/*` lists render; an unknown list is a hard 404 | `e2e/edge-cases.spec.ts` |
| Auth rejection, role matrix, rate limits, privacy, elite scoring | `podcast/tests/test_authz_matrix.py`, `test_rate_limits.py`, `test_privacy.py`, `test_scoring_elite.py` |

### Still verified manually (infrastructure, not app logic)

| Check | Result |
|-------|--------|
| `makemigrations --check` | No drift |
| Fresh-DB `migrate` | Clean, 27 tables |
| API endpoints registered | **39 paths / 48 operations** |
| Celery tasks registered | **9**, 3 beat schedules |
| Celery worker (Docker) | Live, executed real tasks through Redis |
| Reindex via broker | `74 indexed, 15 stale removed, 1.36s` |
| Degraded path (Redis stopped) | API `status: degraded`, `/status` renders Down; full recovery + Celery reconnect |

### 🎯 The product thesis, proven end to end

A community-contributed label makes an episode findable by words that appear **nowhere** in its title or description:

| Query | Total | Found target |
|-------|-------|--------------|
| `Смешни истории` (topic label) | 3 | ✅ |
| `смешни истори` (misspelled) | 3 | ✅ |
| `счупения хладилник` (moment label) | 1 | ✅ |
| `счупениа хладилнк` (misspelled) | 1 | ✅ |

This is exactly what the brief said should stand in for transcription. Demo data was removed afterwards; the DB is back to 74 episodes, 0 topics, 0 moments, 0 comments, 0 ratings.

### Search relevance (74 real episodes)

| Query | Backend | Hits | Top result |
|-------|---------|------|-----------|
| `Каспаров` | meilisearch | 1 | Историята на Каспаров... |
| `Каспарв` (dropped letter) | meilisearch | 1 | same ✅ |
| `евровизия` | meilisearch | 3 | Евровизия е постоянен скандал... |
| `еврвизия` (misspelled) | meilisearch | 3 | same ✅ |
| `zzznothing` | meilisearch | 0 | - |

---

## 🐛 Problems hit and fixed

### 1. 🚨 Postgres port collision (wave 1)

Two **native** PostgreSQL Windows services (16 and 18) already owned 5432/5433. Docker reported healthy, but host connections silently reached the *native* server: `password authentication failed`. Moved container Postgres to **54320**.

### 2. 🇧🇬 Cyrillic slugs would have collapsed (wave 3)

The canonical `models.py` used Django's default `slugify`, which strips non-ASCII and returns `""`. All 74 Bulgarian titles would have had empty slugs and collided on the unique constraint. Fixed with `bg_slugify(allow_unicode=True)`.

### 3. 🚨 Route collisions produced 404s and 405s (waves 7/11)

**Two instances of one root cause:** a path may only be owned by ONE router, and routes match in declaration order.

- `/topics/{slug}` was declared before `/topics/suggest`, so suggest resolved as `slug="suggest"` → **404**.
- `GET /episodes/{id}/comments` lived in `public.py` while `POST` lived in `community.py`. Django matched the first router, which only knew GET → **405** on every comment and moment POST.

Fixed by consolidating each path into one router, with `auth=None` per-operation on public reads. Both pinned by regression tests.

### 4. 🚨 `curl` from Git Bash silently destroys Cyrillic (wave 12)

**The most deceptive bug of the session.** Git Bash mangles non-ASCII argv before native `curl.exe` sees it, so `q=Каспаров` arrived as `q=????????`. `?` is a Meilisearch separator, so the query tokenized to nothing, became an empty search, and returned **every document**. It looked exactly like a catastrophic search-relevance failure. ASCII queries worked fine, which made it look Cyrillic-specific and therefore like an application bug. It was the shell. Documented in `CLAUDE.md`.

### 5. Meilisearch response keys are snake_case

My API wrapper read `estimatedTotalHits` (raw Meili camelCase) instead of the module's `estimated_total_hits`, silently falling back to `len(hits)` and reporting the **page size as the total**.

### 6. An empty search index answered every query with zero

A reachable-but-empty index looks identical to "nothing matches". Now, if Meilisearch returns 0 hits, the API confirms against Postgres before believing it, logs a warning naming `manage.py reindex`, and serves the Postgres results.

### 7. 🚨 A root `loading.tsx` turned every 404 into a soft 200

The Suspense boundary let Next flush the HTML shell with a 200 before pages resolved, so every `notFound()` became **200 + a blank page**. `/channels/does-not-exist` and `/e/BADID` both looked "fine" while being invisible failures. For a content site built to be indexed, crawlers would have treated every dead link as a real page. Fixed by scoping the skeleton to `app/status/`. Rule recorded in `CLAUDE.md`.

### 8. 🇧🇬 Fonts were latin-only, so every Bulgarian title would fall back

`Geist({ subsets: ["latin"] })` does not include Cyrillic. Every episode title and community label would have silently rendered in a system fallback font while the English chrome used Geist. Fixed to `["latin", "cyrillic"]`.

### 9. Eager Celery could have stalled every rating write

Dev runs `CELERY_TASK_ALWAYS_EAGER=True`, so a queued reindex runs **inline**. With `retry_backoff` and `max_retries=5`, a Meilisearch outage would have added ~30s to each rating write. Added `SEARCH_INDEXING_ENABLED`, off in tests, so the suite never needs a running search engine.

---

## 🏗️ What exists

```
apps/web/                              ← Next.js 16, all Server Components
├── app/
│   ├── page.tsx                       home: leaderboard + latest + channels
│   ├── channels/                      list + [slug] with the RATINGS GRID
│   ├── e/[youtubeId]/                 episode detail, OG tags, moments, comments
│   ├── episodes/                      browse: filters, sorts, pagination
│   ├── search/                        GET-form search, shareable URLs
│   └── status/                        API health
├── components/  grid/RatingsGrid · episode/EpisodeCard · shared/SiteHeader
└── lib/         api/client · api/podcast · score-bands · copy
packages/api-types/                    ← GENERATED from OpenAPI, never hand-written

apps/api/                              ← Django + Ninja, 39 endpoints
├── config/
│   ├── settings/  base | dev | prod | env
│   ├── api.py     ← single NinjaAPI, all routers registered here
│   ├── celery.py  ← 3 beat schedules
│   └── Dockerfile
├── podcast/
│   ├── models.py            17 models
│   ├── admin.py             full moderation backend
│   ├── slugs.py             🇧🇬 bg_slugify
│   ├── auth/                pluggable: dev | clerk + permissions
│   ├── api/                 public · me · community · moderation · search
│   ├── services/            ingestion · scoring · topics · indexing
│   ├── search/              client · documents · index  (Meilisearch)
│   ├── ingestion/           yt_dlp_backfill · thumbnails
│   ├── tasks.py             9 Celery tasks
│   ├── management/commands/ backfill_channel · reindex
│   └── tests/               208 tests
docs/    brief · canonical-models · schema-decisions · auth-decisions · STATUS
specs/   00-index · 01-initial-build/01-waves
tools/   youtube-metadata research probe
```

### API surface (38 endpoints)

| Group | Endpoints |
|-------|-----------|
| Public browse | channels, episodes (filter/sort/paginate), topics, people |
| Search | `/search` (Meili + Postgres fallback), `/search/suggest` |
| Leaderboards | top_rated, top_elite, most_rated, most_watched, most_commented |
| Me | profile, ratings, watch log, favorites, private tags, memberships |
| Community | comments, topics + votes, moments |
| Moderation | reports queue, resolve |

---

## ⚙️ Running it

```bash
docker compose up -d                       # postgres + redis + meilisearch
cd apps/api && uv run python manage.py runserver
```

| URL | What |
|-----|------|
| http://localhost:8000/admin/ | Moderation backend (create your own: `manage.py createsuperuser`) |
| http://localhost:8000/api/docs | All 38 endpoints, interactive |
| http://localhost:8000/api/health | Dependency check |

**Frontend:**
```bash
cd apps/web && npm run dev      # ⚠️ falls forward to :3001, port 3000 is taken
```

| URL | What |
|-----|------|
| http://localhost:3001/ | Home |
| http://localhost:3001/channels/ivan-kirkov | 🎬 **The ratings grid** |
| http://localhost:3001/search?q=Каспаров | Search |

**Demo data:** `manage.py seed_demo` adds 267 ratings, 190 topic labels, 119 moments, 120 comments across 7 Bulgarian demo users (4 verified, so elite scores differ from public). `--clear` removes it.

**Celery** (optional, dev runs tasks eagerly):
```bash
docker compose --profile workers up -d     # worker + beat
docker compose --profile workers down      # stop them
```

**Ports:** Postgres **54320**, Redis 6379, Meilisearch 7700, API 8000.

**Dev auth:** `Authorization: Bearer dev:<username>` provisions and authenticates that user. Local only - `prod.py` refuses to boot with it.

---

## 🔑 Awaiting from owner

| Item | Blocks | Severity |
|------|--------|----------|
| Clerk keys | Real auth (arch is done, one env var to swap) | 🟡 Medium |
| `YOUTUBE_API_KEY` | Data API sync (yt-dlp fallback works) | 🟢 Low |
| Remaining 4-6 channel URLs | Full backfill | 🟢 Low |
| R2 credentials | Screenshot storage (local disk works) | 🟢 Low |

---

## 📋 Decisions log

| Date | Decision |
|------|----------|
| 2026-08-08 | `models.py` is a suggestion, not a contract. Log deviations in `docs/02-schema-decisions.md`. |
| 2026-08-08 | 9 schema deviations implemented and logged. |
| 2026-08-08 | Shorts are **never** ingested. |
| 2026-08-08 | UI copy is **English** for now. |
| 2026-08-08 | Thumbnails are **never** uploaded or mirrored. |
| 2026-08-08 | Local Docker now, managed later via one env var each. No vendor-specific features. |
| 2026-08-08 | Episode slug unique **per channel**, not globally. |
| 2026-08-08 | Container Postgres on **54320**. |
| 2026-08-08 | **Auth is pluggable** (`dev` / `clerk`) so waves 9-13 were not blocked on keys. `prod.py` raises if the dev backend is selected. See `docs/03-auth-decisions.md`. |
| 2026-08-08 | Postgres is the search fallback behind the same `/search` endpoint; the response names the backend that answered. |
| 2026-08-08 | Moderators **hide** comments; authors **delete** them. Preserves the report trail. |
| 2026-08-08 | Leaderboards require ≥3 ratings so one enthusiastic vote cannot top the board. |
| 2026-08-08 | Indexing always goes through Celery via `services/indexing.py`. Never inline in a request. |
| 2026-08-08 | 🎬 **Ratings grid: one calendar year = one season.** (Orientation was later flipped - see the YEARS-as-rows entry below.) |
| 2026-08-08 | Score **bands** are computed by the API (`services/grid.py`) and returned as semantic keys; the component maps key to colour. Web and mobile can never disagree on what "Great" means. |
| 2026-08-08 | Cells with fewer than 3 ratings render but are flagged `is_provisional`, so one enthusiastic 10 cannot fake a masterpiece. |
| 2026-08-08 | Filters and search are plain links / a GET form, so every view is a shareable, indexable URL. |
| 2026-08-08 | 🎬 **Grid orientation: YEARS as rows, episodes as columns** (owner decision). Deviates from the IMDb reference image on purpose: 3 short rows beat a 37-row tower on a phone, and the year label + its average stay sticky while episodes scroll sideways. |
| 2026-08-08 | Never place `loading.tsx` at the app root - it converts every `notFound()` into a soft 404. |
| 2026-08-08 | `app/not-found.tsx` exists so a dead link renders a real 404 page instead of a bare header. |
| 2026-08-08 | shadcn's `base-nova` style is built on **Base UI**, not Radix: compose with `render={<Link/>}`, not `asChild`, and pass `nativeButton={false}` when the rendered element is an anchor. |
| 2026-08-09 | 📥 **`@comedyclubpodcast` backfilled: 1,318 episodes** (979 videos + 339 streams, 27 shorts excluded). Corpus is now 1,392 across 2 channels. |
| 2026-08-09 | 🚨 **A big backfill gets soft-blocked and yt-dlp does not error** - it returns reduced metadata, so the run reported "0 errors" while 1,036 rows lost `duration`/`availability`. **`0 errors` is not a completeness check; `duration_sec IS NULL` is.** |
| 2026-08-09 | 🔧 Added `manage.py repair_metadata` - serial, delayed re-fetch that **only writes from a full response**, so running it while blocked is a no-op rather than data loss. Run it after every backfill over ~100 episodes. |
| 2026-08-09 | ~~✅ **Repair completed: all 1,036 degraded rows recovered, 0 remaining.** `availability_corrected` was **0**...~~ 🚨 **THIS ENTRY WAS WRONG - see 2026-08-10.** It was written from the command's intent, not from a count taken afterwards. |
| 2026-08-09 | 📈 Corpus estimate revised: one channel alone is 1,318 episodes, so plan for **5,000-10,000+**, not the brief's ~1,000. |
| 2026-08-09 | 🎨 **Channel avatars/banners/subscriber counts populated and rendered.** Unlike thumbnails these URLs are **stored, not derived** - the avatar is an opaque hash nothing predicts - but still never mirrored to R2. `manage.py refresh_channel_meta` refreshes them in one cheap request per channel. See `specs/04-channel-ingestion/02-channel-avatars.md`. |
| 2026-08-09 | 🗂️ **A `-column` index is `DESC NULLS FIRST`; every list endpoint sorts `DESC NULLS LAST`.** Postgres cannot use one for the other, so the `Episode` sort indexes were dead and every browse query was a seq scan + sort. Seven expression indexes now mirror the real `ORDER BY`, tiebreak included. See `docs/02-schema-decisions.md` § 10. |
| 2026-08-09 | ⚡ `episode_list_queryset()` uses `.only(BRIEF_FIELDS)`. Reading any other field off a list row is one lazy SELECT **per row** - add the field to `BRIEF_FIELDS`, never drop the `only()`. |
| 2026-08-09 | 🐛 The Postgres search fallback was N+1 (102 queries for a 50-hit page). Calling `.select_related()` on a related manager builds a **new** queryset and bypasses the prefetch cache - use `.all()`. Guarded by `podcast/tests/test_query_counts.py`. |
| 2026-08-09 | 📝 **Transcripts stored, with zero ASR spend.** YouTube publishes a Bulgarian `bg-orig` ASR track for part of the catalogue; yt-dlp fetches it free. New `Transcript` + `TranscriptSegment` models, `manage.py backfill_transcripts`, and a **second** Meilisearch index. Verified on 3 real episodes: 523 segments, 86,870 words, Bulgarian search returning deep links in 4 ms. See `specs/06-transcripts/02-architecture.md`. |
| 2026-08-09 | 🚨 **Transcript text must NEVER enter the `episodes` index.** 26,000 words next to a 60-character title makes every episode match every common Bulgarian word and lets a passing mention outrank an episode actually about the subject. Two indexes: `episodes` = "ABOUT this", `transcript_segments` = "SAID here". |
| 2026-08-09 | 🚨 **A throttled response is indistinguishable from "no captions"** - the same soft-block strips both `duration` and the caption list. `fetch_transcript` refuses to answer "none" without a duration and writes nothing, because a false "none" would be permanent. |
| 2026-08-09 | 🐛 **`minWordSizeForTypos` counts BYTES, not characters.** Cyrillic is 2 bytes/char, so the episodes index's `{4, 8}` actually meant **2 and 4 characters**: `пица` returned 100 hits of which **95 were false** (`пича`, `пичове`). Thresholds are now `N * BYTES_PER_CYRILLIC_CHAR`. The old test asserted `oneTypo <= 4` and passed the whole time - it encoded the misunderstanding, not the behaviour. |
| 2026-08-09 | ⚠️ **Transcript coverage is partial and date-dependent** (2024-2026: 9/9; 2019-2022: 0/12; members-only: 0/5). Transcript search is never exhaustive - an absent episode may simply have no captions, and the UI needs to say so. |
| 2026-08-10 | 🌱 **`seed_demo` reworked and run across both channels** - 8,081 ratings, 2,935 topic links, 1,748 watch events on all 1,392 real episodes. Fully reversible with `--clear`; every row hangs off a `demo_`-prefixed user. It previously seeded memberships on only the FIRST channel, so the 1,318-episode channel had no elite score at all. |
| 2026-08-10 | 🚨 **The 2026-08-09 "metadata complete" entry above was HALF false.** `@comedyclubpodcast` still had **1,076 of 1,318 rows with `duration_sec IS NULL`**, so "0 remaining" was wrong - the claim had been recorded from the command's intent instead of from a count. The re-run recovered all 1,076 with **0 availability corrections**, so the `availability_corrected: 0` half of that entry was right and no episode had been mis-served as public. **A backfill closes on `Episode.objects.filter(duration_sec__isnull=True).count() == 0`, nothing else.** |
| 2026-08-10 | ⚠️ **A "9 episodes reclassified" claim made during that investigation was itself wrong** - it came from comparing a corpus-wide `members_only` count (46 = 9 + 37 across both channels) against a per-channel figure (37). Read the `availability_corrected` number `repair_metadata` prints; do not reconstruct it from a filter with a different scope. |
| 2026-08-10 | 🔍 **The demo seeder is a data-completeness probe.** This was caught because it produced 365 `Moment` rows where ~1,700 were expected - moments need a `duration_sec`, so a quarter-sized output was the tell. Nobody was looking for a metadata bug. |
| 2026-08-10 | ⚡ **`scoring.recompute_many`** - set-based recompute (two aggregates + one `bulk_update`) so a bulk load does not queue one Celery reindex task per episode. `scoring.py` now has TWO writers of the denormalized columns, and `test_scoring_bulk.py` compares them **against each other**, never against hardcoded numbers, so neither can drift alone. |
| 2026-08-10 | ~~⚠️ **One unexplained flaky E2E** (`3.8` grid public/elite toggle)... `/channels/[slug]` is `revalidate = 60`, so a test can compare a minute-old ISR render against a fresh API fetch - that is where to look if it recurs.~~ ✅ **EXPLAINED 2026-08-11 - see below.** The instinct about the cache was right; the reason the cache was stale was not staleness. |
| 2026-08-11 | 🚨 **The flake was Postgres connection exhaustion.** `conn_max_age=600` is correct for production but wrong under `runserver`, which spawns an unbounded thread per request and holds one connection per thread. **8 concurrent requests produced 14 failures of 32**, 65 connections stayed idle after the load, and E2E failures accumulated across runs (1 -> 4 -> 10). `CONN_MAX_AGE = 0` in `dev.py`: 48 concurrent -> 192/192 OK. |
| 2026-08-11 | 🔍 **Why it read as a data mismatch rather than an outage: Next serves the STALE fetch-cache entry when a revalidation request fails.** The API 500 never reached the browser, so the page rendered plausible-but-outdated scores. When a test says the page and the API disagree, check whether the API was erroring. |
| 2026-08-11 | 🔒 **A NUL byte 500ed ten endpoints.** Legal in a URL and in JSON, passes every Pydantic constraint, fails inside psycopg. Fixed once in `podcast/middleware.RejectNullBytesMiddleware` so a new endpoint cannot ship vulnerable by omission. SQLi and path traversal were already handled correctly. |
| 2026-08-11 | 🚨 **`/search?q=???` returned all 1,393 episodes as matches.** Non-empty after `strip()`, so it reached Meilisearch, which read it as a placeholder search. `has_searchable_text()` now guards both search endpoints. |
| 2026-08-11 | 🚨 **The ELEVENTH click on "Зареди още" served a 500.** The web clamp was 200 against the API's `MAX_LIMIT = 100`, and load-more grows `limit` by 9 per click. `tests/filter-model.spec.ts` now parses the Python constant so the two cannot drift. ⚠️ `/episodes` still cannot page past 100 - left as an explicit pagination decision, not silently changed. |
| 2026-08-11 | 🐛 **`seed_demo --seed` was never reproducible.** Unordered queries plus six `random.*` calls made *inside* existence checks, so a second run wrote a whole new generation of rows (201 -> 342 ratings) while printing a normal summary. Every draw now happens before the check. |
| 2026-08-11 | 🚨 **`--clear` would have stranded every `Report`.** `SET_NULL` reporter + `GenericForeignKey` target means no cascade reaches it, and the queue renders orphans happily because `_report_out` never dereferences the target. |
| 2026-08-11 | ⚡ **Big channel page 2076.3 KB -> 1724.1 KB.** Every cell carried `aria-label` and `title` set to the same string; the RSC flight payload (56% of the page) then serialized it again. `GridInteraction` already renders a real hover preview, so the native tooltip was firing *alongside* it. **Ceiling NOT raised** - demo seeding alone ate three quarters of the ratchet's headroom, so the structural fix is now due. |
| 2026-08-10 | ⚡ **The redesign's dense grid paid for itself: `/channels/<big>` went 2271.2 KB -> 1355.2 KB and 464 ms -> 65 ms, WHILE that channel went from 0 to 1,043 rated cells.** The grid API held at 322.3 KB (up just 2.3 KB for 1,043 newly-populated cells), which says the remaining bulk is empty holes, not data. Both waiver ratchets re-measured and tightened; the page ceiling drops 2400 KB -> 1800 KB. |
| 2026-08-10 | ✅ **Metadata repair genuinely closed: 1,066 rows repaired, `duration_sec IS NULL` is now 0 across all 1,392 episodes, 0 availability corrections, 0 errors.** Re-indexed. This time the closing evidence is the count, not the command. |
| 2026-08-13 | 🎯 **Third channel ingested: `@comedyclubsport7786` (Comedy Club Sport, 47 videos, no streams/shorts tabs).** First run of the `/extract-channel` skill end-to-end, now including the transcript step. Metadata complete in one pass (0 degraded, all counts verified), avatar + 1,880 subs stored, indexed by the worker. ~~Corpus is now 1,439 episodes across 3 channels.~~ ⚠️ **Corrected same day: 1,440.** The daily sync had added one `@ivankirkov1` episode on 2026-08-11; the 1,439 figure was computed from the stale 74, not counted. See `specs/04-channel-ingestion/03-comedyclubsport-run.md`. |
| 2026-08-13 | ⏳ **Its transcripts are PENDING, not failed: the caption probe hit the soft-block 10/10** (likely warmed by the metadata backfill minutes earlier - a caption fetch is a second request per episode). `TranscriptThrottled` wrote nothing, so no false "unavailable" rows exist; all 47 remain `never checked`. Re-run `backfill_transcripts --channel @comedyclubsport7786` after a few hours; closes when `never checked` = 0. |
| 2026-08-13 | 🎯 **Four more channels ingested in one batch - corpus now 1,961 episodes across 7 channels, all in Meilisearch:** `@КомедиКлубКлюкиПодкаст` (139), `@ComedyClubNews` (245), `@BFFPepiQ` (80), `@delo404podcast` (57, +17 shorts excluded). Avatars/banners/subs stored for all. **Knowingly run during an active soft-block** (verified first: a re-fetch of an episode ingested clean 20 min earlier returned `duration: None`), so **509 of 521 rows are degraded and `repair_metadata` is owed per channel** - titles/dates/ids/thumbnails are complete, durations and true availability are not. Transcripts deliberately skipped for the whole batch (owner directive; one rerun session later covers repair + transcripts for all five new channels). See `specs/04-channel-ingestion/04-four-channel-batch.md`. |
| 2026-08-13 | 🐛 **A percent-encoded Cyrillic channel URL was rejected by ingestion.** Browsers copy `youtube.com/@КомедиКлуб...` as `youtube.com/@%D0%9A...`, and `%` defeats every `CHANNEL_PATTERNS` regex (`\w` matches Cyrillic fine - the encoding was the blocker, and Git Bash argv-mangles the decoded form, so the encoded URL is the ONLY shell-safe way to pass one). `normalize_channel_target` and the standalone `fetch_video.py` now `unquote` first; covered by `test_cyrillic_channel_handles_normalize`. |
| 2026-08-13 | 🚨 **`@comedyclubpodcast` lost 1,171 durations AGAIN - the daily sync undid the 08-10 repair.** Chain of three: (1) `docker compose up` started Beat, which fired the overdue `sync-channels-daily` immediately; (2) no `YOUTUBE_API_KEY`, so the sync fell back to yt-dlp and re-scraped all 1,318 videos, tripping the soft-block partway (this block then hit everything else that evening); (3) the worker container ran a **stale image built 2026-08-08**, one day before `upsert_episode`'s downgrade protection existed, so throttled responses overwrote good rows. The current code would have kept every row - the protection was in the repo but not in the container. |
| 2026-08-13 | 🔧 **Fixes shipped for all three links:** keyless fallback sync is now capped at `YOUTUBE_SYNC_FALLBACK_LIMIT` (25) newest per tab - a daily sync picks up new uploads, it never walks a back catalogue (`test_tasks_sync.py`); worker+beat images rebuilt from current code; the bake-code-into-image gotcha documented in CLAUDE.md. Data recovery (now 1,680 degraded total: 509 batch + 1,171 sync) waits on the block lifting - `repair_metadata --probe 10` still returns 0/10. |
| 2026-08-13 | 📋 **Owner directive: once metadata is verified complete, ALL demo/mockup community data gets deleted** (`seed_demo --clear`, the seeder's exact inverse - episodes untouched). Only real extracted YouTube data remains. Sequenced as the close-out checklist in CLAUDE.md § Channels. |
| 2026-08-13 | 🎯 **The YouTube Data API path is BUILT (the deferred wave-5 piece), and it repaired everything the same evening.** `ingestion/youtube_api.py` (stdlib-only client), `repair_metadata --api` (50 rows per quota unit, immune to the yt-dlp soft-block), and `sync_channel_via_api` - the daily sync now uses the Data API whenever `YOUTUBE_API_KEY` is set, via the derived `UULF`/`UULV` playlists so Shorts stay structurally excluded. Key wired through root `.env` -> docker-compose -> worker/beat; images rebuilt. |
| 2026-08-13 | ✅ **All 1,680 degraded rows repaired in ONE Data API pass** (~34 quota units): 1,680 repaired, 0 still degraded, 0 errors. Then a full-corpus verification sweep of ALL 1,961 rows: 0 missing durations/dates/titles/thumbnails, 1,961/1,961 returned by the API, 0 duration mismatches (>2s). **Metadata is complete and verified for every channel.** |
| 2026-08-13 | 🔍 **Measured API blind spot: `videos.list` RETURNS members-only videos but nothing in the response says they are members-only.** So the API repair/sync never write `availability` - only yt-dlp states it. `upsert_episode` grew absent-means-unknown guards (availability, thumbnail) so the nightly API sync can never flip a stored members-only row to public. Availability flags currently match all known members-only counts (55 total: 37+9+8+1); the members-only rows were exactly the rows that returned FULL during the block, so no mislabeling is expected. |
| 2026-08-13 | 🐛 **`repair_episode` wrote availability corrections via `.update()`, bypassing `save()` where `members_only` is denormalized** - a corrected row would have kept a stale badge/filter flag. Fixed: the update now sets `members_only` in lockstep. Latent until now (all prior runs had 0 availability corrections). |
| 2026-08-13 | 🧹 **Demo data cleared per the owner directive: 14 demo users, 12,997 ratings, 3,471 watch events, 3,465 comments, 877 moments, 5,684 topic links - all deleted via `seed_demo --clear`.** 1,961 real episodes untouched, scores recomputed (all now unrated - correct), both Meilisearch indexes rebuilt (episodes: 1,961; transcript_segments: 523 real caption segments). **The database now contains ONLY extracted YouTube data.** Still owed when the yt-dlp block lifts: transcripts for the 5 new channels + an optional yt-dlp availability sweep. |
| 2026-08-14 | 📝 **Full-catalogue transcript sweep complete: 578 of 1,961 episodes (29.5%) have transcripts - 61,448 segments, Postgres == Meilisearch exactly.** 1,381 episodes recorded as caption-less (data, not absence - they are never re-fetched until `TRANSCRIPT_RECHECK_DAYS`). The soft-block lifted ~22:00 and the whole sweep ran overnight via the /loop. Coverage is drastically channel-dependent: BFF 99%, Kirkov 88%, Дело 404 86%, CCP 28%, News 6%, Клюки 1%, Sport 0% - transcript search must never be presented as exhaustive. **2 episodes pending** on a caption-endpoint HTTP 429 (`MoMnxWU9zq8`, `dfrZOLgSlTM`); they remain in the pending queryset and any later `backfill_transcripts` run collects them. |
| 2026-08-14 | 🔒 **Availability CONFIRMED corpus-wide: full yt-dlp re-backfill of all 5 new channels returned 0 degraded and exactly the inferred distribution (55 members-only: 37 CCP + 9 Kirkov + 8 Дело + 1 Клюки).** No degraded-era row was ever mislabeled public. Bonus: the full responses yielded 89 chapters on Клюки that the throttled run had lost. The 2026-08-13 close-out checklist is now fully executed except the 2 pending transcripts above. |
| 2026-08-14 | ⚠️ **The transcript run's tail found two more throttle shapes:** a caption download can hang indefinitely (the batch runner stalled 18 min on one fetch - killed and finished the stragglers individually with `timeout 120`), and the caption endpoint rate-limits separately with an explicit HTTP 429 after ~570 downloads in one evening. Both are per-request; neither poisons data (`TranscriptThrottled` writes nothing). |
| 2026-08-14 | 🧪 **Full deep-test sweep on the real dataset: 369 E2E + 186 unit + 443 backend, ALL green on the prod build; budgets exit 0.** Two E2E tests met an all-unrated catalogue for the first time and encoded stale premises (an English "Not rated" literal in a never-run branch; an elite≠public assertion that is a property of the data) - both fixed honestly, no assertions weakened. See `specs/05-performance/04-real-data-deep-test.md`. |
| 2026-08-14 | 🔍 **Two high-effort code reviews: 11 backend bugs + 6 web bugs found, all fixed and verified.** Backend headline: a transient network failure during a caption download recorded a PERMANENT false "no captions" (and under `--force` deleted a stored transcript); first-login could 500 on a request race or an over-length Clerk display name; Meilisearch writes could self-create an index with nothing filterable. 🚨 **The backend review also shipped its own deadlock** - its `ensure_index_once` guard held a non-reentrant lock that `ensure_index` re-acquired, freezing the first index write of any process; it surfaced as a hung test suite (26 min) and was traced to `test_index_episode_sends_the_document`. **A subagent's fixes are not verified until you run them yourself.** |
| 2026-08-14 | 🐛 **The web review turned on THE SAME NIGHT'S payload fix and found it lossy.** The title recovery stripped marker words from titles that merely ended in them ("На живо от клуба - Стрийм" lost its last word), and double-stripped real streams. Now exact: suffixes are popped in reverse append order, at most once each, gated on the cell's own flags (`data-flags`, omitted on the ~97% of cells that are neither members-only nor stream, +13.2 KB). Also caught: `positionLabel` rendering "епизод NaN", a NaN `data-count` disabling the strip, an ARIA-reflection read that would blank the preview title on Firefox <119 / Safari <16.4 (**Playwright is Chromium-only and structurally cannot catch that**), and a vacuous branch I had written in test 3.8 that re-asserted an already-passed line. |
| 2026-08-14 | ⚡ **The big channel page had regressed OVER its 1,800 KB waiver (1,826.9 KB) and the ratchet caught it: every grid cell shipped `data-title` (135.5 KB duplicating aria-label) + a localized `data-position` sentence (49.2 KB), each serialized again in the RSC flight.** The preview now derives both client-side (`titleFromCellLabel` round-trip-tested). **1,826.9 → 1,506.6 KB (-17.5%)**, every channel page shrank, waiver ratcheted 1800 → 1600. `web:channels` recalibrated 120 → 240 KB - the old ceiling predates the sparkline redesign and the 7-channel roster. |
| 2026-08-14 | ⚡ **Then two more passes took the big channel page to 916.2 KB - under 1 MB, and 50% down from where the day started (1,826.9).** (a) Every cell data attribute is now omitted when it carries its default (`data-provisional=""` alone was 24.5 KB; an unrated episode is 71% of the catalogue) - the reader already defaulted to exactly those values, so absence and default mean the same thing. (b) The dense cell's 105-character className was IDENTICAL on all 1,318 anchors, so size, radius, the unrated treatment and all seven band colours moved into `globals.css` descendant rules keyed on `data-band`, referencing the same tokens so bands stay declared once. **Proven visually identical by diffing `getComputedStyle` on a cell, its td and a hole in BOTH colour schemes** - not eyeballed. Ceiling ratcheted 1800 → 1000 across the day. 🚨 **Not one byte came from showing less** - every pass removed a repeat, and each was charged twice because the RSC flight serializes the tree again. The remaining 170 KB of `aria-label` is genuine content and the only copy of the title, so the next lever is structural (holes stop being elements, or season pagination) at 1.5x the real 600 KB budget. |
| 2026-08-15 | 🚨 **The search bar never searched transcripts. 61,452 indexed caption segments were unreachable from the UI.** `/api/search/transcripts` had been built and indexed on 08-09, but `apps/web` contained **zero** references to it - `/search` only ever called `/api/search` (titles, descriptions, community labels). With community labelling barely started, that made the site's central promise mostly inoperative: **`баница` - a query printed as an example on the search page itself - rendered "Нищо не съвпада" while 173 passages said the word out loud across 33 episodes.** Found while looking for a specific discussion the owner remembered and could not locate. |
| 2026-08-15 | 🎯 **`/search` now answers both questions, on one wait.** `Promise.all` fires `/api/search` and `/api/search/transcripts` together (the transcript half `.catch`es to null, because a throw inside a Server Component is a 500 page, not a degraded search). Episodes matching both collapse onto ONE card; episodes matching only in speech get their own region below, each passage rendered as a **timestamp badge that deep-links to that second of the video**. Coverage is ~30% and channel-dependent, so the partial-coverage caveat renders whenever spoken results do - never presented as exhaustive. |
| 2026-08-15 | ⚡ **`/api/search/suggest` moved from `ILIKE '%q%'` to Meilisearch.** It fired a sequential scan per keystroke, ordered by upload date rather than relevance, with no typo tolerance - on the one surface where the user is still mid-word, on a site whose whole premise is typo-tolerant Bulgarian search. `девствна` suggested nothing; it now returns the right three. 🚨 **Meilisearch supplies the ORDER only - titles are re-read from Postgres**, the same rule `_meilisearch_search` follows: the index is eventually consistent, and suggesting a renamed episode's old title sends the user to a zero-result page. Caught by an existing test that started returning a live-index title against a fixture DB. Postgres remains the fallback. |
| 2026-08-15 | 🚨 **The perf budget passed while the route regressed 101 → 208 KB, because the benchmark only ever sampled `Каспаров` - a query matching ONE episode.** A budget is worth what its worst sampled case is worth. Added `web:search-broad` (`ергена`, which fills the page) so the full page is measured from now on. Trimmed what was trimmable - caption crop 30 → 20 words, one passage on a label card vs two on a spoken-only card, 6 transcript-only cards - which took it 208 → 158.5 KB. The rest is **card COUNT**: a result card costs ~5 KB of HTML plus the RSC flight tree that duplicates it, so 26 cards cannot fit a ceiling set for 20. `web:search-broad` is budgeted at 180 KB with that reasoning written down; past it, /search needs pagination, not a bigger number. |
| 2026-08-15 | 🧪 **Two false-confidence traps hit while verifying this, both self-inflicted.** (1) A "payload optimisation" that sliced passages before passing them as props changed the response by **zero bytes** - `SearchResultCard` is a Server Component, so its props never cross the wire, only its output does. Reverted rather than left in behind a wrong rationale. (2) A new ordering test passed against deliberately broken code: it asserted an order Postgres would have returned anyway. Rewritten to demand the REVERSE of the natural `id__in` order, then re-run against the mutation to confirm it fails. **Byte-identical measurements after a change mean the change did nothing - check that before believing it.** |
| 2026-08-15 | 🧹 **100 videos that were never podcast episodes removed from the catalogue - local AND production.** Stand-up excerpts, trailers, show announcements and channel-update clips uploaded to the `videos` tab, so ingested like any other episode. Excluding Shorts was never enough. Nothing in the metadata separates them (a 1:45 news bulletin is real; an 11:55 "last day in the old studio" is not), so it was a human pass over all 1,962 rows via a new `export_review_page` - one self-contained HTML file, click-to-mark, `localStorage`-persisted so the pass survives a closed tab. `remove_episodes` did the deleting from Postgres and BOTH Meilisearch indexes, dumping every row to JSON first. Cascade: 100 episodes + 99 transcripts + 119 segments + 51 topic links + 15 orphaned topics. **1,962 → 1,862, and local/prod now answer identical totals** (`пица` 21/21, `еврвизия` 6/6, `стендъп комедия` 1169/1169). |
| 2026-08-15 | 🚨 **A deletion does not stick while a sync is scheduled.** Ingestion is `update_or_create(youtube_id=...)`, so `sync-channels-daily` at 04:00 would have recreated all 100 the next morning and silently undone the review - in prod, where nobody would have been watching. `sync-channels-daily` is now **unscheduled** (owner decision); new episodes are pulled deliberately with `manage.py sync_new_episodes` (that command only exists since 2026-10-30; `sync_channels` never did). The purged ids live at `podcast/data/removed-episodes.txt` in the repo, so they ship in the image and the same command runs identically in every environment. |
| 2026-08-15 | 🐛 **`transcript_index.ensure_index` self-deadlocked, and the symptom pointed at the wrong system.** `ensure_index_once` calls it while holding a non-reentrant `threading.Lock`, and it took the lock again - so any process whose first transcript-index write went through `ensure_index_once` hung forever. The episodes index hit this exact bug on 08-14 and was fixed with a bare assignment plus a comment; the transcript module was a copy that never got it. **Meilisearch completed the underlying task in 9ms and stayed green the whole time**, so the queue was empty, `/health` was fine, and it read as a slow search server. Found because it hung `remove_episodes` twice. Also learned: the per-episode index helpers are for the incremental path - looping them over 100 episodes is 200 HTTP round trips; batch with one `delete_documents([...])` and one `IN [...]` filter. |
| 2026-08-16 | 🔒 **Owner account granted full admin in production** via `manage.py grant_admin`, run as a Railway `preDeployCommand` on a new celery-worker deployment. Admin is TWO switches - `UserProfile.role` governs the API, Django's `is_staff`/`is_superuser` govern the admin site - and the command sets both, is idempotent (already-granted exits 0, so it survives re-running on every deploy) and has `--revoke`. Verified: `role=member [plain]` → `role=admin [superuser, staff]`, `/admin/` returns 200. |
| 2026-08-16 | 🚨 **`clerk_api.fetch_user` has been returning HTTP 403 in production since launch, and nothing reported it.** It fails soft by design - the JWT is already cryptographically verified, so a Clerk outage must not block a real sign-in - so the only trace is a log WARNING. **The symptom lives in the data instead:** with no Backend API enrichment, `provision_user` gets empty strings for name/email/username and creates the account with a **blank email and the raw Clerk `sub` as its username**. Production's only real account is exactly that shape - which is the very bug `clerk_api.py` was written to fix, still happening because the lookup it depends on never succeeded. 403 means the key is accepted but unauthorised for the resource (an `sk_test` key against a live-instance user, or a missing `users:read` scope), so `CLERK_SECRET_KEY` needs checking on **both** `api` and `celery-worker` - separate Railway variables that can drift. **Owner action required; not fixable from code.** |
| 2026-08-16 | 🔍 **Found it because a guardrail refused to guess.** `grant_admin --verify-email` asks Clerk which address owns a `clerk_user_id` and fails CLOSED - the opposite of the sign-in path, because here the lookup IS the verification rather than an enrichment. It refused twice, which is what surfaced the 403. The grant was then completed by elimination: production holds exactly ONE `user_`-prefixed account (the rest are `dev_` fixtures, the Django superuser and `auto-labeller`), and the owner is on record signing in on the live site, so that row could not be anyone else. Also fixed: the failure log said only `HTTPError`, which cannot distinguish 401 from 404 from 403 - the status code is now logged, the response body still is not (it echoes account data). |
| 2026-08-16 | ✅ **Clerk 403 root cause confirmed: an `sk_test_` key pointed at the PRODUCTION instance.** `grant_admin --diagnose` printed it outright - `CLERK_SECRET_KEY: sk_test_… (50 chars)` against `CLERK_ISSUER: https://clerk.comedycommunity.club`. Clerk's dev and production instances hold **separate user tables**, so a dev key has no rights over a production user; that is why Clerk answers 403 rather than the 401 a bad key would get. Swapping celery-worker's key to match `api` did NOT fix it, which is itself the finding: `api` was on a test key too, so both services matched and both were wrong. **Owner action: set the production instance's `sk_live_` key on `api` AND `celery-worker`.** Until then no account gets a name or an email - `provision_user` receives empty strings and falls back to the raw Clerk `sub`. |
| 2026-08-16 | 🎯 **Community participants, moment logging and problem reporting shipped (spec 14, `c8be8c0`).** Members suggest who took part, log a moment, and report a problem; moderators verify in Django Admin and the member sees the decision. **Participant proposals live in their OWN table** - a `status` column on `EpisodeParticipant` would have forced five existing readers (serializer, `?person=` filter, person endpoint, search fallback, Meilisearch builder) to learn to filter it, and the one forgotten would publish unverified data into search. Consequence: `EpisodeParticipant` needed **no schema change at all**. **User input never creates a `Person`** - the auto-captions mishear Тонката as Донката and the same performer is also Тони, so free-text personas would split one filmography across three pages. Three pre-existing bugs fixed en route: `copy.episode.role()` rendered a PRODUCER as "guest"; the report bulk action used `queryset.update()` and silently dropped `resolution_note`, which IS the feedback loop; and `_report_out`/`target_display` would have raised on the first target-less report. 1732 backend + 210 web + 381 E2E green; verified by hand in a browser and again on production (`/api/health` reports `c8be8c0`). |
| 2026-08-16 | ⚠️ **`router.refresh()` does not invalidate the server fetch cache**, so the moments and cast lists became client components. Both are fetched with `revalidate: 60`; a member would have added a moment, seen nothing for up to a minute, and concluded the button was broken - the same stale-fetch class of bug already recorded for the ratings grid. The server still renders the initial list, so first paint and crawlers are unchanged. |
| 2026-08-16 | 🚨 **The whole site felt slow because Next had been silently opted out of prefetching, and none of the waiting was ever shown.** Reading the locale cookie makes every route dynamic (a priced trade from spec 11 - but only its RENDER cost was priced), and **Next skips prefetching dynamic routes entirely unless they carry a `loading.tsx`**. The app had exactly one, on `/status`. So every click on the site blocked on a full server round trip with the previous page still on screen and no indication anything had happened - which the docs describe in as many words as "the impression that the app is not responding". The API was never slow; every route answers in tens of ms. 🚨 **The reason it hid for months is a correct rule that got over-applied**: "never `app/loading.tsx`" (which turns every `notFound()` into a soft 404, and cost a day on 08-08) had been read as "loading files are dangerous", so none were ever added anywhere. The real rule is narrower - never at the root, and never ABOVE a segment that can `notFound()`. |
| 2026-08-16 | 🎯 **Seven `loading.tsx` boundaries added, and `/channels` + `/me` needed route groups to get one at all.** A loading file covers its segment AND every child, so one at `app/channels/` would wrap `/channels/[slug]` and one at `app/me/` would wrap `/me/[list]` - the same soft-404 bug with a smaller blast radius. Both index pages moved into `(index)` / `(overview)` groups so the boundary scopes to the listing; the URLs are unchanged. The three routes that genuinely cannot take a boundary (`/e/[youtubeId]`, `/channels/[slug]`, `/me/[list]`) get `NavProgress` instead - a `useLinkStatus` top bar rendered INSIDE each Link, invisible for the first 120ms so a fast navigation shows nothing. **Verified with the check CLAUDE.md demands: all four bad URLs still answer a hard 404, all seven good ones 200**, and `e2e/status-codes.spec.ts` 2.6 now asserts those two directories stay clean and adds `/me/not-a-list`. |
| 2026-08-16 | 🐛 **The "it goes back to the home page for a second" report was literal.** `SearchOverlay.go()` called `onOpenChange(false)` and *then* `router.push` - so the sheet closed first and the page underneath was visible for the entire ~2s that `force-dynamic` + two Meilisearch round trips take. The push is now wrapped in `useTransition` and the sheet holds, with a spinner on the submit button, until the new route commits. |
| 2026-08-16 | 🧪 **Adding a boundary made `/search` STREAM, which made two E2E tests fail in a way that looked like product bugs and was not.** React streams a completed Suspense boundary into a `<div hidden>` and moves it with an inline script, so the document briefly contains the results **twice** - surfacing as a doubled result id and a strict-mode violation on `getByText`. Fixed with a shared `waitForResults()` that waits for **exactly one** `<h1>`; the heading is the right anchor because it renders for every query including one that matches nothing, so waiting on a result region would hang forever on the empty case. Re-run twice over both viewports: 52/52, no flakes. |
| 2026-08-16 | ⚡ **`/search?q=ергена` went 180 → 190 KB, with BOTH halves measured rather than assumed.** Removing `NavProgress` and rebuilding measured **181.1 KB - still over the old ceiling** - so only 1.8 KB is new (26 spans x ~45 bytes, doubled by the RSC flight) and 22.6 KB was already there. The page renders 24 cards, inside the budgeted 26, so this is ordinary community-data growth per card, not card count. Ceiling raised with that reasoning recorded; the next real lever is pagination, not a bigger number. |
| 2026-08-16 | 🎯 **Moments: the timestamp is now optional, and can finally be typed on a phone.** The field carried `inputMode="numeric"` - a **digits-only keypad with no colon key at all**, so the one separator the format requires was unreachable on the device most of this audience uses. `maskTimestampInput` now inserts it (type `13029`, read `1:30:29`), grouped from the right so every prefix of a real time is itself a real time. ⚠️ It deliberately does NOT validate: `475` becomes `4:75` and is refused, because reinterpreting it as 5:15 is the silent rewrite the strict-60 rule exists to prevent. `Moment.timestamp_sec` is nullable (**NULL, not 0** - zero is a real timestamp meaning "the very start"), `deep_link` returns None and the row renders as a `<div>` rather than an `<a>`, and notes sort last. `resolve_timestamp` gained `required=False` which only the moment endpoint passes, so every other caller keeps the strict behaviour. |
| 2026-08-16 | 🎨 **Moments split into "Your moments" and "From everyone else", capped at 8 rows per group.** Split by ownership from `my_moment_ids` on the authed call, never from `author` (a display name two members can share). Headings appear only when both groups exist - "From everyone else" above every moment on an episode you have never touched is wrong, not just noisy. |
| 2026-08-16 | 🎯 **Two cast roles added - `regular` and `offcamera` - and adding them exposed that `approve` never validated the role at all.** Django does not enforce `choices` at the DB level, so a moderator's arbitrary string reached the column and `copy.episode.role()` would render it as "guest": a wrong answer rather than a missing one. Propose validated; approve did not, so **the unvalidated path was the privileged one**. Both now go through one helper derived from the model's own choices. |
| 2026-08-16 | 🚨 **A saved display name survived about one second, and both halves returned 200.** `display_name` had two writers and no owner: `PATCH /api/me` wrote what the member typed, and `provision_user` refreshed "the fields the identity provider owns" on **every authenticated request**. Signing in with Google means Clerk always has a name to supply, so the refresh always had something to write and silently reverted the edit before the member could navigate back. Owner's report: *"I click save, I get 'profile saved', then I go back and it's the same one that it was before."* Fixed with `UserProfile.display_name_is_custom`, checked **before** the external-id repair branch so that repair cannot become a back door into a chosen name. 🚨 Clearing the field un-sets the flag - `""` means "go back to my Google name", not "leave me permanently nameless" - and the flag tracks the NAME, not "this member used the form", or every member who ever set a handle would have their display name frozen. |
| 2026-08-16 | 🚨 **Three endpoints had been shipped with no caller, and the pattern is worth naming: an endpoint with no reader is not a feature.** `GET /api/reports` and `POST /api/reports/{id}/resolve` have existed since wave 13 - so a filed report went into a table nobody could see from the product (*"where should I see it as an admin? I don't see anything anywhere"*), and `resolution_note`, the reply the reporter is already shown, had a reader and no writer. An approved proposal left the queue and appeared nowhere, so the only evidence of a decision was the absence of the row. And `DELETE /api/reports/{id}` had no way to be reached. All three now have UI: a moderator report queue with resolve/dismiss + note, a `/moderation/participant-proposals/reviewed` timeline carrying the new `reviewed_by`, and a withdraw control on the reporter's own list. |
| 2026-08-16 | 🚨 **A content type and a row id are not a report.** The payload could only ever have said "comment 41", which cannot be acted on without leaving the page - most of why nothing was built on that endpoint for a whole wave. `ReportOut` gained `target_label`, `target_youtube_id`, `reporter` and `resolved_by`, resolved in **bulk** (at most two queries per distinct content type) rather than dereferencing the generic FK per row, which is the exact N+1 that produced a 102-query search fallback here. ⚠️ A deleted target degrades to an empty label instead of raising - deleting the reported row is frequently the *response* to the report, so the queue has to survive its own outcome. |
| 2026-08-16 | 🎯 **The proposal queue groups by episode AND proposer**, because five suggestions for one episode are one submission, not five decisions (*"they'll suggest like 5 people for one episode, I should see them as a batch"*). Grouped by proposer too: two members proposing different casts for the same episode are two judgements, and merging them would hide a disagreement behind one "approve all". That button is disabled until every row has a persona picked - a partial batch would apply some and 422 the rest with nothing on screen saying which. Writes go sequentially, not `Promise.all`: five simultaneous writes is the shape most likely to trip the API-wide throttle. 🚨 The persona picker owns its **own** query rather than sharing the roster's - filtering the roster to find someone would otherwise empty every "approve as" dropdown on the page - and it states its 100-row cap, because a silently truncated picker reads as "that person does not exist yet" and invites a duplicate. |
| 2026-08-16 | ⚠️ **`GET /api/people` took `limit` alone, which is a cap and not pagination** - past it the remaining personas were unreachable and every caller rendered its slice as though it were the catalogue. Now takes `q` and `offset`. The ordering gained `id` as a final tiebreaker: personas with equal appearance counts had no stable order, and an unstable sort under offset paging silently drops and duplicates rows between pages. |
| 2026-08-16 | 🎯 **Cast roles cut to three - `regular`, `guest`, `offcamera` - with `regular` the default** (owner: *"we don't need host and co-host, just remove them"*). `host`/`cohost` ranked the people who are simply on the show every week; `producer` was a credit rather than a presence. 🚨 **Migration 0011 REMAPS the removed keys rather than trusting the table to be empty**: Django does not enforce `choices` in the database, so a leftover `host` would survive and render through the web's `?? regular` fallback - a wrong answer, not a missing one. 🐛 Found while removing them: the episode page picked its "similar episodes" guest with `person.role !== copy.episode.roleHost`, comparing a wire value against a **translated label** - it worked in English and matched the first participant in Bulgarian. |
| 2026-08-16 | 🐛 **A moment appeared to vanish and then come back on its own.** It was never lost: `listMoments` was fetched with `revalidate: 60`, so returning to the episode page re-rendered from a response captured *before* the write. Moments, cast and comments now use `LIVE_CACHE` (`no-store`) - these are the reads a member can change from the page they are looking at. `router.refresh()` is not a fix (it does not invalidate the server fetch cache) and neither is a write hook (the writes go browser → Django, so Next never learns of them). Measured after: `/e/D2yanlVBl-s` 85.2ms median / 89.8 KB, inside budget; payload is unchanged because caching is not what the budgets measure. |
| 2026-08-16 | 🎨 **The moment timestamp hint now explains the masking, and the "yours" chip is gone.** The mask was working and **nothing on screen said so** - the hint mentioned only that blank was allowed, so a digits-only keypad read as broken (*"I don't see the two dots, this is absurd"*). It now reads "Type digits only - 13029 becomes 1:30:29." The "yours" pill was deleted: the row already names its author under the label, and a delete button only ever renders on a row you own, so the chip restated what the control beside it already proved. |
| 2026-08-18 | 🚨 **The app had never been opened on the engine iOS ships, and 386 green tests could not have told you otherwise.** Both Playwright projects were Desktop Chrome - the one named `mobile` is Chrome resized to 390x844. Swept with real WebKit (26.5) at an iPhone viewport over eleven routes plus 320/375/768px and landscape. **The app itself is sound**: zero console errors, zero page errors, zero failed requests, no sideways scroll at any width, Cyrillic in the right faces, and no iframes or `<video>` to go wrong. One serious bug, two smaller ones. |
| 2026-08-18 | 🚨 **Every form control in the product zoomed the viewport on focus and never zoomed back.** Safari zooms when a focused control is under 16px and does not undo it, so the page stays horizontally scrolled for the rest of the session - it reads as "the layout broke when I tapped the box". Measured on WebKit: 13px on the moment composer, cast proposer, `/me/people`, report dialog and both moderation queues; 15px on the profile and membership editors. **The rule preventing this already existed, in `@layer base`, and was inert** - cascade layers beat specificity, so `.text-small` (components) and `text-[15px]` (utilities) outranked it no matter how the selector was written. The comment claimed 16px and the browser reported 13. Fixed by moving it **outside every layer**, scoped to `(pointer: coarse), (max-width: 767px)` so the desktop type scale is untouched. All 15 controls re-measured at 16px, no layout moved. |
| 2026-08-18 | 🔍 **Nothing in the repo could have caught it, and that is the transferable part.** `typecheck`/`lint`/`build` do not evaluate the CSS cascade, Vitest has no browser, and **Chromium does not zoom on focus** - so both "mobile" projects were structurally incapable of seeing it. Same shape as the three bugs that justified E2E in the first place: a static gate green over a broken app. |
| 2026-08-18 | 🎯 **A third Playwright project, `ios`, now runs `devices["iPhone 14"]` (WebKit) over one file - 12 tests, ~11s.** Scoped with `testMatch`, and `testIgnore`d from the other two, because running the whole suite a third time buys coverage they already give; the desktop project would also correctly FAIL the 16px assertions. **Verified against the bug rather than merely run:** disabling the CSS fix and rebuilding fails exactly the four focus-zoom tests and nothing else. The helper also refuses to pass on an empty selector result - which fired for real while authoring, because `/me/people` renders a skeleton until the `me` query resolves. |
| 2026-08-18 | ⚠️ **Two smaller iOS-only faults fixed.** (1) `<meta name="theme-color">` was a single static dark value and **Safari tints its own toolbars with it**, so a member on the light theme got a cream page framed in near black; `ThemeColorMeta` now rewrites it from `resolvedTheme`. Deliberately NOT a `prefers-color-scheme` pair - `enableSystem={false}`, so the theme is a stored choice unrelated to the phone's setting, and keying off the system would be the same bug reversed. (2) "Add to Home Screen" opened inside Safari chrome; `appleWebApp` is now declared, with `statusBarStyle: "black"` rather than `black-translucent`, which would put the 54px header behind the clock. |
| 2026-08-18 | ⚠️ **The three header controls present on every route were 28/34/38px against a 44px touch minimum.** Grown with a transparent pseudo-element (`.tap-target`) so the hit area clears 44px and **not one drawn pixel changes**; confirmed by hit test, not inspection - `elementFromPoint` 3px outside the logo and avatar returns the link. ⚠️ The expansion is invisible, so nothing shows you when two collide and one starts eating the other's taps: measured, settings grows +3 a side and the avatar +5 across an 8px gap, so they meet exactly. Sub-44px chips and inline text links inside dense content were left alone and **written down** - expanding those is a design change, and in tight vertical rhythm an invisible 44px box would steal a neighbour's taps. |
| 2026-08-18 | ✅ **Two things were already right for the right reasons, and both are recorded so they are not "fixed".** The viewport does NOT set `viewport-fit: cover` - without it iOS insets the layout viewport, so the fixed bottom nav and action bar clear the home indicator by themselves, and turning it on would **bury both bars under the indicator**. And sheets are sized in `dvh`, not `vh`: `vh` in Safari resolves against the large viewport, so a `vh` sheet exceeds the screen for exactly as long as the toolbars are expanded. |
| 2026-08-18 | 🧪 **404 E2E (desktop + mobile + ios), 400 passed, 4 skipped, 0 failed; 227 Vitest; 35 perf budgets green.** Flagship channel page 630.6 KB, in line with the post-flow-grid figure. Full write-up: `specs/19-ios-safari-compatibility/01-findings.md`. |
| 2026-08-18 | 🚨 **"Transcript search is unavailable right now" on production, with every layer healthy.** The API logged `MeilisearchTimeoutError ... read timeout=5`; Meilisearch's own log for the SAME request said `POST /multi-search status_code=200 time.busy=5.13ms time.idle=14.5s` - **it searched in five milliseconds and then took fourteen and a half seconds to answer**, nine seconds after the client hung up. Both halves of `/search` fire together, and in that instant the 1,862-document `episodes` query returned in **14.6ms** while the 61,452-segment transcript one stalled: small index resident, big index paged back off the Railway volume. **A healthy server and a resident index are different claims** - `is_available()` had passed 30 seconds earlier and would have passed again. Scope measured, not assumed: **one** occurrence in two days of logs (the owner's own query), and a re-probe minutes later answered `Царичина` in 0.42s. Same region, 0.5% CPU, nothing overloaded. |
| 2026-08-18 | 🎯 **Fixed by keeping the index warm, NOT by raising the timeout.** `podcast.warm_search_indexes` runs on Beat every 4 minutes: one `multi_search`, one `count_only` per index - which walks the posting list (the paging-in we want) while retrieving a single document (the part we do not). 🚨 **Two ways a keep-warm task silently warms nothing**, both now pinned by tests: 🇧🇬 a stop-word query is erased at index time so it matches nothing, touches nothing and still logs "ok" (`WARM_QUERY` is asserted against `STOP_WORDS`); and timing `processingTimeMs` instead of wall clock would have called the 5ms-inside-14.5s request healthy. It reports per-index `totalHits` so a WIPED index is distinguishable from a healthy one, never raises and never retries. `MEILI_TIMEOUT` stays at 5s - a longer one only converts a wrong answer into a wrong answer that also holds a gunicorn worker. ⚠️ **Probabilistic and labelled as such:** it makes the index unlikely to go cold; if the banner returns with this running, the next suspect is container scheduling, which is a hosting question. |
| 2026-08-18 | 🎨 **The ratings grid stacks its years newest-first** (owner: *"otherwise it's a bit strange every time to scroll at the bottom to see the current year"*). The flagship channel now leads with 2026 instead of 2016, eleven blocks down. **Only the vertical stack reversed** - inside a block the year still reads oldest to newest, and the transposed mobile table and `YearSparkline` keep the API's order because on a HORIZONTAL axis a right-to-left timeline is the bug. 🚨 The one silent failure mode is renumbering: `seasonCells(grid, seasonIndex)` is keyed by position in the API array, so `seasons.slice().reverse().map((s, i) => …)` hands every block a DIFFERENT year's episodes while every cell still renders and every count stays plausible. `flowSeasons` carries the original index; `e2e` 3.1c reads `data-year` from the DOM and asserts a strictly DESCENDING run rather than comparing against a derived list. |
| 2026-08-18 | 🧪 **402 E2E passed / 4 skipped / 0 failed, full pytest green, 231 Vitest, 35 perf budgets green, no migration drift.** Flagship channel page 630.6 KB - unchanged, since reordering sections moves no bytes. Full write-up: `specs/20-search-index-warmth/01-the-index-that-went-cold.md`. |
