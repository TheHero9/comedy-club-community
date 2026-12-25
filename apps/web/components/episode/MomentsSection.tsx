"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";

import { ConfirmIconButton } from "@/components/shared/ConfirmButton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ReportDialog } from "@/components/shared/ReportDialog";
import { useCopy } from "@/components/i18n/LocaleProvider";
import { useEpisodeViewer } from "./viewer/EpisodeViewerContext";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toast";
import { api, isApiError } from "@/lib/api/client";
import { viewerApi } from "@/lib/auth";
import { clearDraft, draftKey } from "@/lib/drafts";
import type { Moment } from "@/lib/api/podcast";
import { formatTimestamp, youtubeMomentUrl } from "@/lib/format";
import { formatTimestampInput, parseTimestamp } from "@/lib/timestamp";

import { MomentComposer, MomentEditor, type MomentDraft } from "./MomentComposer";

/**
 * How many rows a section shows before it collapses behind "show all".
 *
 * 🚨 The owner's concern, verbatim: "I don't know what will happen if you add
 * like 30 moments, if it will flood". It will - the moments list sits inside
 * an episode page that also carries ratings, topics and comments, so an
 * uncapped list pushes all of it below a wall of rows. Eight is roughly one
 * phone screen, which is the unit that matters here.
 */
const COLLAPSED_ROWS = 8;

interface Props {
  youtubeId: string;
  durationSec: number | null;
  /** Server-rendered list, so the first paint and the crawler both see content. */
  initialMoments: Moment[];
}

/** The API's own order: by time, notes without one at the end. */
function inOrder(moments: Moment[]): Moment[] {
  return [...moments].sort(
    (a, b) => (a.timestamp_sec ?? Infinity) - (b.timestamp_sec ?? Infinity) || a.id - b.id,
  );
}

const secondsOf = (values: MomentDraft) => parseTimestamp(values.time).seconds ?? null;

/**
 * The moments list, owning its own state after first paint.
 *
 * 🚨 WHY THIS IS A CLIENT COMPONENT rather than server-rendered with a
 * `router.refresh()` after each write: the list is fetched with
 * `{ next: { revalidate: 60 } }`, and `router.refresh()` explicitly does NOT
 * invalidate the server-side fetch cache. A member would add a moment, see
 * nothing change for up to a minute, and reasonably conclude the button was
 * broken. Re-fetching `no-store` here is the only way the new row appears at
 * the moment it exists.
 *
 * ⚡ Adding, editing and deleting change the list FIRST and save after; a failure
 * puts it back. Rows still being saved carry a negative id and no controls.
 *
 * The server still renders `initialMoments`, so SEO and first paint are
 * unaffected - this only takes over once the member interacts.
 */
export function MomentsSection({
  youtubeId,
  durationSec,
  initialMoments,
}: Props) {
  const copy = useCopy();
  const router = useRouter();
  const { requireIdentity, myMomentIds, reloadOwnership, claimOwnership } =
    useEpisodeViewer();
  const [moments, setMoments] = useState<Moment[]>(initialMoments);
  const writing = useRef(0);
  const nextTempId = useRef(-1);

  /**
   * One write. When the LAST one in flight lands, the list is read back so other
   * members' rows appear too - never earlier, or the answer would briefly undo
   * a change that is still on its way.
   *
   * 🔒 Ownership comes from the authed viewer-state call. The public list is
   * cached and has no actor, and its `author` is a display name.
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
        api.get<Moment[]>(`/api/episodes/${encodeURIComponent(youtubeId)}/moments`, {
          cache: "no-store",
        }),
        reloadOwnership(),
      ]);
      if (writing.current === 0) setMoments(fresh);
      // Drops the router's remembered copy of this page, so leaving and coming
      // back shows the change instead of the page from before it.
      router.refresh();
    } catch {
      // The write already succeeded; a failed refresh must not look like a
      // failed save. The next navigation picks it up.
    }
  }

  async function add(values: MomentDraft) {
    const tempId = nextTempId.current--;
    const optimistic: Moment = {
      id: tempId,
      timestamp_sec: secondsOf(values),
      label: values.label,
      score: 0,
      created_at: new Date().toISOString(),
      author: null,
      is_mine: true,
    };
    setMoments((current) => inOrder([...current, optimistic]));
    try {
      const saved = await write(() =>
        viewerApi.post<Moment>(
          `/api/episodes/${encodeURIComponent(youtubeId)}/moments`,
          // The STRING, not our parsed number. The API is the authority.
          { timestamp: values.time, label: values.label },
        ),
      );
      claimOwnership({ moments: [saved.id] });
      setMoments((current) =>
        inOrder([
          ...current.filter((moment) => moment.id !== tempId && moment.id !== saved.id),
          saved,
        ]),
      );
      notify.success(copy.episode.momentAdded);
    } catch (error) {
      setMoments((current) => current.filter((moment) => moment.id !== tempId));
      throw error;
    }
  }

  async function edit(original: Moment, values: MomentDraft) {
    const put = (next: Moment) =>
      setMoments((current) =>
        inOrder(current.map((moment) => (moment.id === next.id ? next : moment))),
      );
    put({ ...original, timestamp_sec: secondsOf(values), label: values.label });
    try {
      put(
        await write(() =>
          viewerApi.patch<Moment>(`/api/moments/${original.id}`, {
            timestamp: values.time,
            label: values.label,
          }),
        ),
      );
      notify.success(copy.episode.momentEdited);
    } catch (error) {
      put(original);
      throw error;
    }
  }

  async function remove(target: Moment) {
    setMoments((current) => current.filter((moment) => moment.id !== target.id));
    try {
      await write(() => viewerApi.delete(`/api/moments/${target.id}`));
      notify.success(copy.episode.momentDeleted);
    } catch (error) {
      setMoments((current) => inOrder([...current, target]));
      notify.error(isApiError(error) ? error.userMessage : copy.errors.generic);
    }
  }

  // 🚨 Split by OWNERSHIP, from `my_moment_ids` - the authed call - and never
  // from `author`, which is a display name two members can share.
  const isMine = (moment: Moment) => moment.id < 0 || myMomentIds.includes(moment.id);
  const mine = moments.filter(isMine);
  const theirs = moments.filter((moment) => !isMine(moment));
  const group = { youtubeId, durationSec, onEdit: edit, onDelete: remove };

  return (
    <>
      {/* 🚨 Printed whether or not there are moments. With moments present the
          list explained nothing, and with none the empty state only said
          "nothing labelled yet". */}
      <p className="mt-2.5 text-small text-subtle-foreground">
        {copy.episode.momentsHowTo}
      </p>

      {moments.length > 0 ? (
        <>
          <MomentTimeline moments={moments} durationSec={durationSec} />

          {/* Only headed once BOTH sections exist. A single heading over the
              only list on screen is noise, and "From everyone else" above
              every moment on an episode you have never touched is worse than
              noise - it is wrong. */}
          {mine.length > 0 ? (
            <MomentGroup
              heading={theirs.length > 0 ? copy.episode.momentsYours : null}
              moments={mine}
              owned
              {...group}
            />
          ) : null}

          {theirs.length > 0 ? (
            <MomentGroup
              heading={mine.length > 0 ? copy.episode.momentsOthers : null}
              moments={theirs}
              {...group}
            />
          ) : null}
        </>
      ) : (
        <EmptyState
          className="mt-3"
          title={copy.episode.momentsEmptyTitle}
          body={copy.episode.momentsEmptyBody}
        />
      )}

      <MomentComposer
        youtubeId={youtubeId}
        durationSec={durationSec}
        onSignInRequired={requireIdentity}
        onAdd={add}
      />
    </>
  );
}

/**
 * The tick bar: where in the episode the moments are.
 *
 * Ticks are positioned by timestamp, so the bar only means something once the
 * duration is known - and a moment with no timestamp has no position on it at
 * all, which is exactly why those are filtered out rather than pinned to 0.
 */
function MomentTimeline({
  moments,
  durationSec,
}: {
  moments: Moment[];
  durationSec: number | null;
}) {
  if (!durationSec) return null;

  const placed = moments.filter((moment) => moment.timestamp_sec !== null);
  if (placed.length === 0) return null;

  return (
    <div className="relative mt-3 h-8">
      <span className="absolute inset-x-0 top-[13px] h-1.5 rounded-pill bg-elevated" />
      {placed.map((moment) => (
        <span
          key={moment.id}
          className="absolute top-[7px] h-[18px] w-1 rounded-pill bg-gold"
          style={{
            left: `${Math.min(99, ((moment.timestamp_sec ?? 0) / durationSec) * 100)}%`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * One ownership group, capped until asked to expand.
 *
 * The cap is per-group on purpose: yours collapsing because someone else added
 * twenty would hide your own rows behind a control you did not cause.
 */
interface RowActions {
  youtubeId: string;
  durationSec: number | null;
  /** Rejects when the save failed, so the row can reopen its form. */
  onEdit: (moment: Moment, values: MomentDraft) => Promise<void>;
  onDelete: (moment: Moment) => Promise<void>;
}

function MomentGroup({
  heading,
  moments,
  owned = false,
  ...actions
}: RowActions & {
  heading: string | null;
  moments: Moment[];
  owned?: boolean;
}) {
  const copy = useCopy();
  const [expanded, setExpanded] = useState(false);
  const overflowing = moments.length > COLLAPSED_ROWS;
  const shown = expanded || !overflowing ? moments : moments.slice(0, COLLAPSED_ROWS);

  return (
    <div className="mt-3">
      {heading ? <p className="text-eyebrow">{heading}</p> : null}

      <ul className="mt-1.5 flex flex-col gap-2">
        {shown.map((moment) => (
          <MomentRow key={moment.id} moment={moment} owned={owned} {...actions} />
        ))}
      </ul>

      {overflowing ? (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          className="mt-2 rounded-pill border border-border px-3 py-1.5 text-[12.5px] text-subtle-foreground outline-none"
        >
          {expanded
            ? copy.episode.momentsShowFewer
            : copy.episode.momentsShowAll(moments.length)}
        </button>
      ) : null}
    </div>
  );
}

function MomentRow({
  moment,
  owned,
  youtubeId,
  durationSec,
  onEdit,
  onDelete,
}: RowActions & { moment: Moment; owned: boolean }) {
  const copy = useCopy();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const storageKey = draftKey("moment-edit", String(moment.id));

  if (editing) {
    return (
      <li className="flex">
        <MomentEditor
          original={{
            time: moment.timestamp_sec === null ? "" : formatTimestampInput(moment.timestamp_sec),
            label: moment.label,
          }}
          storageKey={storageKey}
          durationSec={durationSec}
          serverError={error}
          onCancel={() => {
            setEditing(false);
            setError(null);
          }}
          onSubmit={(values) => {
            setEditing(false);
            setError(null);
            onEdit(moment, values)
              .then(() => clearDraft(storageKey))
              .catch((caught) => {
                setError(isApiError(caught) ? caught.userMessage : copy.errors.generic);
                setEditing(true);
              });
          }}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-2">
      <MomentBody moment={moment} youtubeId={youtubeId} />
      {owned ? (
        // Still being saved: it has no id yet, so there is nothing to act on.
        moment.id < 0 ? null : (
          // 🚨 NO "yours" CHIP. The owner's read was "super useless": these two
          // controls only ever render on a row you own, so they already say it.
          <span className="ml-auto flex shrink-0 items-center gap-1">
            <Button
              variant="quiet"
              size="icon"
              className="size-[34px]"
              aria-label={copy.episode.momentEdit}
              onClick={() => setEditing(true)}
            >
              <Pencil className="size-3.5" aria-hidden />
            </Button>
            {/* Asks first: it sits next to Edit now, and there is no undo. */}
            <ConfirmIconButton
              label={copy.episode.momentDelete}
              confirmLabel={copy.episode.momentDeleteConfirm}
              onConfirm={() => void onDelete(moment)}
            />
          </span>
        )
      ) : (
        // ⚖️ Per-item report (DSA Art. 16, legal audit 2026-12-23, finding 5).
        // Not on your own moments: you can delete those.
        <ReportDialog
          item
          authored
          targetType="moment"
          targetId={moment.id}
          itemLabel={copy.report.reportMoment}
        />
      )}
    </li>
  );
}

/**
 * One row. A LINK when it points at a second of video, a plain block when it
 * does not.
 *
 * 🚨 The element type changes, not just the styling. A timestamp-less moment
 * is a note about the whole episode, and rendering it as an anchor to the
 * episode start would look like a working deep link and land at 0:00 - the
 * same reason `Moment.deep_link` returns None server-side rather than dropping
 * the `&t=`.
 */
function MomentBody({
  moment,
  youtubeId,
}: {
  moment: Moment;
  youtubeId: string;
}) {
  const copy = useCopy();
  const shell =
    "flex min-h-[52px] flex-1 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 outline-none";

  const inner = (
    <>
      {moment.timestamp_sec === null ? (
        <span
          title={copy.episode.momentNoteHint}
          className="inline-flex h-[27px] shrink-0 items-center rounded-sm border border-dashed border-border px-2 text-[11px] text-subtle-foreground"
        >
          {copy.episode.momentNote}
        </span>
      ) : (
        <span className="inline-flex h-[27px] shrink-0 items-center rounded-sm bg-elevated px-2 font-mono text-[12.5px] font-bold text-gold tabular">
          {formatTimestamp(moment.timestamp_sec)}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] leading-snug">{moment.label}</span>
        {moment.author ? (
          <span className="mt-0.5 block text-[11px] text-subtle-foreground">
            {moment.author}
          </span>
        ) : null}
      </span>
      {/* 🚨 NO VOTE COUNT. `Moment.score` is a model field with a default of 0
          and NO WRITER anywhere in the codebase - there is no `MomentVote`
          model (unlike `EpisodeTopicVote`, which is real) and no vote endpoint
          on any moment route. So it rendered a literal "0" on every moment in
          the catalogue, forever, and nothing could ever change it.

          Owner's question was simply "what's that number", which is the same
          reaction the "yours" chip got: a control that restates nothing is
          worse than an absent one, because the reader assumes it means
          something. This is the mirror of "an endpoint with no reader is not a
          feature" - a reader with no writer is not one either.

          `score` stays on the model and in `MomentOut`: it is where a real
          voting feature would land, and dropping it from the schema would be
          an API contract change for no gain. If voting is ever built, the
          count comes back HERE, with `copy.episode.momentVotes` restored. */}
    </>
  );

  if (moment.timestamp_sec === null) {
    return <div className={shell}>{inner}</div>;
  }

  return (
    <a
      href={youtubeMomentUrl(youtubeId, moment.timestamp_sec)}
      target="_blank"
      rel="noopener noreferrer"
      className={shell}
    >
      {inner}
    </a>
  );
}
