"use client";

import { useState } from "react";
import Link from "next/link";
import { Flag } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { notify } from "@/components/ui/toast";
import { useCopy } from "@/components/i18n/LocaleProvider";
import { useViewerAuth } from "@/components/auth/ViewerAuthProvider";
import { DraftNotice } from "@/components/shared/DraftNotice";
import { draftKey } from "@/lib/drafts";
import { useDraft } from "@/lib/use-draft";
import { viewerApi } from "@/lib/auth";
import { api, isApiError } from "@/lib/api/client";
import type { Report } from "@/lib/api/podcast";
import { cn } from "@/lib/utils";
import { reportCategoryLabel } from "@/components/shared/report-categories";

/**
 * Categories that describe the SITE and therefore carry no target. The API
 * enforces the same split - "wrong participants" with nothing to point at
 * would be a perfectly valid, perfectly useless row.
 */
const TARGETLESS = ["bug", "suggestion"] as const;
const TARGETED = ["wrong_participants", "wrong_info", "not_an_episode", "other"] as const;

/**
 * ⚖️ Notices about CONTENT (DSA Art. 16, legal audit 2026-12-23, finding 5).
 * Offered on every form: on an item they point at it, from the footer they need
 * the link pasted (the API accepts them without a target, the form makes the
 * link required and puts it first in the text).
 */
const NOTICES = ["illegal", "privacy", "harassment"] as const;

type TargetType = "episode" | "comment" | "moment" | "episodetopic" | "rating";

interface Target {
  /** Omit both to file a general report about the site. */
  targetType?: TargetType;
  targetId?: number;
  /**
   * Offer "report the account that posted it" (moments and comments only: the
   * API files it against the author's profile, which has no public id).
   */
  authored?: boolean;
}

interface Props extends Target {
  /** Rendered as a small inline flag rather than a full button. */
  compact?: boolean;
  /** Icon-only flag for one item in a list (a moment, a comment). */
  item?: boolean;
  /** Accessible name of the icon-only flag. */
  itemLabel?: string;
}

/**
 * The form and the submit, with no opinion about what opened it.
 *
 * 🚨 Extracted so the header button and the inline trigger share ONE
 * implementation. Two copies of a form posting to a throttled, deduplicated
 * write endpoint is two places for the 409 handling to drift apart, and the
 * duplicate branch is the half nobody re-tests.
 *
 * `layout` decides only who draws the chrome: `inline` draws its own card and
 * heading, `sheet` lets the Sheet own the title and description it already
 * renders, so the same two lines do not appear twice.
 */
function ReportForm({
  targetType,
  targetId,
  authored = false,
  layout,
  onDone,
}: Target & { layout: "inline" | "sheet"; onDone: () => void }) {
  const copy = useCopy();
  const { signedIn } = useViewerAuth();

  const hasTarget = Boolean(targetType && targetId);
  // An authored item (moment, comment) is almost always reported for what it
  // SAYS, so the notice categories lead there; an episode keeps its catalogue
  // problems first.
  const categories = hasTarget
    ? authored
      ? [...NOTICES, "other", ...TARGETLESS]
      : [...TARGETED, ...NOTICES, ...TARGETLESS]
    : [...TARGETLESS, ...NOTICES];

  const [category, setCategory] = useState<string>(categories[0]);
  const [link, setLink] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  // 🍯 Honeypot: hidden from people, filled by naive bots. The API drops it.
  const [website, setWebsite] = useState("");
  const [goodFaith, setGoodFaith] = useState(false);
  const [aboutAuthor, setAboutAuthor] = useState(false);
  const isNotice = (NOTICES as readonly string[]).includes(category);
  const needsLink = isNotice && !hasTarget;
  // 🚨 Kept across a failed send. A report is often the LAST thing a member
  // will bother to write - "the search returns nothing" typed once and thrown
  // away by a 401 is a bug we simply never hear about.
  //
  // ⚠️ Unlike the episode composers, `restored` does NOT reopen anything. This
  // form lives inside a sheet, so it only mounts once the member has already
  // asked for it; a report sheet that opened itself on page load would be an
  // ambush. Mounting is the trigger, and that is enough.
  const draft = useDraft<string>(
    draftKey("report", targetType ?? "site", String(targetId ?? "")),
    "",
    (value) => value.trim().length === 0,
  );
  const reason = draft.value;
  const setReason = draft.setValue;
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const label = (key: string) => reportCategoryLabel(copy, key);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!reason.trim()) {
      setError(copy.report.detailPlaceholder);
      return;
    }
    if (needsLink && !link.trim()) {
      setError(copy.report.linkRequired);
      return;
    }
    if (category === "illegal" && !goodFaith) {
      setError(copy.report.goodFaithRequired);
      return;
    }
    if (!signedIn && !email.trim()) {
      setError(copy.report.emailRequired);
      return;
    }

    // A targetless category detaches the target even on an episode page: the
    // member is telling us the SITE is broken, not this episode.
    const targetless = (TARGETLESS as readonly string[]).includes(category);
    const text = needsLink ? `${link.trim()}\n\n${reason.trim()}` : reason.trim();
    const body: Record<string, unknown> = {
      category,
      reason: text,
      good_faith: category === "illegal" ? goodFaith : false,
    };
    if (hasTarget && !targetless) {
      body.target_type = targetType;
      body.target_id = targetId;
      if (authored && aboutAuthor) body.about_author = true;
    }

    setSaving(true);
    try {
      if (signedIn) {
        await viewerApi.post<Report>("/api/reports", body);
      } else {
        // ⚖️ No account needed (DSA Art. 16): an email to answer, a honeypot
        // and a per-IP hourly limit on the API instead of a sign-in wall.
        await api.post<Report>("/api/reports/anonymous", {
          ...body,
          reporter_email: email.trim(),
          reporter_name: name.trim(),
          website,
        });
      }
      draft.clear();
      onDone();
      notify.success(copy.report.sent);
    } catch (caught) {
      if (isApiError(caught) && caught.status === 409) {
        setError(copy.report.duplicate);
      } else {
        setError(isApiError(caught) ? caught.userMessage : copy.errors.generic);
      }
    } finally {
      setSaving(false);
    }
  }

  const inline = layout === "inline";

  return (
    <form
      onSubmit={submit}
      className={cn(
        "relative text-left",
        // `basis-full`: inside a flex row (a moment, a comment) the open form
        // takes its own line instead of squeezing beside the item.
        inline ? "mt-2 w-full basis-full rounded-lg border border-border bg-card p-3" : "mt-4",
      )}
    >
      {inline ? (
        <>
          <p className="text-small font-semibold">{copy.report.title}</p>
          <p className="mt-1 text-[12px] text-subtle-foreground">
            {signedIn ? copy.report.intro : copy.report.introSignedOut}
          </p>
        </>
      ) : !signedIn ? (
        <p className="text-[12px] text-subtle-foreground">{copy.report.introSignedOut}</p>
      ) : null}

      {draft.restored ? (
        <div className={cn(inline && "mt-3")}>
          <DraftNotice onDiscard={draft.clear} />
        </div>
      ) : null}

      <label className={cn("flex flex-col gap-1", inline && "mt-3")}>
        <span className="text-[12px] text-subtle-foreground">
          {copy.report.categoryLabel}
        </span>
        {/* ⚠️ `text-small` is 13px, which is the DESKTOP size the design
            specifies. The iOS focus-zoom fix is not this class: the unlayered
            rule in globals.css raises every input/textarea/select to 16px on
            coarse pointers and under 768px. Hardcoding 16px here would win on
            desktop too and quietly re-size the form for the pointer that never
            had the problem. */}
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="rounded-pill border border-border bg-background px-3 py-2 text-small"
        >
          {categories.map((key) => (
            <option key={key} value={key}>
              {label(key)}
            </option>
          ))}
        </select>
      </label>

      {authored && hasTarget && !(TARGETLESS as readonly string[]).includes(category) ? (
        <label className="mt-2 flex items-start gap-2 text-[12.5px] text-muted-foreground">
          <input
            type="checkbox"
            checked={aboutAuthor}
            onChange={(event) => setAboutAuthor(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>{copy.report.aboutAuthor}</span>
        </label>
      ) : null}

      {needsLink ? (
        <label className="mt-2 flex flex-col gap-1">
          <span className="text-[12px] text-subtle-foreground">{copy.report.linkLabel}</span>
          <input
            type="url"
            inputMode="url"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder={copy.report.linkPlaceholder}
            maxLength={300}
            className="rounded-pill border border-border bg-background px-3 py-2 text-small"
          />
        </label>
      ) : null}

      <label className="mt-2 flex flex-col gap-1">
        <span className="text-[12px] text-subtle-foreground">{copy.report.detailLabel}</span>
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={
            category === "illegal" ? copy.report.illegalHint : copy.report.detailPlaceholder
          }
          maxLength={isNotice ? 1600 : 280}
          rows={isNotice ? 5 : 3}
          className="rounded-lg border border-border bg-background px-3 py-2 text-small"
        />
      </label>

      {category === "illegal" ? (
        <label className="mt-2 flex items-start gap-2 text-[12.5px] text-muted-foreground">
          <input
            type="checkbox"
            checked={goodFaith}
            onChange={(event) => setGoodFaith(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>{copy.report.goodFaith}</span>
        </label>
      ) : null}

      {!signedIn ? (
        <>
          <label className="mt-2 flex flex-col gap-1">
            <span className="text-[12px] text-subtle-foreground">{copy.report.emailLabel}</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              className="rounded-pill border border-border bg-background px-3 py-2 text-small"
            />
            <span className="text-[11.5px] text-faint-foreground">{copy.report.emailHint}</span>
          </label>
          <label className="mt-2 flex flex-col gap-1">
            <span className="text-[12px] text-subtle-foreground">{copy.report.nameLabel}</span>
            <input
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              className="rounded-pill border border-border bg-background px-3 py-2 text-small"
            />
          </label>
          {/* Honeypot. Off-screen, not display:none (some bots skip those),
              out of the tab order and hidden from assistive technology. */}
          <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <input
              tabIndex={-1}
              autoComplete="off"
              name="website"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </div>
        </>
      ) : null}

      <div className={cn("flex gap-2", inline ? "mt-2.5" : "mt-4")}>
        <Button
          type="submit"
          size={inline ? "sm" : "lg"}
          disabled={saving}
          className={inline ? undefined : "flex-1"}
        >
          {copy.report.submit}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size={inline ? "sm" : "lg"}
          onClick={() => {
            setError(null);
            onDone();
          }}
        >
          {copy.report.cancel}
        </Button>
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-[12.5px] text-primary-text">
          {error}
        </p>
      ) : null}

      <Link
        href="/terms#reports"
        className="mt-2.5 inline-block text-[11.5px] text-faint-foreground underline underline-offset-2 outline-none hover:text-foreground"
      >
        {copy.report.rulesLink}
      </Link>
    </form>
  );
}

/**
 * The inline trigger: a flag that swaps itself for the form, in place.
 *
 * Used where the report is ABOUT something on the page - an episode, a comment
 * - and in the footer, where it is the site-wide entry point that can carry no
 * target at all.
 */
export function ReportDialog({
  targetType,
  targetId,
  authored = false,
  compact = false,
  item = false,
  itemLabel,
}: Props) {
  const copy = useCopy();
  const [open, setOpen] = useState(false);

  // ⚖️ No sign-in wall any more (legal audit 2026-12-23, finding 5): a person
  // named in a moment may have no account and must still be able to report.
  // Signed-out visitors get the email field instead.
  function start() {
    setOpen(true);
  }

  if (!open) {
    if (item) {
      // The per-item flag on a moment or a comment: icon only, so a list of
      // twenty moments does not read as twenty "Report" words.
      return (
        <button
          type="button"
          onClick={start}
          aria-label={itemLabel ?? copy.report.itemTrigger}
          title={itemLabel ?? copy.report.itemTrigger}
          className="tap-target inline-flex size-7 shrink-0 items-center justify-center rounded-pill text-faint-foreground outline-none hover:text-foreground"
        >
          <Flag className="size-3.5" aria-hidden strokeWidth={2.2} />
        </button>
      );
    }
    return compact ? (
      <button
        type="button"
        onClick={start}
        className="inline-flex items-center gap-1.5 text-[12px] text-subtle-foreground outline-none hover:text-foreground"
      >
        <Flag className="h-3.5 w-3.5" />
        {copy.report.trigger}
      </button>
    ) : (
      <Button variant="ghost" size="sm" onClick={start}>
        <Flag className="h-4 w-4" />
        {copy.report.trigger}
      </Button>
    );
  }

  return (
    <ReportForm
      targetType={targetType}
      targetId={targetId}
      authored={authored}
      layout="inline"
      onDone={() => setOpen(false)}
    />
  );
}

/**
 * The header entry point: one small flag that opens the form OVER the current
 * page.
 *
 * 🚨 A sheet, not the inline form, and not a link to a separate page. The whole
 * value of a report in the header is that it is filed from wherever the problem
 * is - navigating away loses the page being described, and the inline form
 * cannot expand inside a 54px sticky header.
 *
 * 🚨 It reuses `size="icon"` exactly like the settings button beside it. Both
 * carry `.tap-target`, which grows the hit area to 44px with an INVISIBLE
 * pseudo-element: at 390px a 38px control grows 3px a side into an 8px gap, so
 * two of them meet at 6px and do not overlap. A bigger control here would
 * silently start swallowing its neighbour taps with nothing on screen to show
 * it.
 *
 * It carries no target, so its categories are the two site-wide ones - which is
 * exactly what a header report is for.
 */
export function ReportSheetButton() {
  const copy = useCopy();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="elevated"
        size="icon"
        shape="rounded"
        aria-label={copy.report.trigger}
        onClick={() => setOpen(true)}
        className="tap-target text-muted-foreground"
      >
        <Flag className="size-[17px]" aria-hidden strokeWidth={2.2} />
      </Button>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={copy.report.title}
        description={copy.report.intro}
      >
        <ReportForm layout="sheet" onDone={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
