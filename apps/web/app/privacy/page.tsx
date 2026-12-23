import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";

import { LegalPage } from "@/components/legal/LegalPage";
import { privacyPolicy } from "@/lib/legal";
import { getCopy, getLocale } from "@/lib/locale";
import { absoluteUrl } from "@/lib/site";

/**
 * ⚖️ /privacy (legal audit 2026-12-23, finding 1). The text is in `lib/legal.ts`
 * (Bulgarian and English side by side); this route only picks the language.
 * Indexable on purpose: Google's OAuth review, the YouTube API audit and the
 * Clerk sign-up all link here, and a person must be able to find it.
 */
export async function generateMetadata(): Promise<Metadata> {
  const doc = privacyPolicy(await getLocale());
  return {
    title: doc.title,
    description: doc.description,
    alternates: { canonical: absoluteUrl("/privacy") },
  };
}

export default async function PrivacyPage() {
  const [copy, locale] = await Promise.all([getCopy(), getLocale()]);
  return <LegalPage doc={privacyPolicy(locale)} copy={copy} icon={ShieldCheck} />;
}
