"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { History, Star } from "lucide-react";

import { useViewerAuth } from "@/components/auth/ViewerAuthProvider";
import { useCopy } from "@/components/i18n/LocaleProvider";
import { NavProgress } from "@/components/shared/NavProgress";
import { Thumbnail } from "@/components/shared/Thumbnail";
import { SectionHeading } from "@/components/shell/Page";
import type { MyScores, WatchedList } from "@/lib/api/podcast";
import { viewerApi } from "@/lib/auth";
import { relativeDay, thumbnailUrl, toIsoDay } from "@/lib/format";
import { mergeLatest } from "@/lib/latest-episodes";
import { readRecentEpisodes } from "@/lib/recent-episodes";
import { bandForScore, bandStyle } from "@/lib/score-bands";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

const RAIL_LENGTH = 12;

/** These load in full ahead of the tap: getting back to them is the whole point. */
const PRELOADED = 3;

/**
 * "Latest you watched": the way back to an episode you started and left.
 *
 * Two sources, one row. Opening an episode is recorded on this device only
 * (`lib/recent-episodes.ts`), so it works signed out and before anything was
 * marked. The watch log adds what you marked on any device.
 *
 * Renders nothing when there is nothing, so a first visit starts at the list.
 */
export function LatestWatchedRail() {
  const copy = useCopy();
  const hydrated = useHydrated();
  const { signedIn } = useViewerAuth();

  const opened = useMemo(() => (hydrated ? readRecentEpisodes() : []), [hydrated]);
  const watched = useQuery({
    queryKey: ["me", "watched", "latest"],
    enabled: signedIn,
    retry: false,
    // Marking an episode and coming straight back has to show it.
    staleTime: 0,
    queryFn: ({ signal }) =>
      viewerApi.get<WatchedList>("/api/me/watched", {
        query: { limit: RAIL_LENGTH },
        signal,
        cache: "no-store",
      }),
  });

  // Every score this member gave, because the row also holds episodes that were
  // only opened. Additive: if it fails, the row simply has no scores on it.
  const scores = useQuery({
    queryKey: ["me", "scores"],
    enabled: signedIn,
    retry: false,
    staleTime: 0,
    queryFn: ({ signal }) =>
      viewerApi.get<MyScores>("/api/me/scores", { signal, cache: "no-store" }),
  });
  const myScores = signedIn ? scores.data?.scores : undefined;

  const items = mergeLatest(
    opened,
    signedIn ? (watched.data?.items ?? []) : [],
    RAIL_LENGTH,
  );
  if (!hydrated || items.length === 0) return null;

  const today = new Date();
  const line = (item: (typeof items)[number]) => {
    const openedOn = item.openedAt ? toIsoDay(new Date(item.openedAt)) : "";
    const watchedOn = item.watchedOn ?? "";
    // Whichever happened last. ISO days compare correctly as text.
    if (watchedOn && watchedOn >= openedOn) {
      return copy.browse.latestWatched(relativeDay(watchedOn, today, copy.common.daysAgo));
    }
    if (openedOn) {
      return copy.browse.latestOpened(relativeDay(openedOn, today, copy.common.daysAgo));
    }
    return item.channelName;
  };

  return (
    <section data-testid="latest-watched" className="mb-7">
      <SectionHeading title={copy.browse.latestTitle} icon={History} />
      <div className="noscroll -mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:scroll-px-0 md:px-0">
        {items.map((item, index) => (
          <Link
            key={item.youtubeId}
            href={`/e/${encodeURIComponent(item.youtubeId)}`}
            prefetch={index < PRELOADED ? true : null}
            className="w-[168px] shrink-0 snap-start outline-none"
          >
            <Thumbnail
              src={thumbnailUrl(item.youtubeId)}
              sizes="168px"
              className="rounded-lg"
            >
              <MyScore score={myScores?.[item.youtubeId]} />
            </Thumbnail>
            <p className="mt-2 line-clamp-2 text-[13px] leading-snug font-semibold text-foreground">
              {item.title}
            </p>
            <p className="mt-1 text-[11px] text-subtle-foreground">{line(item)}</p>
            <NavProgress />
          </Link>
        ))}
      </div>
    </section>
  );
}

/**
 * The member's OWN rating. The star and the whole number set it apart from the
 * community average, which sits in the same corner of every other card.
 */
function MyScore({ score }: { score: number | undefined }) {
  const copy = useCopy();
  if (score === undefined) return null;

  return (
    <span
      data-testid="my-score"
      title={copy.browse.latestMyScore(score)}
      className={cn(
        "absolute top-1.5 left-1.5 inline-flex h-[23px] items-center gap-1 rounded-[6px] px-[7px] font-mono text-[12px] font-bold tabular",
        bandStyle(bandForScore(score)).cell,
      )}
    >
      <Star className="size-3 fill-current" aria-hidden />
      <span aria-hidden>{score}</span>
      <span className="sr-only">{copy.browse.latestMyScore(score)}</span>
    </span>
  );
}
