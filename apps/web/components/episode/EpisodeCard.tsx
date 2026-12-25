"use client";

import { IntentLink } from "@/components/shared/IntentLink";
import { NavProgress } from "@/components/shared/NavProgress";

import { useCopy } from "@/components/i18n/LocaleProvider";
import { ChannelAvatar } from "@/components/shared/ChannelAvatar";
import { ScoreChip } from "@/components/shared/ScoreChip";
import { Thumbnail } from "@/components/shared/Thumbnail";
import type { EpisodeBrief } from "@/lib/api/podcast";
import { formatDate, formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * The card that almost every screen is built from.
 *
 * Title is clamped to 2 lines with `overflow-wrap: anywhere`: Bulgarian titles
 * are long compound words, and without the break one of them pushes the card
 * out of the grid. The 40px reserved by the clamp is what stops a mixed row of
 * one-line and two-line titles from making the grid jump.
 */
interface EpisodeCardProps {
  episode: EpisodeBrief;
  /** Responsive `sizes` hint for the thumbnail. */
  sizes?: string;
  /** Show the rating count next to the date. */
  showRatingCount?: boolean;
  /**
   * The owning channel's avatar, shown as a badge on the thumbnail.
   *
   * 🚨 Presence of the PROP - not truthiness of its value - is what turns the
   * badge on, so `""` still renders the initials fallback tile. That split is
   * the point: a channel whose avatar URL has gone stale (they are opaque
   * content hashes and do 404 between syncs) must still show a badge, while a
   * caller that never passes the prop gets no badge at all.
   *
   * Opt-in because it is only worth pixels in a MIXED list. On a channel page
   * every card carries the same avatar, which is noise, not information.
   *
   * ⚠️ Deliberately not a field on `EpisodeBrief`: the API would then ship it
   * on every episode of every list, including the 1,318-row channel grid whose
   * payload budget was expensive to win. Callers already holding the channel
   * list join it themselves for free.
   */
  channelAvatarUrl?: string | null;
  priority?: boolean;
  className?: string;
}

export function EpisodeCard({
  episode,
  sizes = "(min-width: 768px) 300px, 50vw",
  showRatingCount = false,
  channelAvatarUrl,
  priority = false,
  className,
}: EpisodeCardProps) {
  // A Client Component because the dictionary carries functions, which cannot
  // cross the RSC boundary as props. It still renders to HTML on the server.
  const copy = useCopy();
  const duration = formatDuration(episode.duration_sec);
  const date = formatDate(episode.upload_date, copy.common.months);
  const ratings =
    episode.public_score === null
      ? copy.episode.noRatingsShort
      : copy.episode.ratings(episode.rating_count);

  return (
    <IntentLink
      href={`/e/${episode.youtube_id}`}
      className={cn("group block outline-none", className)}
    >
      <Thumbnail
        src={episode.thumbnail_url}
        sizes={sizes}
        priority={priority}
        className="rounded-[13px]"
      >
        <span className="absolute top-[7px] left-[7px]">
          <ScoreChip
            score={episode.public_score}
            band={episode.band}
            size="sm"
          />
        </span>
        {channelAvatarUrl !== undefined ? (
          // Bottom-left is the only free corner: the score chip owns top-left
          // and the duration pill owns bottom-right. The ring separates the
          // badge from whatever the thumbnail happens to be behind it.
          <span className="absolute bottom-[7px] left-[7px]">
            <ChannelAvatar
              name={episode.channel_name}
              avatarUrl={channelAvatarUrl}
              size="xs"
              className="ring-2 ring-[rgba(20,17,15,0.55)]"
            />
          </span>
        ) : null}
        {duration ? (
          <span className="absolute right-[7px] bottom-[7px] rounded-[5px] bg-[rgba(20,17,15,0.86)] px-[5px] py-0.5 font-mono text-[11px] text-[#F7F4F0] tabular">
            {duration}
          </span>
        ) : null}
      </Thumbnail>

      <p className="text-title-card mt-2.5 line-clamp-2 text-foreground">
        {episode.title}
      </p>
      <p className="mt-1 text-[11.5px] text-subtle-foreground">
        {showRatingCount && date ? `${date} / ${ratings}` : date || ratings}
      </p>
      <NavProgress />
    </IntentLink>
  );
}

/**
 * The horizontal variant: a wide thumbnail, the title, and the score as a chip
 * on the right. Used for "recent episodes" under a grid and anywhere a list
 * reads better than a grid.
 */
export function EpisodeRow({
  episode,
  className,
}: {
  episode: EpisodeBrief;
  className?: string;
}) {
  const copy = useCopy();
  const duration = formatDuration(episode.duration_sec);
  const date = formatDate(episode.upload_date, copy.common.months);
  const ratings =
    episode.public_score === null
      ? copy.episode.noRatingsShort
      : copy.episode.ratings(episode.rating_count);

  return (
    <IntentLink
      href={`/e/${episode.youtube_id}`}
      className={cn("flex items-center gap-3 outline-none", className)}
    >
      <Thumbnail
        src={episode.thumbnail_url}
        sizes="(min-width: 768px) 180px, 120px"
        className="w-[120px] shrink-0 rounded-[11px] md:w-[180px]"
      >
        {duration ? (
          <span className="absolute right-[5px] bottom-[5px] rounded-[4px] bg-[rgba(20,17,15,0.86)] px-[5px] py-px font-mono text-[10px] text-[#F7F4F0] tabular">
            {duration}
          </span>
        ) : null}
      </Thumbnail>

      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[14.5px] leading-snug font-semibold text-foreground">
          {episode.title}
        </p>
        <p className="mt-1.5 text-[12px] text-subtle-foreground">
          {date ? `${date} / ${ratings}` : ratings}
        </p>
      </div>

      <ScoreChip
        score={episode.public_score}
        band={episode.band}
        size="lg"
        className="shrink-0"
      />
      <NavProgress />
    </IntentLink>
  );
}

/**
 * The 168px card used in the "similar episodes" rail. `reason` is why this
 * episode is here ("тема: хладилници", "с Даниел Петров") - the rail is
 * useless without it, because "similar" from an algorithm nobody can see is
 * just a second list of episodes.
 */
export function EpisodeRailCard({
  episode,
  reason,
}: {
  episode: EpisodeBrief;
  reason: string;
}) {
  return (
    <IntentLink
      href={`/e/${episode.youtube_id}`}
      className="w-[168px] shrink-0 outline-none"
    >
      <Thumbnail
        src={episode.thumbnail_url}
        sizes="168px"
        className="rounded-lg"
      >
        <span className="absolute top-1.5 left-1.5">
          <ScoreChip
            score={episode.public_score}
            band={episode.band}
            size="xs"
          />
        </span>
      </Thumbnail>
      <p className="mt-2 line-clamp-2 text-[13px] leading-snug font-semibold text-foreground">
        {episode.title}
      </p>
      <p className="mt-1 text-[11px] text-subtle-foreground">{reason}</p>
      <NavProgress />
    </IntentLink>
  );
}
