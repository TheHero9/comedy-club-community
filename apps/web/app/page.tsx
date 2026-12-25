import { redirect } from "next/navigation";

/**
 * The site opens on the episodes list. `next.config.ts` already answers `/` with
 * a redirect before anything renders; this is the same answer for any path that
 * does not go through it.
 */
export default function RootPage(): never {
  redirect("/episodes");
}
