"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";

import { notify } from "@/components/ui/toast";
import { isApiError } from "@/lib/api/client";
import type {
  FavoriteResult,
  RatingResult,
  ViewerState,
  WatchSummary,
} from "@/lib/api/podcast";
import { useViewerAuth } from "@/components/auth/ViewerAuthProvider";
import { viewerApi } from "@/lib/auth";
import { useCopy } from "@/components/i18n/LocaleProvider";
import { toIsoDay } from "@/lib/format";

/**
 * One place for everything the signed-in user has done with this episode.
 *
 * The episode page shows the same state in three places - the mobile score
 * strip, the mobile action bar and the desktop sidebar - so it lives in a
 * context rather than in each of them. Server-rendered content stays server
 * rendered and simply sits inside the provider as children.
 *
 * 🚨 Signed out is a first-class state, not an error. Every affordance stays
 * visible and opens the sign-in sheet instead of doing nothing.
 */
export interface EpisodeViewerSeed {
  youtubeId: string;
  title: string;
  watchUrl: string;
  publicScore: number | null;
  ratingCount: number;
  eliteScore: number | null;
  eliteBand: string | null;
}

type SheetKind = "rate" | "log" | "signin" | null;

interface EpisodeViewerValue extends EpisodeViewerSeed {
  signedIn: boolean;
  myRating: number | null;
  isFavorite: boolean;
  watchEvents: WatchSummary["events"];
  watchCount: number;
  sheet: SheetKind;
  openSheet: (kind: Exclude<SheetKind, null>) => void;
  closeSheet: () => void;
  /** Opens the rating sheet, or the sign-in sheet when there is no identity. */
  requestRate: () => void;
  requestLog: () => void;
  saveRating: (score: number) => Promise<void>;
  clearRating: () => Promise<void>;
  addWatch: (isoDay: string) => Promise<void>;
  removeWatch: (eventId: number) => Promise<void>;
  /**
   * Add the day, or remove it when it is already logged.
   *
   * 🚨 A real toggle. Tapping a logged day used to warn "already logged", which
   * left the calendar as the one control on the page you could not undo from -
   * a mis-tapped date could only be cleared from the list further down.
   */
  toggleWatchDate: (isoDay: string) => Promise<void>;
  toggleWatched: () => Promise<void>;
  toggleFavorite: () => Promise<void>;
  /**
   * True when there is an identity; otherwise opens the sign-in sheet and
   * returns false. Already supplied on the value - declaring it here lets the
   * cast and moment sections reuse the one sign-in affordance the page has,
   * instead of inventing a second one.
   */
  requireIdentity: () => boolean;
  /**
   * Which moments and cast proposals on this episode are the viewer's own.
   *
   * ⚡ Read once here and shared: the moments and cast sections used to fetch
   * the very same endpoint again, three identical calls per page view.
   */
  myMomentIds: number[];
  myProposalIds: number[];
  /** Re-read both after a write. Never rejects. */
  reloadOwnership: () => Promise<void>;
  /** Mark rows the server just created as the viewer's, without a round trip. */
  claimOwnership: (created: { moments?: number[]; proposals?: number[] }) => void;
}

/** Stable reference, so the derived values do not change identity per render. */
const EMPTY_IDS: number[] = [];

const EpisodeViewerContext = createContext<EpisodeViewerValue | null>(null);

export function useEpisodeViewer(): EpisodeViewerValue {
  const value = useContext(EpisodeViewerContext);
  if (!value) {
    throw new Error("useEpisodeViewer must be used inside EpisodeViewerProvider");
  }
  return value;
}

export function EpisodeViewerProvider({
  seed,
  children,
}: {
  seed: EpisodeViewerSeed;
  children: React.ReactNode;
}) {
  const copy = useCopy();
  const router = useRouter();
  const { signedIn } = useViewerAuth();
  const [myRating, setMyRating] = useState<number | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [watchEvents, setWatchEvents] = useState<WatchSummary["events"]>([]);
  const [sheet, setSheet] = useState<SheetKind>(null);
  // 🚨 DERIVED on sign-out, not reset in an effect (`set-state-in-effect`).
  const [fetchedMomentIds, setMomentIds] = useState<number[]>(EMPTY_IDS);
  const [fetchedProposalIds, setProposalIds] = useState<number[]>(EMPTY_IDS);
  const myMomentIds = signedIn ? fetchedMomentIds : EMPTY_IDS;
  const myProposalIds = signedIn ? fetchedProposalIds : EMPTY_IDS;

  const applyOwnership = useCallback((state: ViewerState) => {
    setMomentIds(state.my_moment_ids ?? EMPTY_IDS);
    setProposalIds(state.my_proposal_ids ?? EMPTY_IDS);
  }, []);

  /**
   * The public numbers after this viewer's own rating write, or null when they
   * have not written one on this episode yet.
   *
   * 🚨 The server render is the source of truth, and this is an OVERRIDE, not a
   * copy. Copying the props into state and re-syncing them in an effect looks
   * simpler but is wrong twice over: it paints the stale number for a frame
   * after a navigation, and it schedules a cascading render. Tagging the
   * override with the episode it belongs to makes the reset fall out of the
   * render instead.
   */
  const [override, setOverride] = useState<
    | null
    | {
        youtubeId: string;
        publicScore: number | null;
        ratingCount: number;
        eliteScore: number | null;
      }
  >(null);

  const live = override?.youtubeId === seed.youtubeId ? override : null;
  const publicScore = live ? live.publicScore : seed.publicScore;
  const ratingCount = live ? live.ratingCount : seed.ratingCount;
  const eliteScore = live ? live.eliteScore : seed.eliteScore;

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    const path = `/api/episodes/${encodeURIComponent(seed.youtubeId)}`;

    const viewerState = viewerApi.get<ViewerState>(`${path}/me`, {
      signal: controller.signal,
      cache: "no-store",
    });
    // On its own, so a failing watch history does not hide the owner controls.
    viewerState.then(applyOwnership).catch(() => undefined);

    Promise.all([
      viewerState,
      viewerApi.get<WatchSummary>(`${path}/watch`, {
        signal: controller.signal,
        cache: "no-store",
      }),
    ])
      .then(([state, watch]) => {
        setMyRating(state.rating ?? null);
        setIsFavorite(state.is_favorite);
        setWatchEvents(watch.events);
      })
      // Viewer state is additive. If it fails the page still works, so this
      // must not become a toast on every load of every episode.
      .catch(() => undefined);

    return () => controller.abort();
  }, [applyOwnership, seed.youtubeId, signedIn]);

  const closeSheet = useCallback(() => setSheet(null), []);
  const openSheet = useCallback(
    (kind: Exclude<SheetKind, null>) => setSheet(kind),
    [],
  );

  const requireIdentity = useCallback(() => {
    if (signedIn) return true;
    setSheet("signin");
    return false;
  }, [signedIn]);

  const applyRatingResult = useCallback(
    (result: RatingResult) => {
      setOverride({
        youtubeId: seed.youtubeId,
        publicScore: result.public_score,
        ratingCount: result.rating_count,
        eliteScore: result.elite_score,
      });
    },
    [seed.youtubeId],
  );

  const path = `/api/episodes/${encodeURIComponent(seed.youtubeId)}`;

  const reloadOwnership = useCallback(async () => {
    if (!signedIn) return;
    try {
      applyOwnership(
        await viewerApi.get<ViewerState>(`${path}/me`, { cache: "no-store" }),
      );
    } catch {
      // The write already succeeded; the next navigation picks this up.
    }
  }, [applyOwnership, path, signedIn]);

  const claimOwnership = useCallback(
    ({ moments = [], proposals = [] }: { moments?: number[]; proposals?: number[] }) => {
      if (moments.length) setMomentIds((ids) => [...ids, ...moments]);
      if (proposals.length) setProposalIds((ids) => [...ids, ...proposals]);
    },
    [],
  );

  /**
   * ⚡ EVERY WRITE BELOW UPDATES THE SCREEN FIRST and talks to the server after.
   * A round trip is 400-700ms from Bulgaria, and waiting for it is what made
   * each button feel broken (owner, 2026-12-25). A failure puts the old value
   * back and says so.
   *
   * Only the viewer's OWN state is predicted. The public score waits for the
   * server: a guessed average that then corrects itself reads as a bug.
   */
  const ratingWrite = useRef(0);

  const writeRating = useCallback(
    async (next: number | null, send: () => Promise<RatingResult>, done: string) => {
      const previous = myRating;
      const turn = ++ratingWrite.current;
      setMyRating(next);
      setSheet(null);
      try {
        const result = await send();
        // Two quick changes: only the last one may speak for the page.
        if (turn !== ratingWrite.current) return;
        applyRatingResult(result);
        notify.success(done);
        // The grid, the leaderboard and every card of this episode are server
        // rendered from the same numbers.
        router.refresh();
      } catch (error) {
        if (turn === ratingWrite.current) setMyRating(previous);
        notify.error(
          isApiError(error) ? error.userMessage : copy.rating.failedToast,
        );
      }
    },
    [applyRatingResult, copy, myRating, router],
  );

  const saveRating = useCallback(
    async (score: number) => {
      if (!requireIdentity()) return;
      await writeRating(
        score,
        () => viewerApi.put<RatingResult>(`${path}/rating`, { score }),
        copy.rating.savedToast,
      );
    },
    [copy, path, requireIdentity, writeRating],
  );

  const clearRating = useCallback(async () => {
    if (!requireIdentity()) return;
    await writeRating(
      null,
      () => viewerApi.delete<RatingResult>(`${path}/rating`),
      copy.rating.removedToast,
    );
  }, [copy, path, requireIdentity, writeRating]);

  /** Counts down from -1, so a viewing still being saved never has a real id. */
  const nextTempId = useRef(-1);

  const insertWatch = useCallback(
    async (isoDay: string) => {
      const tempId = nextTempId.current--;
      setWatchEvents((events) =>
        [
          { id: tempId, episode_id: 0, watched_on: isoDay, note: "" },
          ...events,
        ].sort((a, b) => b.watched_on.localeCompare(a.watched_on)),
      );
      try {
        const summary = await viewerApi.post<WatchSummary>(`${path}/watch`, {
          watched_on: isoDay,
        });
        // Swap only THIS row for the real one: another day may still be saving.
        setWatchEvents((events) => {
          const known = new Set(events.map((event) => event.id));
          const saved = summary.events.find(
            (event) => event.watched_on === isoDay && !known.has(event.id),
          );
          return events.flatMap((event) =>
            event.id === tempId ? (saved ? [saved] : []) : [event],
          );
        });
        notify.success(copy.watchLog.savedToast(isoDay));
      } catch (error) {
        setWatchEvents((events) => events.filter((event) => event.id !== tempId));
        notify.error(isApiError(error) ? error.userMessage : copy.errors.generic);
      }
    },
    [copy, path],
  );

  const deleteWatch = useCallback(
    async (target: WatchSummary["events"][number], done?: string) => {
      // Still being saved, so there is nothing on the server to delete yet.
      if (target.id < 0) return;
      setWatchEvents((events) => events.filter((event) => event.id !== target.id));
      try {
        await viewerApi.delete(`/api/watch/${target.id}`);
        if (done) notify.success(done);
      } catch (error) {
        setWatchEvents((events) =>
          [...events, target].sort((a, b) => b.watched_on.localeCompare(a.watched_on)),
        );
        notify.error(isApiError(error) ? error.userMessage : copy.errors.generic);
      }
    },
    [copy],
  );

  const addWatch = useCallback(
    async (isoDay: string) => {
      if (!requireIdentity()) return;

      // 🚨 The duplicate guard is the UI's, not the API's: `WatchEvent` has no
      // unique constraint on (user, episode, date) because a genuine second
      // viewing on the same day is legal data. What the design rejects is the
      // accidental double tap, so it is rejected here, where the intent is.
      if (watchEvents.some((event) => event.watched_on === isoDay)) {
        notify.warning(copy.watchLog.duplicateToast);
        return;
      }
      await insertWatch(isoDay);
    },
    [copy, insertWatch, requireIdentity, watchEvents],
  );

  const removeWatch = useCallback(
    async (eventId: number) => {
      if (!requireIdentity()) return;
      const target = watchEvents.find((event) => event.id === eventId);
      if (target) await deleteWatch(target);
    },
    [deleteWatch, requireIdentity, watchEvents],
  );

  const toggleWatchDate = useCallback(
    async (isoDay: string) => {
      if (!requireIdentity()) return;
      const existing = watchEvents.find((event) => event.watched_on === isoDay);
      if (existing) await deleteWatch(existing, copy.watchLog.removedToast(isoDay));
      else await insertWatch(isoDay);
    },
    [copy, deleteWatch, insertWatch, requireIdentity, watchEvents],
  );

  const toggleWatched = useCallback(async () => {
    if (!requireIdentity()) return;
    if (watchEvents.length === 0) {
      await addWatch(toIsoDay(new Date()));
      return;
    }
    // Already watched: the button opens the log rather than destroying it.
    setSheet("log");
  }, [addWatch, requireIdentity, watchEvents.length]);

  const toggleFavorite = useCallback(async () => {
    if (!requireIdentity()) return;
    const next = !isFavorite;
    setIsFavorite(next);
    try {
      if (next) {
        await viewerApi.put<FavoriteResult>(`${path}/favorite`);
        notify.success(copy.watchLog.favoriteToast);
      } else {
        await viewerApi.delete<FavoriteResult>(`${path}/favorite`);
        notify.success(copy.watchLog.unfavoriteToast);
      }
    } catch (error) {
      setIsFavorite(!next);
      notify.error(isApiError(error) ? error.userMessage : copy.errors.generic);
    }
  }, [copy, isFavorite, path, requireIdentity]);

  const value = useMemo<EpisodeViewerValue>(
    () => ({
      ...seed,
      publicScore,
      ratingCount,
      eliteScore,
      signedIn,
      myRating,
      isFavorite,
      watchEvents,
      watchCount: watchEvents.length,
      sheet,
      openSheet,
      closeSheet,
      requireIdentity,
      myMomentIds,
      myProposalIds,
      reloadOwnership,
      claimOwnership,
      requestRate: () => {
        if (requireIdentity()) setSheet("rate");
      },
      requestLog: () => {
        if (requireIdentity()) setSheet("log");
      },
      saveRating,
      clearRating,
      addWatch,
      removeWatch,
      toggleWatchDate,
      toggleWatched,
      toggleFavorite,
    }),
    [
      addWatch,
      clearRating,
      closeSheet,
      eliteScore,
      isFavorite,
      myMomentIds,
      myProposalIds,
      myRating,
      openSheet,
      publicScore,
      ratingCount,
      reloadOwnership,
      claimOwnership,
      removeWatch,
      requireIdentity,
      saveRating,
      seed,
      sheet,
      signedIn,
      toggleFavorite,
      toggleWatchDate,
      toggleWatched,
      watchEvents,
    ],
  );

  return (
    <EpisodeViewerContext.Provider value={value}>
      {children}
    </EpisodeViewerContext.Provider>
  );
}
