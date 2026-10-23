import {
  QueryClient,
  queryOptions,
  useQuery,
  type UseQueryResult,
} from "@tanstack/react-query";
import type {
  AnimeDetail,
  AnimeHomePage,
  AnimeItem,
  AniListMedia,
  DirectVideoSource,
  Episode,
  SearchFilter,
} from "@/types";
import { AnimeWorldScraper } from "../scraper";
import type { SearchResult } from "../scraper/parsers/search.parser";
import { AniListService } from "../anilist";

export const animeQueryKeys = {
  all: ["anime"] as const,
  home: () => [...animeQueryKeys.all, "home"] as const,
  latest: (page = 1) => [...animeQueryKeys.all, "latest", page] as const,
  detail: (id: string) => [...animeQueryKeys.all, "detail", id] as const,
  search: (filter: SearchFilter | string) =>
    [...animeQueryKeys.all, "search", filter] as const,
  video: (episodeDataId: string, serverId = "9") =>
    [...animeQueryKeys.all, "video", episodeDataId, serverId] as const,
  anilist: (id?: number | null, title?: string | null) =>
    [...animeQueryKeys.all, "anilist", id ?? null, title ?? null] as const,
};

// 1. Home Page Query Options
export const homeQueryOptions = () =>
  queryOptions({
    queryKey: animeQueryKeys.home(),
    queryFn: () => AnimeWorldScraper.getHomePage(),
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 30 * 60 * 1000,
  });

// 2. Latest Episodes Query Options
export const latestEpisodesQueryOptions = (page = 1) =>
  queryOptions({
    queryKey: animeQueryKeys.latest(page),
    queryFn: () => AnimeWorldScraper.getLatestEpisodes(page),
    staleTime: 5 * 60 * 1000,
    gcTime: 20 * 60 * 1000,
  });

// 3. Anime Detail Query Options
export const animeDetailQueryOptions = (id: string) =>
  queryOptions({
    queryKey: animeQueryKeys.detail(id),
    queryFn: () => AnimeWorldScraper.getAnimeDetail(id),
    enabled: Boolean(id),
    staleTime: 30 * 60 * 1000, // 30 minutes
    gcTime: 60 * 60 * 1000,
  });

// 4. Search Query Options
export const animeSearchQueryOptions = (filter: SearchFilter | string) =>
  queryOptions({
    queryKey: animeQueryKeys.search(filter),
    queryFn: () => AnimeWorldScraper.searchAnime(filter),
    staleTime: 5 * 60 * 1000,
  });

// 5. Episode Video Stream Query Options
export const episodeVideoQueryOptions = (
  episode: Episode | null | undefined,
  serverId = "9",
) =>
  queryOptions({
    queryKey: animeQueryKeys.video(episode?.dataId || "", serverId),
    queryFn: () =>
      episode ? AnimeWorldScraper.resolveEpisodeVideo(episode, serverId) : null,
    enabled: Boolean(episode?.dataId),
    staleTime: 5 * 60 * 1000, // 5 minutes (stream tokens/URLs expire)
    gcTime: 10 * 60 * 1000,
  });

// 6. AniList Media Metadata Query Options
export const aniListMediaQueryOptions = (
  anilistId?: number | null,
  fallbackTitle?: string | null,
) =>
  queryOptions({
    queryKey: animeQueryKeys.anilist(anilistId, fallbackTitle),
    queryFn: () =>
      AniListService.fetchMediaWithFallback(anilistId, fallbackTitle),
    enabled: Boolean(
      (anilistId && anilistId > 0) ||
      (fallbackTitle && fallbackTitle.trim().length > 0),
    ),
    staleTime: 24 * 60 * 60 * 1000, // 24 hours
    gcTime: 48 * 60 * 60 * 1000,
  });

// React Query Custom Hooks
export function useAnimeHome(): UseQueryResult<AnimeHomePage, Error> {
  return useQuery(homeQueryOptions());
}

export function useAnimeLatest(page = 1): UseQueryResult<AnimeItem[], Error> {
  return useQuery(latestEpisodesQueryOptions(page));
}

export function useAnimeDetail(
  id: string,
): UseQueryResult<AnimeDetail | null, Error> {
  return useQuery(animeDetailQueryOptions(id));
}

export function useAnimeSearch(
  filter: SearchFilter | string,
  options?: { enabled?: boolean },
): UseQueryResult<SearchResult, Error> {
  const hasFilter =
    typeof filter === "string"
      ? filter.trim().length > 0
      : Boolean(
          (filter.query && filter.query.trim().length > 0) ||
          (filter.keyword && filter.keyword.trim().length > 0) ||
          filter.genre !== undefined ||
          filter.year !== undefined ||
          filter.type !== undefined,
        );

  return useQuery({
    ...animeSearchQueryOptions(filter),
    enabled: options?.enabled ?? hasFilter,
  });
}

export function useEpisodeVideo(
  episode: Episode | null | undefined,
  serverId = "9",
  options?: { enabled?: boolean },
): UseQueryResult<DirectVideoSource | null, Error> {
  return useQuery({
    ...episodeVideoQueryOptions(episode, serverId),
    enabled: Boolean(options?.enabled !== false && episode?.dataId),
  });
}

export function useAniListMedia(
  anilistId?: number | null,
  fallbackTitle?: string | null,
): UseQueryResult<AniListMedia | null, Error> {
  return useQuery(aniListMediaQueryOptions(anilistId, fallbackTitle));
}

// Prefetch helpers for fast TV remote navigation
export async function prefetchAnimeDetail(
  queryClient: QueryClient,
  id: string,
): Promise<void> {
  if (!id) return;
  await queryClient.prefetchQuery(animeDetailQueryOptions(id));
}

export async function prefetchEpisodeVideo(
  queryClient: QueryClient,
  episode: Episode,
  serverId = "9",
): Promise<void> {
  if (!episode?.dataId) return;
  await queryClient.prefetchQuery(episodeVideoQueryOptions(episode, serverId));
}
