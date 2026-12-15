import { useCallback, useEffect, useRef, useState } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import {
  aniListMediaQueryOptions,
  syncCaughtUpWithHomeList,
  syncCaughtUpWithRemote,
  tmdbBackdropQueryOptions,
  type ContinueWatchingItem,
} from '@/services';
import type { AnimeHomePage, AnimeItem } from '@/types';

export function areContinueWatchingListsEqual(
  prev: ContinueWatchingItem[],
  next: ContinueWatchingItem[],
): boolean {
  if (prev.length !== next.length) return false;
  return prev.every(
    (p, idx) =>
      p.animeId === next[idx]?.animeId &&
      p.episodeNumber === next[idx]?.episodeNumber &&
      p.percentage === next[idx]?.percentage &&
      p.position === next[idx]?.position &&
      p.updatedAt === next[idx]?.updatedAt &&
      p.isCaughtUp === next[idx]?.isCaughtUp &&
      p.lastCheckedAt === next[idx]?.lastCheckedAt &&
      p.totalEpisodes === next[idx]?.totalEpisodes,
  );
}

export function extractCaughtUpSyncCandidates(
  homeData: AnimeHomePage | null | undefined,
): AnimeItem[] {
  if (!homeData) return [];
  return [
    ...(homeData.all || []),
    ...(homeData.newAdded || []),
    ...(homeData.sliders || []),
  ];
}

/**
 * Coordinates passive Home-list sync, 4h remote polling while focused,
 * and manual caught-up refresh triggers for ongoing series.
 */
export function useHomeCaughtUpSync(
  homeData: AnimeHomePage | null | undefined,
  isScreenFocused: boolean,
  refetchHome: () => Promise<unknown>,
  refreshContinueWatching: () => void,
) {
  const [isRefreshingCaughtUp, setIsRefreshingCaughtUp] = useState(false);

  useEffect(() => {
    if (!homeData) return;
    void syncCaughtUpWithHomeList(extractCaughtUpSyncCandidates(homeData));
  }, [homeData]);

  useEffect(() => {
    if (!isScreenFocused || !homeData) return;
    void syncCaughtUpWithRemote(false);
    const interval = setInterval(() => {
      void syncCaughtUpWithRemote(false);
    }, 60_000);
    return () => clearInterval(interval);
  }, [isScreenFocused, homeData]);

  const handleRefreshCaughtUp = useCallback(async () => {
    if (isRefreshingCaughtUp) return;
    setIsRefreshingCaughtUp(true);
    try {
      await Promise.all([refetchHome(), syncCaughtUpWithRemote(true)]);
      refreshContinueWatching();
    } finally {
      setIsRefreshingCaughtUp(false);
    }
  }, [isRefreshingCaughtUp, refetchHome, refreshContinueWatching]);

  return { isRefreshingCaughtUp, handleRefreshCaughtUp };
}

/**
 * Returns true only when background fetching has been active longer than `delayMs`,
 * avoiding UI flicker on fast cache/network updates.
 */
export function useDelayedFetchingFlag(isFetching: boolean, delayMs = 1200): boolean {
  const [delayedActive, setDelayedActive] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDelayedActive(isFetching);
    }, isFetching ? delayMs : 0);
    return () => clearTimeout(timer);
  }, [isFetching, delayMs]);

  return isFetching && delayedActive;
}

/**
 * Background-prefetches AniList metadata, TMDB 16:9 backdrops, and image bitmaps
 * for the Home featured sliders so D-Pad switching is instantaneous with zero flash.
 */
export function useHomeSliderBackdropPrefetch(
  sliders: AnimeItem[] | undefined,
  queryClient: QueryClient,
  onPrefetchImage?: (url: string) => void,
): void {
  const prefetchedSigRef = useRef<string>('');

  useEffect(() => {
    if (!sliders || sliders.length === 0) return;
    const sig = sliders.map((s) => s.id).join('|');
    if (prefetchedSigRef.current === sig) return;
    prefetchedSigRef.current = sig;

    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        for (const slider of sliders.slice(0, 12)) {
          if (cancelled || !slider.title) break;
          try {
            const aniList = await queryClient.fetchQuery(
              aniListMediaQueryOptions(undefined, slider.title),
            );
            if (cancelled) break;
            const tmdbUrl = await queryClient.fetchQuery(
              tmdbBackdropQueryOptions({
                title: slider.title,
                englishTitle: aniList?.title?.english ?? null,
                romajiTitle: aniList?.title?.romaji ?? null,
                anilistId: aniList?.id ?? null,
                year: aniList?.seasonYear ?? slider.releaseYear ?? null,
                format: aniList?.format ?? null,
              }),
            );
            if (!cancelled && tmdbUrl) {
              onPrefetchImage?.(tmdbUrl);
            }
          } catch {
            // Non-critical prefetch; ignore transient failures
          }
        }
      })();
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sliders, queryClient, onPrefetchImage]);
}
