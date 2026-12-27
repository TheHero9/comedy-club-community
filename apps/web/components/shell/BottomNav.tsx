"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { List, Mic, Search, Trophy, User, type LucideIcon } from "lucide-react";

import { useCopy } from "@/components/i18n/LocaleProvider";
import { NavProgress } from "@/components/shared/NavProgress";
import { cn } from "@/lib/utils";

/**
 * The mobile bottom bar, 66px.
 *
 * 🚨 It is REPLACED by the episode action bar on `/e/:id`, never stacked with
 * it. Two fixed bars at the bottom of a 844px screen eat 132px and put the
 * primary action of the page above a nav the user did not ask for.
 */
export function BottomNav() {
  const copy = useCopy();
  const pathname = usePathname();

  // Built per render, not at module scope: a module-level table would freeze
  // whichever dictionary loaded first and never follow a locale change.
  const items = [
    // Channels first, on both bars (owner, 2026-12-27). `AppHeader` lists the
    // same places in the same order.
    { href: "/channels", label: copy.nav.channels, icon: Mic },
    { href: "/episodes", label: copy.nav.episodes, icon: List },
    { href: "/search", label: copy.nav.search, icon: Search },
    // Only the old home page linked here on a phone, and home is /episodes now.
    { href: "/leaderboard", label: copy.nav.leaderboard, icon: Trophy },
    { href: "/me", label: copy.nav.profile, icon: User },
  ];

  // The episode route owns the bottom of the screen.
  if (pathname.startsWith("/e/")) return null;

  return (
    <nav
      aria-label={copy.nav.primaryNav}
      className="fixed inset-x-0 bottom-0 z-30 flex h-[66px] border-t border-border bg-card-2 md:hidden"
    >
      {items.map((item) => {
        const active = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            // The whole page, ahead of the tap: four small pages everyone moves
            // between. Without it a tap showed a skeleton for 0.85s.
            prefetch={!active}
            aria-current={active ? "page" : undefined}
            className="flex min-w-0 flex-1"
          >
            <NavItem icon={item.icon} label={item.label} active={active} />
            <NavProgress />
          </Link>
        );
      })}
    </nav>
  );
}

/** Lights up on the tap itself, not when the next page has arrived. */
function NavItem({
  icon: Icon,
  label,
  active,
}: {
  icon: LucideIcon;
  label: string;
  active: boolean;
}) {
  const { pending } = useLinkStatus();
  const lit = active || pending;

  return (
    <span
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center justify-center gap-1",
        lit ? "text-primary-text" : "text-subtle-foreground",
      )}
    >
      <Icon className="size-5" aria-hidden strokeWidth={2.2} />
      <span className={cn("max-w-full truncate text-[10.5px]", lit ? "font-semibold" : "font-normal")}>
        {label}
      </span>
    </span>
  );
}
