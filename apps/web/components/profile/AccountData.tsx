"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Trash2 } from "lucide-react";

import { useViewerAuth } from "@/components/auth/ViewerAuthProvider";
import { useCopy } from "@/components/i18n/LocaleProvider";
import { ConfirmButton } from "@/components/shared/ConfirmButton";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toast";
import type { AccountDeleted } from "@/lib/api/podcast";
import { isApiError } from "@/lib/api/client";
import { viewerApi } from "@/lib/auth";

/**
 * ⚖️ "Your data" on /me (legal audit 2026-12-23, finding 3; GDPR Art. 15, 17,
 * 20): download everything, or delete the account for good.
 *
 * 🔒 Both endpoints act on the verified actor only (`GET /api/me/export`,
 * `DELETE /api/me`); there is no user id to point at someone else. Deleting
 * also removes the Clerk account server-side, then signs out here.
 */
export function AccountData() {
  const copy = useCopy();
  const queryClient = useQueryClient();
  const { canSignIn, signOut } = useViewerAuth();
  const [busy, setBusy] = useState<"export" | "delete" | null>(null);

  async function download() {
    setBusy("export");
    try {
      const data = await viewerApi.get<unknown>("/api/me/export", { cache: "no-store" });
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `comedy-club-community-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      notify.success(copy.profile.exportStarted);
    } catch (caught) {
      notify.error(isApiError(caught) ? caught.userMessage : copy.errors.generic);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    try {
      const result = await viewerApi.delete<AccountDeleted>("/api/me");
      queryClient.clear();
      if (result.identity_provider_deleted || !canSignIn) {
        notify.success(copy.profile.deleted);
      } else {
        notify.error(copy.profile.deletedPartly);
      }
      if (canSignIn) signOut();
    } catch (caught) {
      notify.error(isApiError(caught) ? caught.userMessage : copy.errors.generic);
      setBusy(null);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="text-section-label">{copy.profile.dataTitle}</h2>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-subtle-foreground">
        {copy.profile.dataBody}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="md" disabled={busy !== null} onClick={download}>
          <Download className="size-4" aria-hidden />
          {copy.profile.exportData}
        </Button>
        <ConfirmButton
          onConfirm={remove}
          confirmLabel={copy.profile.deleteConfirmAction}
          question={copy.profile.deleteConfirm}
          disabled={busy !== null}
          className="text-primary-text"
        >
          <Trash2 className="size-4" aria-hidden />
          {copy.profile.deleteAccount}
        </ConfirmButton>
      </div>
      <nav
        aria-label={copy.legal.column}
        className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px]"
      >
        <Link href="/privacy" className="text-subtle-foreground underline underline-offset-2 outline-none hover:text-foreground">
          {copy.legal.privacy}
        </Link>
        <Link href="/terms" className="text-subtle-foreground underline underline-offset-2 outline-none hover:text-foreground">
          {copy.legal.terms}
        </Link>
      </nav>
    </section>
  );
}
