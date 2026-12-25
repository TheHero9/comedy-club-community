"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { NavProgress } from "@/components/shared/NavProgress";
import { PersonAvatar } from "@/components/shared/PersonAvatar";
import { useCopy } from "@/components/i18n/LocaleProvider";
import { useViewerAuth } from "@/components/auth/ViewerAuthProvider";
import { useEpisodeViewer } from "./viewer/EpisodeViewerContext";
import { viewerApi } from "@/lib/auth";
import { notify } from "@/components/ui/toast";
import { api, isApiError } from "@/lib/api/client";
import type { EpisodeCast, Me, Person, Proposal } from "@/lib/api/podcast";

import { CastProposer, PendingCastRow, type CastItem } from "./CastProposer";

interface Props {
  youtubeId: string;
  /** Server-rendered, so first paint and crawlers see the confirmed cast. */
  initialCast: EpisodeCast;
  /** Admin-curated personas offered in the picker. */
  people: Person[];
}

/**
 * Confirmed cast plus open proposals.
 *
 * 🚨 The two lists stay visually and structurally separate. Only `confirmed`
 * exists in `EpisodeParticipant`, so only `confirmed` is what Meilisearch and
 * `?person=` agree with - rendering a pending guess as though it were settled
 * would make this page contradict every other surface on the site.
 *
 * Client-side for the same reason as the moments list: the cast is fetched
 * with `revalidate: 60` and `router.refresh()` does not invalidate the server
 * fetch cache, so a suggestion would take up to a minute to appear.
 *
 * ⚡ Every decision changes the list FIRST and saves after. A failure puts the
 * row back with the reason on it.
 */
export function CastSection({
  youtubeId,
  initialCast,
  people,
}: Props) {
  const copy = useCopy();
  const { signedIn } = useViewerAuth();
  const router = useRouter();
  const { requireIdentity, myProposalIds, reloadOwnership, claimOwnership } =
    useEpisodeViewer();
  const [cast, setCast] = useState<EpisodeCast>(initialCast);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const writing = useRef(0);
  const nextTempId = useRef(-1);

  /**
   * 🚨 The SAME `["me"]` key the header and the profile page use, so this is
   * deduped rather than a second round trip - the same reason `AppHeader` had
   * to read it instead of rendering its own idea of the viewer.
   *
   * 🔒 It decides what is RENDERED. Every endpoint the buttons call re-checks
   * the role on the server, because a hidden button is not a permission.
   */
  const me = useQuery({
    queryKey: ["me"],
    enabled: signedIn,
    retry: false,
    queryFn: ({ signal }) =>
      viewerApi.get<Me>("/api/me", { signal, cache: "no-store" }),
  });
  const isStaff = me.data?.role === "admin" || me.data?.role === "moderator";

  /**
   * One write. When the LAST one in flight lands, the cast is read back - never
   * earlier, or the answer would briefly undo a decision still on its way.
   */
  async function write<T>(send: () => Promise<T>): Promise<T> {
    writing.current += 1;
    try {
      return await send();
    } finally {
      writing.current -= 1;
      if (writing.current === 0) void readBack();
    }
  }

  async function readBack() {
    try {
      const [fresh] = await Promise.all([
        api.get<EpisodeCast>(`/api/episodes/${encodeURIComponent(youtubeId)}/participants`, {
          cache: "no-store",
        }),
        reloadOwnership(),
      ]);
      if (writing.current === 0) setCast(fresh);
      // Drops the router's remembered copy of this page (see MomentsSection).
      router.refresh();
    } catch {
      // The write succeeded; a failed refresh must not read as a failed save.
    }
  }

  async function propose(items: CastItem[]) {
    const waiting: Proposal[] = items.map((item) => ({
      id: nextTempId.current--,
      display_name: item.label,
      person_slug: item.person_slug ?? null,
      role: item.role,
      status: "pending",
      created_at: new Date().toISOString(),
      note: "",
      is_mine: true,
    }));
    const temp = new Set(waiting.map((row) => row.id));
    setCast((current) => ({ ...current, pending: [...current.pending, ...waiting] }));
    try {
      const saved = await write(() =>
        viewerApi.post<Proposal[]>(
          `/api/episodes/${encodeURIComponent(youtubeId)}/participants/batch`,
          {
            items: items.map(({ person_slug, name, role }) =>
              name ? { name, role } : { person_slug, role },
            ),
          },
        ),
      );
      const savedIds = new Set(saved.map((row) => row.id));
      claimOwnership({ proposals: [...savedIds] });
      setCast((current) => ({
        ...current,
        pending: [
          ...current.pending.filter((row) => !temp.has(row.id) && !savedIds.has(row.id)),
          ...saved,
        ],
      }));
      notify.success(copy.episode.castProposed);
    } catch (error) {
      setCast((current) => ({
        ...current,
        pending: current.pending.filter((row) => !temp.has(row.id)),
      }));
      throw error;
    }
  }

  /** Take a row off the list, do the work, and put it back if that failed. */
  async function decide(
    proposal: Proposal,
    send: () => Promise<unknown>,
    done?: string,
    approvedAs?: { slug: string; name: string },
  ) {
    setErrors((current) => ({ ...current, [proposal.id]: "" }));
    setCast((current) => ({
      confirmed:
        approvedAs && !current.confirmed.some((person) => person.slug === approvedAs.slug)
          ? [
              ...current.confirmed,
              { id: proposal.id, avatar_url: "", role: proposal.role, ...approvedAs },
            ]
          : current.confirmed,
      pending: current.pending.filter((row) => row.id !== proposal.id),
    }));
    try {
      await write(send);
      if (done) notify.success(done);
    } catch (error) {
      setCast((current) => ({
        confirmed: approvedAs
          ? current.confirmed.filter(
              (person) =>
                person.slug !== approvedAs.slug ||
                cast.confirmed.some((known) => known.slug === person.slug),
            )
          : current.confirmed,
        pending: current.pending.some((row) => row.id === proposal.id)
          ? current.pending
          : [...current.pending, proposal].sort((a, b) => a.id - b.id),
      }));
      // On the row, not a toast: a toast about "a suggestion" does not say which.
      setErrors((current) => ({
        ...current,
        [proposal.id]: isApiError(error) ? error.userMessage : copy.errors.generic,
      }));
    }
  }

  const reviewUrl = (proposal: Proposal, action: "approve" | "reject") =>
    `/api/moderation/participant-proposals/${proposal.id}/${action}`;

  const confirmed = cast.confirmed ?? [];
  const pending = cast.pending ?? [];

  return (
    <>
      {confirmed.length > 0 ? (
        <div className="noscroll mt-3 flex gap-2.5 overflow-x-auto pb-0.5">
          {confirmed.map((person) => (
            <Link
              key={person.slug}
              href={`/episodes?person=${encodeURIComponent(person.slug)}`}
              className="w-[92px] shrink-0 text-center outline-none"
            >
              <NavProgress />
              <span className="mx-auto block w-16">
                <PersonAvatar name={person.name} slug={person.slug} size="md" />
              </span>
              <span className="mt-2 block text-[12.5px] leading-tight font-semibold">
                {person.name}
              </span>
              <span className="mt-0.5 block text-[11px] text-subtle-foreground">
                {copy.episode.role(person.role)}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-2.5 text-small text-subtle-foreground">{copy.episode.castEmpty}</p>
      )}

      {pending.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-1.5">
          {pending.map((proposal) => (
            <PendingCastRow
              key={proposal.id}
              proposal={proposal}
              myProposalIds={myProposalIds}
              isStaff={isStaff}
              people={people}
              error={errors[proposal.id] || null}
              onApprove={(person) =>
                void decide(
                  proposal,
                  () =>
                    viewerApi.post(reviewUrl(proposal, "approve"), {
                      person_slug: person.slug,
                    }),
                  copy.episode.castApproved,
                  person,
                )
              }
              onReject={() =>
                void decide(
                  proposal,
                  () => viewerApi.post(reviewUrl(proposal, "reject"), {}),
                  copy.episode.castRejected,
                )
              }
              onWithdraw={() =>
                void decide(proposal, () =>
                  viewerApi.delete(`/api/participant-proposals/${proposal.id}`),
                )
              }
            />
          ))}
        </ul>
      ) : null}

      <CastProposer
        youtubeId={youtubeId}
        people={people}
        isStaff={isStaff}
        onSignInRequired={requireIdentity}
        onPropose={propose}
      />
    </>
  );
}
