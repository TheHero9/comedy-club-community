import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { Clock, LayoutGrid } from "lucide-react";

import { EpisodeRow } from "@/components/episode/EpisodeCard";
import { RatingsGrid } from "@/components/grid/RatingsGrid";
import { ChannelAvatar } from "@/components/shared/ChannelAvatar";
import { MetaLine, Page, SectionHeading, StatTile } from "@/components/shell/Page";
import { isApiError } from "@/lib/api/client";
import {
  getChannel,
  getChannelGrid,
  listEpisodes,
  type ChannelGrid,
} from "@/lib/api/podcast";
import { GRID_ANCHOR } from "@/components/grid/grid-model";
import { getCopy } from "@/lib/locale";
import { formatCompactNumber } from "@/lib/format";
import { decodeRouteParam } from "@/lib/route-params";
import { cn } from "@/lib/utils";

/**
 * 🚨 No `revalidate`: reading the locale cookie makes this dynamic. The grid
 * and channel fetches stay cached at the fetch layer (`PUBLIC_CACHE`).
 */
type ScoreKind = "public" | "elite";

function scoreKind(value: string | string[] | undefined): ScoreKind {
  return value === "elite" ? "elite" : "public";
}

export async function generateMetadata({
  params,
}: PageProps<"/channels/[slug]">): Promise<Metadata> {
  const copy = await getCopy();
  const { slug: rawSlug } = await params;
  const slug = decodeRouteParam(rawSlug);
  try {
    const channel = await getChannel(slug);
    return {
      title: channel.name,
      description: channel.description || copy.app.description,
    };
  } catch {
    return { title: copy.channels.title };
  }
}

/**
 * Derived numbers for the stats strip.
 *
 * All of them come out of the grid payload that the page already fetched, so
 * the strip costs no extra request. They all change when the public/elite
 * toggle flips, which is the point: switching recomputes every cell, every
 * year average AND the strip. A strip that kept showing public numbers under
 * an elite grid would be the most misleading thing on the page.
 */
function gridStats(grid: ChannelGrid) {
  let best: number | null = null;
  let ratingsGiven = 0;

  for (const row of grid.rows) {
    for (const cell of row.cells) {
      if (!cell) continue;
      ratingsGiven += cell.rating_count;
      if (cell.score !== null && (best === null || cell.score > best)) {
        best = cell.score;
      }
    }
  }

  const bestSeason = grid.seasons.reduce<{ year: number; average: number } | null>(
    (winner, season) =>
      season.average !== null && (winner === null || season.average > winner.average)
        ? { year: season.year, average: season.average }
        : winner,
    null,
  );

  return { best, ratingsGiven, bestSeason };
}

export default async function ChannelPage({
  params,
  searchParams,
}: PageProps<"/channels/[slug]">) {
  const copy = await getCopy();
  const { slug: rawSlug } = await params;
  const slug = decodeRouteParam(rawSlug);
  const query = await searchParams;
  const score = scoreKind(query.score);

  // ⚡ Grid and episode list need only the slug, so they start with the channel
  // instead of after it. The empty `.catch` only marks a failure as handled for
  // the 404 path below; the `await` further down still throws it.
  const contents = Promise.all([
    getChannelGrid(slug, score),
    listEpisodes({ channel: slug, limit: 5, sort: "newest" }),
  ]);
  contents.catch(() => undefined);

  let channel;
  try {
    channel = await getChannel(slug);
  } catch (error) {
    if (isApiError(error) && error.status === 404) notFound();
    throw error;
  }

  const [grid, episodes] = await contents;

  const { best, ratingsGiven, bestSeason } = gridStats(grid);
  const basePath = `/channels/${encodeURIComponent(slug)}`;

  return (
    <Page>
      <header className="flex items-start gap-3.5 md:gap-6">
        <ChannelAvatar
          name={channel.name}
          avatarUrl={channel.avatar_url}
          size="lg"
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-h1">{channel.name}</h1>
          <MetaLine
            className="mt-2"
            items={[
              channel.handle,
              copy.channels.episodeCount(channel.episode_count),
              channel.subscriber_count === null
                ? ""
                : copy.channels.subscribers(
                    formatCompactNumber(channel.subscriber_count),
                  ),
            ]}
          />
          {/* 🚨 The channel description used to render here and is gone
              (owner call, 2026-08-15). It is YouTube boilerplate - business
              enquiry addresses and social links - and it pushed the ratings
              grid, which is the reason to be on this page, below the fold.
              It is still fetched, because `generateMetadata` uses it as the
              page description where it is genuinely useful. */}
        </div>
      </header>

      <div className="mt-5 grid grid-cols-3 gap-2.5 md:grid-cols-5">
        <StatTile
          value={grid.overall_average === null ? "-" : grid.overall_average.toFixed(1)}
          label={
            score === "elite" ? copy.channel.statAverageElite : copy.channel.statAverage
          }
        />
        <StatTile
          value={copy.channel.ratedOf(grid.rated_count, grid.total_count)}
          label={copy.channel.statRated}
        />
        <StatTile
          value={best === null ? "-" : best.toFixed(1)}
          label={copy.channel.statBest}
          accent
        />
        <StatTile
          value={bestSeason === null ? "-" : String(bestSeason.year)}
          label={copy.channel.statBestYear}
          className="hidden md:block"
        />
        <StatTile
          value={String(ratingsGiven)}
          label={copy.channel.statRatings}
          className="hidden md:block"
        />
      </div>

      {/* 🚨 `id` and `scroll-mt` are a pair. Episode pages deep-link here with
          `#ratings-grid`, and without the scroll margin the sticky 54/64px
          header lands on top of the heading you just jumped to. */}
      <section id={GRID_ANCHOR} className="mt-7 scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-h2 flex items-center gap-2">
            <LayoutGrid
              className="size-[19px] shrink-0 text-subtle-foreground"
              aria-hidden
              strokeWidth={2.2}
            />
            {copy.channel.gridTitle}
          </h2>

          {/* Plain links, not client state: the toggle stays server-rendered,
              so it is shareable, indexable and works with JS off. */}
          <div
            role="group"
            aria-label={copy.channel.scoreModeLabel}
            className="flex rounded-pill border border-border-2 bg-card p-[3px]"
          >
            <ScoreModeLink
              href={basePath}
              label={copy.channel.publicScore}
              active={score === "public"}
            />
            <ScoreModeLink
              href={`${basePath}?score=elite`}
              label={copy.channel.eliteScore}
              active={score === "elite"}
            />
          </div>
        </div>

        {/* 🚨 There is NO "fit to screen" and NO "full view" button here, and
            both were tried (owner calls, 2026-08-16 and again the same day).

            "Fit to screen" scaled the inline grid with `transform: scale()`
            without shrinking its container, so the page grew a vertical
            scrollbar over empty space. Its replacement, a fullscreen overlay
            transposing years into columns, fitted the whole channel in one
            frame and was still rejected: on the 1,225-episode channel the
            cells collapse to a few pixels and the result reads as noise
            rather than as a chart. The owner's word was "awful".

            The answer that stuck (2026-08-16, same day) was to stop squeezing
            the channel into one frame at all: `RatingsGrid` WRAPS each year
            across the available width, so the whole catalogue is on the page
            at full cell size and the long axis is ordinary page scroll. The
            hint copy lives inside that component, because only it knows which
            of its two layouts a given channel gets. */}
        <RatingsGrid grid={grid} />
      </section>

      {episodes.items.length > 0 ? (
        <section className="mt-8">
          <SectionHeading
            title={copy.channel.recent}
            icon={Clock}
            action={
              <Link
                href={`/episodes?channel=${encodeURIComponent(slug)}`}
                className="text-[13.5px] font-semibold text-primary-text hover:text-primary-hover"
              >
                {copy.home.seeAll}
              </Link>
            }
          />
          <div className="mt-3.5 flex flex-col gap-2.5">
            {episodes.items.map((episode) => (
              <EpisodeRow key={episode.youtube_id} episode={episode} />
            ))}
          </div>
        </section>
      ) : null}
    </Page>
  );
}

function ScoreModeLink({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex h-[34px] items-center rounded-pill px-4 text-[13px] font-semibold transition-colors duration-120",
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}
