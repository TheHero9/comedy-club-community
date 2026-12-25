import { Page } from "@/components/shell/Page";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * See `app/search/loading.tsx` for why every route needs one of these.
 *
 * Same grid, gaps and card shape as the real page, so the cards land where the
 * placeholders already are instead of the whole screen rearranging.
 */
export default function EpisodesLoading() {
  return (
    <Page>
      <Skeleton className="h-9 w-56 max-w-full" />
      <Skeleton className="mt-4 h-11 w-full rounded-pill" />
      <div className="mt-4.5 grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index}>
            <Skeleton className="aspect-video w-full rounded-[13px]" />
            <Skeleton className="mt-2.5 h-4 w-full" />
            <Skeleton className="mt-1.5 h-4 w-2/3" />
          </div>
        ))}
      </div>
    </Page>
  );
}
