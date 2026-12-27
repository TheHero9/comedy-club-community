import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Mic } from "lucide-react";

import { SearchTrigger } from "@/components/search/SearchTrigger";
import { ChannelAvatar } from "@/components/shared/ChannelAvatar";
import { EmptyState } from "@/components/shared/EmptyState";
import { NavProgress } from "@/components/shared/NavProgress";
import { Page, PageHeading } from "@/components/shell/Page";
import { listChannels } from "@/lib/api/podcast";
import { getCopy } from "@/lib/locale";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const copy = await getCopy();
  return {
    title: copy.channels.title,
    description: copy.app.description,
  };
}

/**
 * The search field and one plain row per channel, as on the old home page.
 *
 * No ratings here on purpose (owner, 2026-12-27): the cards with a bar chart per
 * year were rejected. Scores live on the channel's own page.
 */
export default async function ChannelsPage() {
  const copy = await getCopy();
  const channels = await listChannels();
  const totalEpisodes = channels.reduce(
    (sum, channel) => sum + channel.episode_count,
    0,
  );

  return (
    <Page>
      <SearchTrigger className="mb-6 max-w-[560px]" />
      <PageHeading title={copy.channels.title} icon={Mic} />
      <p className="text-body mt-2.5 text-muted-foreground">
        {copy.channels.subtitle(channels.length, totalEpisodes)}
      </p>

      {channels.length === 0 ? (
        <EmptyState
          className="mt-5"
          variant="card"
          title={copy.channels.title}
          body={copy.channels.empty}
        />
      ) : (
        <div className="mt-5 flex flex-col gap-2.5">
          {channels.map((channel) => (
            <Link
              key={channel.slug}
              href={`/channels/${encodeURIComponent(channel.slug)}`}
              className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-3.5 outline-none"
            >
              <ChannelAvatar
                name={channel.name}
                avatarUrl={channel.avatar_url}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-base font-semibold text-foreground">
                  {channel.name}
                </h2>
                <p className="mt-1 font-mono text-[12px] text-subtle-foreground tabular">
                  {copy.channels.episodeCount(channel.episode_count)}
                </p>
              </div>
              <ChevronRight
                className="size-[18px] shrink-0 text-faint-foreground"
                aria-hidden
                strokeWidth={2.2}
              />
              <NavProgress />
            </Link>
          ))}
        </div>
      )}
    </Page>
  );
}
