"use client";

import { useId, useState } from "react";
import { Clock, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PublicNameNotice } from "@/components/profile/PublicNameNotice";
import { useCopy } from "@/components/i18n/LocaleProvider";
import { useViewerAuth } from "@/components/auth/ViewerAuthProvider";
import { DraftNotice } from "@/components/shared/DraftNotice";
import { isApiError } from "@/lib/api/client";
import { draftKey } from "@/lib/drafts";
import { useDraft } from "@/lib/use-draft";
import { maskTimestampInput, parseTimestamp } from "@/lib/timestamp";
import { cn } from "@/lib/utils";

/** What a moment form holds between keystrokes and across a lost submit. */
export interface MomentDraft {
  time: string;
  label: string;
}

const EMPTY_DRAFT: MomentDraft = { time: "", label: "" };

const isDraftEmpty = (draft: MomentDraft) =>
  draft.time.trim().length === 0 && draft.label.trim().length === 0;

interface Props {
  youtubeId: string;
  /** Used to reject a time past the end BEFORE a round trip. */
  durationSec: number | null;
  onSignInRequired: () => void;
  /** Shows the row at once and saves it. Rejects when the save failed. */
  onAdd: (values: MomentDraft) => Promise<void>;
}

/**
 * Logging a moment: a timestamp plus a few words.
 *
 * 🚨 The typed timestamp is sent as a STRING and parsed by the API. This
 * component parses the same grammar only to show an error before the round
 * trip - the server re-parses regardless, because a client is never an
 * authority on its own input.
 */
export function MomentComposer({
  youtubeId,
  durationSec,
  onSignInRequired,
  onAdd,
}: Props) {
  const copy = useCopy();
  // 🚨 `ready` is Clerk's `isLoaded`. It was exposed with the auth seam in wave
  // 8 and, until now, read by nothing - which is precisely how a save button
  // came to be armed against a half-booted session whose token was still null.
  const { signedIn, ready } = useViewerAuth();

  // 🚨 Scoped to the episode. One shared "moment" key would carry a half-typed
  // label from one episode onto the next one opened.
  const draft = useDraft<MomentDraft>(
    draftKey("moment", youtubeId),
    EMPTY_DRAFT,
    isDraftEmpty,
  );
  const [opened, setOpen] = useState(false);
  // Restoring text nobody can see would be no restore at all, so a kept draft
  // opens the form itself. `acknowledge()` is what lets Cancel close it again
  // without discarding.
  const open = opened || draft.restored;
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function start() {
    // 🚨 `!ready` is NOT `!signedIn`. Treating "Clerk has not answered yet" as
    // signed out would throw the sign-in sheet at a member who is already
    // signed in. The trigger is disabled for the moment it takes to load.
    if (!ready) return;
    if (!signedIn) {
      onSignInRequired();
      return;
    }
    setOpen(true);
  }

  async function submit(values: MomentDraft) {
    setError(null);
    setSaving(true);
    // ⚡ Closed right away: the row is already in the list. The draft is NOT
    // cleared yet, so a failure below reopens the form exactly as it was typed.
    draft.acknowledge();
    setOpen(false);
    try {
      await onAdd(values);
      // 🚨 The draft is forgotten HERE and nowhere earlier - only a 2xx means
      // the text exists somewhere other than this browser.
      draft.clear();
    } catch (caught) {
      // `userMessage` is sourced from copy.errors, so it is localised. The
      // API's own `detail` is English developer text and must not be rendered
      // into a Bulgarian UI.
      setError(isApiError(caught) ? caught.userMessage : copy.errors.generic);
      setOpen(true);
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Button variant="outline" size="sm" className="mt-3" onClick={start} disabled={!ready} pending={saving}>
        {saving ? null : <Plus className="h-4 w-4" />}
        {signedIn ? copy.episode.momentAdd : copy.episode.momentSignedOut}
      </Button>
    );
  }

  return (
    <MomentForm
      values={draft.value}
      onChange={draft.setValue}
      durationSec={durationSec}
      submitLabel={copy.episode.momentSave}
      onSubmit={submit}
      serverError={error}
      notice={draft.restored ? <DraftNotice onDiscard={draft.clear} /> : null}
      onCancel={() => {
        // Closes the form and KEEPS the draft. Discarding is a separate,
        // named action on the notice - closing a form is not consent to
        // throw away what is in it.
        draft.acknowledge();
        setOpen(false);
        setError(null);
      }}
    />
  );
}

/**
 * Changing a moment you added: the same form, in place of the row.
 *
 * Mounted only while editing. Its draft lives under the moment's own key, so a
 * failed save or a reload brings the edited text back the next time it opens.
 */
export function MomentEditor({
  original,
  storageKey,
  durationSec,
  serverError,
  onSubmit,
  onCancel,
}: {
  original: MomentDraft;
  storageKey: string;
  durationSec: number | null;
  serverError: string | null;
  onSubmit: (values: MomentDraft) => void;
  onCancel: () => void;
}) {
  const copy = useCopy();
  const draft = useDraft<MomentDraft>(
    storageKey,
    original,
    (next) => next.time === original.time && next.label === original.label,
  );

  return (
    <MomentForm
      values={draft.value}
      onChange={draft.setValue}
      durationSec={durationSec}
      submitLabel={copy.episode.momentEditSave}
      onSubmit={onSubmit}
      serverError={serverError}
      notice={draft.restored ? <DraftNotice onDiscard={draft.clear} /> : null}
      onCancel={onCancel}
      className="mt-0 w-full"
    />
  );
}

/** The fields and their checks, shared by adding and editing. */
function MomentForm({
  values,
  onChange,
  durationSec,
  submitLabel,
  serverError,
  notice,
  onSubmit,
  onCancel,
  className,
}: {
  values: MomentDraft;
  onChange: (next: MomentDraft) => void;
  durationSec: number | null;
  submitLabel: string;
  serverError: string | null;
  notice: React.ReactNode;
  onSubmit: (values: MomentDraft) => void;
  onCancel: () => void;
  className?: string;
}) {
  const copy = useCopy();
  const hintId = useId();
  const [invalid, setInvalid] = useState<string | null>(null);
  const { time, label } = values;
  const error = invalid ?? serverError;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setInvalid(null);

    const parsed = parseTimestamp(time);
    if (!parsed.ok) {
      setInvalid(
        {
          malformed: copy.episode.momentTimeMalformed,
          overSixty: copy.episode.momentTimeOverSixty,
          tooLong: copy.episode.momentTimeTooLong,
          pastEnd: copy.episode.momentTimePastEnd,
        }[parsed.errorKey!],
      );
      return;
    }
    // `parsed.seconds === null` is the blank field, which is allowed and means
    // "a note about the whole episode". Only a real number can be past the end.
    if (parsed.seconds !== null && durationSec && parsed.seconds > durationSec) {
      setInvalid(copy.episode.momentTimePastEnd);
      return;
    }
    if (!label.trim()) {
      setInvalid(copy.episode.momentWhatPlaceholder);
      return;
    }
    onSubmit({ time: time.trim(), label: label.trim() });
  }

  return (
    <form
      onSubmit={submit}
      className={cn("mt-3 rounded-lg border border-border bg-card p-3", className)}
    >
      {notice}
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-[12px] text-subtle-foreground">
            {copy.episode.momentTimeLabel}{" "}
            <span className="text-muted-foreground">
              ({copy.episode.momentTimeOptional})
            </span>
          </span>
          <span className="relative">
            <Clock className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-subtle-foreground" />
            <input
              value={time}
              // 🚨 The colon is INSERTED, never typed. `inputMode="numeric"`
              // gives a digits-only keypad on a phone, so ":" was unreachable
              // on the device most of this audience uses. Keeping the numeric
              // keypad and punctuating for them is better than widening the
              // keyboard and leaving the key two taps deep. See
              // lib/timestamp.ts maskTimestampInput.
              onChange={(event) =>
                onChange({ time: maskTimestampInput(event.target.value), label })
              }
              placeholder={copy.episode.momentTimePlaceholder}
              inputMode="numeric"
              autoFocus
              aria-describedby={hintId}
              className="w-[124px] rounded-pill border border-border bg-background py-2 pr-3 pl-8 font-mono text-small tabular"
            />
          </span>
        </label>

        <label className="flex min-w-[180px] flex-1 flex-col gap-1">
          <span className="text-[12px] text-subtle-foreground">
            {copy.episode.momentWhatLabel}
          </span>
          <input
            value={label}
            onChange={(event) => onChange({ time, label: event.target.value })}
            placeholder={copy.episode.momentWhatPlaceholder}
            maxLength={200}
            className="rounded-pill border border-border bg-background px-3 py-2 text-small"
          />
        </label>

        <div className="flex gap-2">
          <Button type="submit" size="sm">
            {submitLabel}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            {copy.episode.momentCancel}
          </Button>
        </div>
      </div>

      {/* Always rendered, so the field never changes height when an error
          appears or clears - and so "you may leave this blank" is visible
          BEFORE someone gives up on the field, not after they submit. */}
      <p id={hintId} className="mt-2 text-[12px] text-subtle-foreground">
        {copy.episode.momentTimeHint}
      </p>
      <PublicNameNotice className="mt-1" />

      {error ? (
        <p role="alert" className="mt-1 text-[12.5px] text-primary-text">
          {error}
        </p>
      ) : null}
    </form>
  );
}
