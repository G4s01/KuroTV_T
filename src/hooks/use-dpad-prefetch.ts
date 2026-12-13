import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { animeDetailQueryOptions, episodeVideoQueryOptions } from '@/services/queries';
import type { AnimeItem } from '@/types';
import type { ContinueWatchingItem } from '@/services/storage';

export function useDpadPrefetch(
  focusedItem: AnimeItem | ContinueWatchingItem | null | undefined,
  delayMs = 200,
): void {
  const queryClient = useQueryClient();
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!focusedItem) return;

    timerRef.current = setTimeout(() => {
      // 1. Continue Watching item: prefetch direct video stream & details
      if ('animeId' in focusedItem && focusedItem.animeId) {
        const cw = focusedItem;
        if (cw.dataId) {
          void queryClient.prefetchQuery(
            episodeVideoQueryOptions(
              {
                id: cw.episodeId,
                number: cw.episodeNumber,
                dataId: cw.dataId,
              } as any,
              cw.serverId || '9',
            ),
          );
        }
        void queryClient.prefetchQuery(
          animeDetailQueryOptions(cw.animeId, queryClient),
        );
        if (cw.thumbnail) {
          void Image.prefetch(cw.thumbnail, 'memory-disk');
        }
        return;
      }

      // 2. Anime card: prefetch detail page data & images
      if ('id' in focusedItem && focusedItem.id) {
        const anime = focusedItem;
        void queryClient.prefetchQuery(
          animeDetailQueryOptions(anime.id, queryClient),
        );
        if (anime.thumbnail) {
          void Image.prefetch(anime.thumbnail, 'memory-disk');
        }
        if (anime.banner) {
          void Image.prefetch(anime.banner, 'memory-disk');
        }
      }
    }, delayMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [focusedItem, delayMs, queryClient]);
}
