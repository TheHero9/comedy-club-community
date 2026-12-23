"use client";

import { useQuery } from "@tanstack/react-query";

import { useViewerAuth } from "@/components/auth/ViewerAuthProvider";
import { useCopy } from "@/components/i18n/LocaleProvider";
import type { ModerationDecision } from "@/lib/api/podcast";
import { viewerApi } from "@/lib/auth";
import { CONTACT } from "@/lib/contact";
import { formatDate } from "@/lib/format";

/**
 * ⚖️ Statements of reasons (DSA Art. 17, legal audit 2026-12-23, finding 5).
 *
 * Every hide / remove a moderator makes on someone else's content writes a
 * `ModerationDecision`; this is where its author reads it: what, when, the
 * ground, that a person decided, and how to contest. Renders nothing when
 * there is nothing to say, which is almost always.
 *
 * A suspension is recorded too, but a suspended account cannot load /me (the
 * API answers 401), so the admin emails that statement; see the audit notes.
 */
export function MyModerationDecisions() {
  const copy = useCopy();
  const { signedIn } = useViewerAuth();
  const decisions = useQuery({
    queryKey: ["me", "moderation"],
    enabled: signedIn,
    retry: false,
    queryFn: ({ signal }) =>
      viewerApi.get<ModerationDecision[]>("/api/me/moderation", { signal, cache: "no-store" }),
  });

  const rows = decisions.data ?? [];
  if (rows.length === 0) return null;

  const actionLabel = (action: string) =>
    ({
      hide_comment: copy.profile.decisionHideComment,
      remove_moment: copy.profile.decisionRemoveMoment,
      remove_label: copy.profile.decisionRemoveLabel,
      suspend_account: copy.profile.decisionSuspend,
    })[action] ?? copy.profile.decisionRemoveMoment;

  return (
    <section className="mt-8">
      <h2 className="text-[15px] font-semibold">{copy.profile.decisionsTitle}</h2>
      <ul className="mt-3 flex flex-col gap-2">
        {rows.map((decision) => (
          <li key={decision.id} className="rounded-lg border border-border bg-card px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-small font-semibold">{actionLabel(decision.action)}</span>
              <span className="font-mono text-[11px] text-faint-foreground tabular">
                {formatDate(decision.created_at, copy.common.months)}
              </span>
            </div>
            {decision.content_excerpt ? (
              <p className="mt-1 border-l-2 border-border pl-2.5 text-[12.5px] text-subtle-foreground">
                {decision.content_excerpt}
              </p>
            ) : null}
            {decision.statement ? (
              <p className="mt-1.5 text-small">{decision.statement}</p>
            ) : null}
            <p className="mt-1.5 text-[12px] text-subtle-foreground">
              {decision.ground === "illegal"
                ? copy.profile.decisionGroundIllegal
                : copy.profile.decisionGroundTerms}{" "}
              {copy.profile.decisionByPerson}
            </p>
            <p className="mt-1 text-[12px] text-faint-foreground">
              {copy.profile.decisionContest(CONTACT.email)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
