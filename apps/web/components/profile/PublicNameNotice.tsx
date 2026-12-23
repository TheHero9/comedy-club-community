"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { useViewerAuth } from "@/components/auth/ViewerAuthProvider";
import { useCopy } from "@/components/i18n/LocaleProvider";
import type { Me } from "@/lib/api/podcast";
import { viewerApi } from "@/lib/auth";
import { cn } from "@/lib/utils";

/**
 * ⚖️ "Posted publicly as X" under a composer (legal audit 2026-12-23,
 * finding 4). The display name used to be published under every moment with
 * nothing telling the member it would be. Same `["me"]` query key as the
 * header and the profile, so this costs no extra request.
 */
export function PublicNameNotice({ className }: { className?: string }) {
  const copy = useCopy();
  const { signedIn } = useViewerAuth();
  const me = useQuery({
    queryKey: ["me"],
    enabled: signedIn,
    retry: false,
    queryFn: ({ signal }) => viewerApi.get<Me>("/api/me", { signal, cache: "no-store" }),
  });

  if (!me.data) return null;
  const name = me.data.display_name || copy.profile.unnamed;

  return (
    <p className={cn("text-[12px] text-subtle-foreground", className)}>
      {copy.profile.publicAs(name)}{" "}
      <Link href="/me" className="underline underline-offset-2 outline-none hover:text-foreground">
        {copy.profile.publicAsChange}
      </Link>
    </p>
  );
}
