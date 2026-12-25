import type { WatchedEpisode } from "@/lib/api/podcast";
import type { RecentEpisode } from "@/lib/recent-episodes";

export interface LatestEpisode {
  youtubeId: string;
  title: string;
  channelName: string;
  openedAt?: number;
  /** ISO day of the most recent logged viewing, when there is one. */
  watchedOn?: string;
}

/**
 * Opened on this device + marked as watched, newest first, each episode once.
 *
 * A watch entry is a date with no time, so it counts from the END of its day:
 * something marked today sits next to what was opened today, not under it.
 */
export function mergeLatest(
  opened: RecentEpisode[],
  watched: Pick<WatchedEpisode, "youtube_id" | "title" | "channel_name" | "watched_on">[],
  limit: number,
): LatestEpisode[] {
  const byId = new Map<string, LatestEpisode & { at: number }>();

  for (const item of opened) {
    byId.set(item.youtubeId, { ...item, at: item.openedAt ?? 0 });
  }
  for (const item of watched) {
    const watchedOn = [...item.watched_on].sort().at(-1);
    if (!watchedOn) continue;
    const at = Date.parse(`${watchedOn}T23:59:59`);
    const known = byId.get(item.youtube_id);
    byId.set(item.youtube_id, {
      youtubeId: item.youtube_id,
      title: item.title,
      channelName: item.channel_name,
      openedAt: known?.openedAt,
      watchedOn,
      // An open is the more exact signal, so it decides the place when known.
      at: known?.openedAt ?? at,
    });
  }

  // `sort` is stable, so equal times keep the order the sources gave them.
  return [...byId.values()]
    .sort((a, b) => b.at - a.at)
    .slice(0, limit)
    .map(({ youtubeId, title, channelName, openedAt, watchedOn }) => ({
      youtubeId,
      title,
      channelName,
      openedAt,
      watchedOn,
    }));
}
