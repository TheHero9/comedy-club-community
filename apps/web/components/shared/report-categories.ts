import type { Copy } from "@/lib/copy";

/**
 * One label table for every place a report category is shown (the form, the
 * member's own list, the moderator queue). Three copies of this map had
 * already drifted once; a new category is added here and nowhere else.
 *
 * Takes the raw key and falls back internally, so no caller needs a literal
 * default (the copy scanner reads `?? "other"` at a call site as display text).
 */
export function reportCategoryLabel(copy: Copy, category: string | null | undefined): string {
  return (
    {
      wrong_participants: copy.report.catWrongParticipants,
      wrong_info: copy.report.catWrongInfo,
      not_an_episode: copy.report.catNotAnEpisode,
      bug: copy.report.catBug,
      suggestion: copy.report.catSuggestion,
      illegal: copy.report.catIllegal,
      privacy: copy.report.catPrivacy,
      harassment: copy.report.catHarassment,
      other: copy.report.catOther,
    }[category ?? ""] ?? copy.report.catOther
  );
}
