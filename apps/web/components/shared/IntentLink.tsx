"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import Link from "next/link";

/** Long enough that sweeping the mouse across a grid loads nothing. */
const HOVER_INTENT_MS = 80;

/**
 * A Link that loads the whole page while the mouse is still resting on it.
 *
 * ⚡ `/e/[youtubeId]` and `/channels/[slug]` cannot have a `loading.tsx` (soft
 * 404s), and Next prefetches nothing for a dynamic route without one. So every
 * click started from zero. Hovering is 200-400ms of warning; this uses it.
 *
 * Mouse only. A finger landing on a card is usually the start of a scroll, and
 * would fetch a full page per swipe. Phones get the instant dim + progress bar.
 */
export function IntentLink({
  prefetch,
  onPointerEnter,
  onPointerLeave,
  ...props
}: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <Link
      {...props}
      prefetch={intent ? true : prefetch}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        if (event.pointerType !== "mouse") return;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setIntent(true), HOVER_INTENT_MS);
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        clearTimeout(timer.current);
      }}
    />
  );
}
