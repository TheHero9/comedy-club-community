# 28.01 - Every click answers at once

**Date:** 2026-12-25 - **Status:** built, see "Checks" for what ran

## What the owner reported

> "When I approve people there is a delay on the clicks." "When I click something to
> happen, the user experience is really bad." "When I get in I want to be on the
> episodes page", with "the latest you have watched" above it. "When you have added a
> moment you can edit it yourself."

## Why it was slow

One approval was: CORS preflight, POST, two re-reads. About 200 ms per trip from Bulgaria
to the API in San Francisco plus 220-430 ms of work, and the buttons were locked until the
last answer. The API share of that was mostly search indexing, which runs inside the
request since the Celery worker went away (spec 27).

## Decisions

| Area | Decision |
| ---- | -------- |
| Writes | The screen changes first and the save follows. A failure puts the old state back and says so on the row or form it belongs to |
| What is never predicted | The public score. A guessed average that corrects itself reads as a bug |
| Unsaved rows | Carry a negative id and no controls: there is nothing on the server to act on yet |
| Re-reading | Once, after the LAST write in flight. Earlier, the answer would undo a change still on its way |
| Drafts | Still cleared only on a 2xx. The form closes at once and reopens with the text if the save fails |
| Approval queue | One write at a time across all cards, because they share the write throttle |
| Search indexing | `services/background.py`: one thread per gunicorn worker, started in `post_worker_init`, drained on exit. Without it (tests, commands) work runs inline as before |
| Own moments | `PATCH /api/moments/{id}`, owner only, moderators included in the refusal. The rules are shared with adding (`_clean_moment`) |
| New person | Moderators can add someone from the picker itself. A member's typed name stays a suggestion, never a `Person` |
| Front page | `/` answers 307 to `/episodes`. Temporary, because browsers keep a permanent one forever |
| Latest you watched | Opened on this device (local storage) merged with the watch log, newest first, 12 cards. Hidden once a filter is on |
| Page switching | Progress bar on the first frame, the tapped card dims, a page left under 30 s ago is shown from memory (`staleTimes.dynamic`), episode pages preload when a mouse rests on a card |

Rejected: preloading episode pages on touch. A finger landing on a card is usually the start
of a scroll, so it would fetch a full page per swipe.

## The import (`/sync-episodes`)

It covers all channels and already does metadata, members-only flag, chapters, transcripts
and both search indexes. One gap: episodes recorded as "no captions" were due another look
after 90 days, and nothing ever looked. The 1,381 from August came due in November. Each run
now re-checks 40 of them (`--recheck N`), after the new episodes, newest first.

Also fixed: marking an episode caption-less queued a search-removal task even when there was
nothing to remove. Run from the PC, that task carried a production id to the local broker.

⚡ Each run also rewrote every already-known upload one row at a time: ~5 round trips each to
a database in California, about 7 minutes for ~400 rows before the first new transcript.
`_refresh_known` does it with one read and one bulk update per channel.

## Measured on the live site (from Bulgaria, signed out, 2026-12-25)

| Tap | Before | After |
|---|---|---|
| Menu page on a phone | ~850 ms | 58-75 ms (first one 302 ms) |
| Back to the episode list | - | 35-96 ms |
| Open an episode, desktop (preloaded on hover) | - | 33-158 ms |
| Open an episode, phone, first time | - | 405-836 ms, feedback in 41-86 ms |

"Before" is the same release without `prefetch` on the menu links.

What is left is distance: the API runs in San Francisco, ~190 ms per round trip from
Bulgaria for work that takes a few ms. Moving it to Europe is an owner decision.

## Deploy order

🚨 API first, then web. The web calls `PATCH /api/moments/{id}`, which the old API lacks.
