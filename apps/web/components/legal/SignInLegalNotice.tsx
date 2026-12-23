"use client";

import Link from "next/link";

import { useCopy } from "@/components/i18n/LocaleProvider";
import { cn } from "@/lib/utils";

/**
 * ⚖️ The line every sign-in entry point carries (legal audit 2026-12-23,
 * findings 1, 4 and 8): the terms, the privacy policy, that the display name
 * is PUBLIC, and the minimum age. Clerk's own modal gets the same two links
 * through `appearance.options` in `ViewerAuthProvider`; the "Require legal
 * consent" checkbox is a Clerk dashboard setting (owner step).
 */
export function SignInLegalNotice({ className }: { className?: string }) {
  const copy = useCopy();
  const link = "text-muted-foreground underline underline-offset-2 outline-none hover:text-foreground";

  return (
    <p className={cn("text-[12px] leading-relaxed text-subtle-foreground", className)}>
      {copy.legal.signInPrefix}{" "}
      <Link href="/terms" className={link}>
        {copy.legal.terms}
      </Link>{" "}
      {copy.legal.and}{" "}
      <Link href="/privacy" className={link}>
        {copy.legal.privacy}
      </Link>
      {copy.legal.signInSuffix}
    </p>
  );
}
