import type { Metadata } from "next";
import { ScrollText } from "lucide-react";

import { LegalPage } from "@/components/legal/LegalPage";
import { termsOfUse } from "@/lib/legal";
import { getCopy, getLocale } from "@/lib/locale";
import { absoluteUrl } from "@/lib/site";

/**
 * ⚖️ /terms (legal audit 2026-12-23, finding 1). The text is in `lib/legal.ts`
 * (Bulgarian and English side by side); this route only picks the language.
 * Indexable on purpose: Google's OAuth review, the YouTube API audit and the
 * Clerk sign-up all link here, and a person must be able to find it.
 */
export async function generateMetadata(): Promise<Metadata> {
  const doc = termsOfUse(await getLocale());
  return {
    title: doc.title,
    description: doc.description,
    alternates: { canonical: absoluteUrl("/terms") },
  };
}

export default async function TermsPage() {
  const [copy, locale] = await Promise.all([getCopy(), getLocale()]);
  return <LegalPage doc={termsOfUse(locale)} copy={copy} icon={ScrollText} />;
}
