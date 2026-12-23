import { Page } from "@/components/shell/Page";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Safe here: /privacy never calls `notFound()`, so a Suspense boundary cannot
 * turn a 404 into a soft 404 (see `app/status/loading.tsx`). It exists so the
 * dynamic route (the locale cookie) is prefetched and opens at once.
 */
export default function Loading() {
  return (
    <Page className="max-w-[760px]">
      <Skeleton className="h-9 w-64 max-w-full" />
      <Skeleton className="mt-3 h-4 w-40" />
      <Skeleton className="mt-5 h-48 w-full rounded-xl" />
    </Page>
  );
}
