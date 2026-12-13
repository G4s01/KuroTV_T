import React, { useState, useMemo, useEffect, useCallback } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { useUnistyles } from "react-native-unistyles";
import { useRouter, useIsFocused } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from "react-tv-space-navigation";
import { TVScreen, TVFocusable, TVConfirmModal } from "@/components";
import {
  useAnimeHome,
  useAniListMedia,
  useTmdbBackdrop,
  TmdbService,
  AppStorage,
  episodeVideoQueryOptions,
  animeDetailQueryOptions,
  type ContinueWatchingItem,
} from "@/services";
import { useDpadPrefetch } from "@/hooks";
import type { AnimeItem } from "@/types";
import {
  areContinueWatchingListsEqual,
  useHomeCaughtUpSync,
  useHomeSliderBackdropPrefetch,
} from "./helpers";
import { styles } from "./home.styles";
import {
  HomeHero,
  HeroBackdrop,
  HomeCarouselRow,
  HomeContinueWatchingRow,
} from "./components";

// Export subcomponents and aliases for backwards compatibility
export { HomeHero, HeroBackdrop, HomeCarouselRow, HomeContinueWatchingRow };
export const CarouselRow = HomeCarouselRow;
export const ContinueWatchingRow = HomeContinueWatchingRow;

export const HomeScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useUnistyles();

  const { data: homeData, isLoading, isError, refetch } = useAnimeHome();
  const isScreenFocused = useIsFocused();
  const [continueWatching, setContinueWatching] = useState<ContinueWatchingItem[]>(() => AppStorage.getContinueWatching());
  const [itemToRemove, setItemToRemove] = useState<ContinueWatchingItem | null>(null);

  const refreshContinueWatching = useCallback(() => {
    const latest = AppStorage.getContinueWatching();
    setContinueWatching((prev) => (areContinueWatchingListsEqual(prev, latest) ? prev : latest));
  }, []);

  useEffect(() => {
    const unsubscribeStorage = AppStorage.addStorageListener(refreshContinueWatching);
    const unsubscribeMutation = AppStorage.addMutationListener(refreshContinueWatching);
    const timer = isScreenFocused ? setTimeout(refreshContinueWatching, 0) : null;
    return () => {
      unsubscribeStorage();
      unsubscribeMutation();
      if (timer) clearTimeout(timer);
    };
  }, [isScreenFocused, refreshContinueWatching]);

  const { isRefreshingCaughtUp, handleRefreshCaughtUp } = useHomeCaughtUpSync(homeData, isScreenFocused, refetch, refreshContinueWatching);

  // Progressive staggered mounting of lower carousel rows to eliminate frame-0 thread blocking
  const [staggerLevel, setStaggerLevel] = useState<number>(0);
  useEffect(() => {
    if (!homeData || staggerLevel >= 3) return;
    const timer = setTimeout(() => {
      setStaggerLevel((prev) => prev + 1);
    }, 40);
    return () => clearTimeout(timer);
  }, [homeData, staggerLevel]);

  const queryClient = useQueryClient();

  // Predictive prefetching for the top Continue Watching item
  useEffect(() => {
    if (continueWatching.length === 0) return;
    const first = continueWatching[0];
    if (first.dataId) {
      void queryClient.prefetchQuery(episodeVideoQueryOptions({ id: first.episodeId, number: first.episodeNumber, dataId: first.dataId } as any, first.serverId || '9'));
    }
    if (first.animeId) void queryClient.prefetchQuery(animeDetailQueryOptions(first.animeId, queryClient));
  }, [continueWatching, queryClient]);

  // Active focused anime for dynamic backdrop and hero panel
  const [focusedAnimeOverride, setFocusedAnimeOverride] = useState<AnimeItem | null>(null);
  const focusedAnime = focusedAnimeOverride || homeData?.sliders?.[0] || null;

  // Track if a featured content (HomeHero sliders or action buttons) is currently selected
  const [isFeaturedFocused, setIsFeaturedFocused] = useState<boolean>(true);

  // Predictive D-pad prefetch for focused anime (detail page and images)
  useDpadPrefetch(focusedAnime, 200);
  const prefetchSliderImage = useCallback((url: string) => { void Image.prefetch(url, "memory-disk"); }, []);
  useHomeSliderBackdropPrefetch(homeData?.sliders, queryClient, prefetchSliderImage);

  const [favoriteOverride, setFavoriteOverride] = useState<boolean | null>(null);
  const isFav = favoriteOverride !== null ? favoriteOverride : focusedAnime?.id ? AppStorage.isFavorite(focusedAnime.id) : false;

  // Debounce focused anime title by 200ms for AniList GraphQL enrichment
  const [debouncedTitle, setDebouncedTitle] = useState<string | null>(focusedAnime?.title || null);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTitle(focusedAnime?.title || null), 200);
    return () => clearTimeout(timer);
  }, [focusedAnime?.title]);

  // Synchronous MMKV cache hit at t=0ms so revisiting/prefetched TOP titles never flash fallback artwork
  const focusedTitle = focusedAnime?.title;
  const instantCachedTmdbUrl = useMemo(() => (focusedTitle ? TmdbService.getCachedBackdrop({ title: focusedTitle }) : null), [focusedTitle]);

  // Enrich metadata with AniList GraphQL (debounced to avoid flooding GraphQL)
  const { data: aniListData, isLoading: isAniListLoading } = useAniListMedia(undefined, debouncedTitle);
  const isAniListMatched = Boolean(aniListData && focusedAnime?.title && debouncedTitle === focusedAnime?.title);

  // Fetch clean 16:9 HD backdrop from TMDB (using AniList English/Romaji titles once ready)
  const { data: tmdbBackdropUrl, isPending: isTmdbPending, isError: isTmdbError } = useTmdbBackdrop(
    {
      title: debouncedTitle,
      englishTitle: isAniListMatched ? aniListData?.title?.english : null,
      romajiTitle: isAniListMatched ? aniListData?.title?.romaji : null,
      anilistId: isAniListMatched ? aniListData?.id : null,
      year: isAniListMatched ? aniListData?.seasonYear : focusedAnime?.releaseYear,
      format: isAniListMatched ? aniListData?.format : null,
    },
    { enabled: Boolean(debouncedTitle && !isAniListLoading) },
  );

  // Determine highest quality 16:9 backdrop image without flashing intermediate cropped banners while TMDB resolves
  const [lastStableBackdrop, setLastStableBackdrop] = useState<string>("");
  const resolvedBackdrop = useMemo(() => {
    const isTmdbMatched = Boolean(tmdbBackdropUrl && focusedAnime?.title && debouncedTitle === focusedAnime?.title);
    if (isTmdbMatched && tmdbBackdropUrl) return tmdbBackdropUrl;
    if (instantCachedTmdbUrl) return instantCachedTmdbUrl;
    const isResolvingTmdb = Boolean(focusedAnime?.title && (debouncedTitle !== focusedAnime.title || isAniListLoading || (isTmdbPending && !isTmdbError)));
    if (isResolvingTmdb) return null;
    return (isAniListMatched && aniListData?.bannerImage) || focusedAnime?.banner || focusedAnime?.thumbnail || "";
  }, [tmdbBackdropUrl, instantCachedTmdbUrl, isAniListMatched, isAniListLoading, isTmdbPending, isTmdbError, aniListData, debouncedTitle, focusedAnime]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (resolvedBackdrop !== null) setLastStableBackdrop((prev) => (prev === resolvedBackdrop ? prev : resolvedBackdrop));
  }, [resolvedBackdrop]);

  const backdropImageUrl = resolvedBackdrop !== null ? resolvedBackdrop : lastStableBackdrop;

  const handleSelectAnime = useCallback((anime: AnimeItem) => {
    router.push({ pathname: "/detail", params: { id: anime.id, slug: anime.id, title: anime.title } });
  }, [router]);

  const handleResumeContinueWatching = useCallback((item: ContinueWatchingItem) => {
    if (item.isCaughtUp) {
      router.push({ pathname: "/detail", params: { id: item.animeId, slug: item.animeId, title: item.title } });
      return;
    }
    router.push({
      pathname: "/player",
      params: {
        slug: item.animeId, episodeId: item.episodeId, episodeNumber: String(item.episodeNumber), title: item.title,
        ...(item.dataId ? { dataId: item.dataId } : {}), ...(item.serverId ? { serverId: item.serverId } : {}),
      },
    });
  }, [router]);

  const handleFocusAnime = useCallback((anime: AnimeItem) => {
    setIsFeaturedFocused(true);
    setFocusedAnimeOverride(anime);
    setFavoriteOverride(null);
  }, []);

  const handleFocusHeroAction = useCallback(() => setIsFeaturedFocused(true), []);

  const handleRowFocus = useCallback(() => {
    setIsFeaturedFocused(false);
  }, []);

  const handleRemoveContinueWatching = useCallback((item: ContinueWatchingItem) => setItemToRemove(item), []);

  const handleConfirmRemoveCW = useCallback(() => {
    if (!itemToRemove) return;
    AppStorage.removeContinueWatching(itemToRemove.animeId);
    setContinueWatching(AppStorage.getContinueWatching());
    setItemToRemove(null);
  }, [itemToRemove]);

  const handleToggleFavorite = useCallback(() => {
    if (!focusedAnime) return;
    const added = AppStorage.toggleFavorite(focusedAnime);
    setFavoriteOverride(added);
  }, [focusedAnime]);

  const handleSeeAllUpcoming = useCallback(() => router.push('/upcoming'), [router]);

  if (isLoading) {
    return (
      <TVScreen withSidebar>
        <View style={styles.centerContainer}>
          <TVFocusable autoFocus style={styles.loadingContainer} focusedStyle={styles.loadingContainerFocused}>
            {() => (
              <View style={styles.loadingInner}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={styles.loadingText}>Caricamento KuroTV...</Text>
              </View>
            )}
          </TVFocusable>
        </View>
      </TVScreen>
    );
  }

  if (isError || !homeData) {
    return (
      <TVScreen withSidebar>
        <View style={styles.centerContainer}>
          <Text style={styles.errorTitle}>Errore di caricamento</Text>
          <Text style={styles.errorSubtitle}>Impossibile recuperare i contenuti da AnimeWorld.</Text>
          <TVFocusable autoFocus onSelect={() => refetch()} style={styles.retryButton}>
            {() => <Text style={styles.retryText}>Riprova</Text>}
          </TVFocusable>
        </View>
      </TVScreen>
    );
  }

  const sliders = homeData.sliders || [];

  return (
    <TVScreen
      withSidebar
      onBack={itemToRemove ? () => setItemToRemove(null) : undefined}
    >
      {/* Fullscreen Dynamic Crossfade Backdrop: visible only while a featured item in HomeHero is selected */}
      <HeroBackdrop imageUrl={isFeaturedFocused ? backdropImageUrl : ""} />

      {/* Main Spatial Scroll View */}
      <SpatialNavigationScrollView
        offsetFromStart={120}
        contentContainerStyle={styles.scrollContent}
      >
        <SpatialNavigationView
          direction="vertical"
          key={`home-rows-container-${continueWatching.length > 0 ? "cw" : "nocw"}`}
        >
          {/* Hero Section (16:9 widescreen in testata) */}
          <HomeHero
            focusedAnime={focusedAnime}
            backdropImageUrl={backdropImageUrl}
            aniListData={aniListData}
            isFav={isFav}
            sliders={sliders}
            onPlay={handleSelectAnime}
            onDetail={handleSelectAnime}
            onToggleFavorite={handleToggleFavorite}
            onFocusSlider={handleFocusAnime}
            onSelectSlider={handleSelectAnime}
            onFocusAction={handleFocusHeroAction}
          />

        {/* Continue Watching Carousel */}
        {continueWatching.length > 0 && (
          <ContinueWatchingRow
            items={continueWatching}
            onResume={handleResumeContinueWatching}
            onRemove={handleRemoveContinueWatching}
            onFocus={handleRowFocus}
            onRefreshCaughtUp={handleRefreshCaughtUp}
            isRefreshingCaughtUp={isRefreshingCaughtUp}
          />
        )}

        {/* Ultimi Episodi Usciti */}
        {homeData.all?.length > 0 && (
          <CarouselRow
            title="Ultimi Episodi Usciti"
            items={homeData.all}
            onSelect={handleSelectAnime}
            onFocus={handleRowFocus}
          />
        )}

        {/* Tendenze */}
        {homeData.trending?.length > 0 && (
          <CarouselRow
            title="Tendenze"
            items={homeData.trending}
            onSelect={handleSelectAnime}
            onFocus={handleRowFocus}
          />
        )}

        {/* Anime in Corso */}
        {homeData.ongoing?.length > 0 && (
          <CarouselRow
            title="Anime in Corso"
            items={homeData.ongoing}
            onSelect={handleSelectAnime}
            onFocus={handleRowFocus}
            deferMount={staggerLevel < 1}
          />
        )}

        {/* Prossime Uscite / Uscite della stagione corrente */}
        {homeData.upcoming?.length > 0 && (
          <CarouselRow
            title={homeData.upcomingTitle || "Prossime Uscite"}
            items={homeData.upcoming}
            onSelect={handleSelectAnime}
            onFocus={handleRowFocus}
            onSeeAll={handleSeeAllUpcoming}
            seeAllLabel="VEDI TUTTE"
            deferMount={staggerLevel < 2}
          />
        )}

        {/* Nuove Aggiunte */}
        {homeData.newAdded?.length > 0 && (
          <CarouselRow
            title="Nuove Aggiunte"
            items={homeData.newAdded}
            onSelect={handleSelectAnime}
            onFocus={handleRowFocus}
            deferMount={staggerLevel < 3}
          />
        )}
        </SpatialNavigationView>
      </SpatialNavigationScrollView>

      {itemToRemove && (
        <TVConfirmModal
          visible={Boolean(itemToRemove)}
          title="Rimuovi da Continua a Guardare"
          message={`Vuoi rimuovere "${itemToRemove.title}" dalla sezione Continua a Guardare?`}
          confirmLabel="Rimuovi"
          confirmVariant="danger"
          onConfirm={handleConfirmRemoveCW}
          onCancel={() => setItemToRemove(null)}
        />
      )}
    </TVScreen>
  );
};
