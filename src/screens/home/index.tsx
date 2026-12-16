import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { useUnistyles } from "react-native-unistyles";
import { useRouter, useIsFocused } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { SpatialNavigationScrollView, SpatialNavigationView } from "react-tv-space-navigation";
import { TVScreen, TVFocusable, TVButton, TVConfirmModal, TVMouseScrollArea } from "@/components";
import {
  useAnimeHome, useAniListMedia, useTmdbBackdrop, TmdbService, AppStorage,
  animeQueryKeys, episodeVideoQueryOptions, animeDetailQueryOptions, type ContinueWatchingItem,
} from "@/services";
import { useDpadPrefetch } from "@/hooks";
import type { AnimeItem } from "@/types";
import {
  areContinueWatchingListsEqual, useDelayedFetchingFlag, useHomeCaughtUpSync, useHomeSliderBackdropPrefetch,
} from "./helpers";
import { styles } from "./home.styles";
import {
  HomeHero, HeroBackdrop, HomeCarouselRow, HomeContinueWatchingRow, HomeSkeleton, HomeLoadingStatusBar,
} from "./components";

export { HomeHero, HeroBackdrop, HomeCarouselRow, HomeContinueWatchingRow };
export const CarouselRow = HomeCarouselRow;
export const ContinueWatchingRow = HomeContinueWatchingRow;

export const HomeScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useUnistyles();
  const { data: homeData, isLoading, isFetching, isError, refetch } = useAnimeHome();
  const isScreenFocused = useIsFocused();
  const [continueWatching, setContinueWatching] = useState<ContinueWatchingItem[]>(() => AppStorage.getContinueWatching());
  const [itemToRemove, setItemToRemove] = useState<ContinueWatchingItem | null>(null);
  const [restoreCwFocusId, setRestoreCwFocusId] = useState<string | null>(null);
  const focusedCwDuringLoadRef = useRef<string | null>(null);
  const loadingMountedAtRef = useRef<number>(0);
  const prevHasHomeDataRef = useRef<boolean>(Boolean(homeData));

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

  useEffect(() => {
    const hasData = Boolean(homeData);
    const justLoaded = !prevHasHomeDataRef.current && hasData;
    prevHasHomeDataRef.current = hasData;
    if (!hasData) {
      loadingMountedAtRef.current = Date.now();
      return;
    }
    if (justLoaded && focusedCwDuringLoadRef.current) {
      const targetId = focusedCwDuringLoadRef.current;
      focusedCwDuringLoadRef.current = null;
      const timer = setTimeout(() => setRestoreCwFocusId(targetId), 0);
      return () => clearTimeout(timer);
    }
  }, [homeData]);

  const { isRefreshingCaughtUp, handleRefreshCaughtUp } = useHomeCaughtUpSync(homeData, isScreenFocused, refetch, refreshContinueWatching);
  const isSlowBackgroundRefresh = useDelayedFetchingFlag(Boolean(homeData) && isFetching, 1200);

  const [staggerLevel, setStaggerLevel] = useState<number>(0);
  useEffect(() => {
    if (!homeData || staggerLevel >= 3) return;
    const timer = setTimeout(() => {
      setStaggerLevel((prev) => prev + 1);
    }, 40);
    return () => clearTimeout(timer);
  }, [homeData, staggerLevel]);

  const queryClient = useQueryClient();

  useEffect(() => {
    if (continueWatching.length === 0) return;
    const first = continueWatching[0];
    if (first.dataId) {
      void queryClient.prefetchQuery(episodeVideoQueryOptions({ id: first.episodeId, number: first.episodeNumber, dataId: first.dataId } as any, first.serverId || '9'));
    }
    if (first.animeId) void queryClient.prefetchQuery(animeDetailQueryOptions(first.animeId, queryClient));
  }, [continueWatching, queryClient]);

  const [focusedAnimeOverride, setFocusedAnimeOverride] = useState<AnimeItem | null>(null);
  const focusedAnime = focusedAnimeOverride || homeData?.sliders?.[0] || null;
  const [isFeaturedFocused, setIsFeaturedFocused] = useState<boolean>(true);

  useDpadPrefetch(focusedAnime, 200);
  const prefetchSliderImage = useCallback((url: string) => { void Image.prefetch(url, "memory-disk"); }, []);
  useHomeSliderBackdropPrefetch(homeData?.sliders, queryClient, prefetchSliderImage);

  const [favoriteOverride, setFavoriteOverride] = useState<boolean | null>(null);
  const isFav = favoriteOverride !== null ? favoriteOverride : focusedAnime?.id ? AppStorage.isFavorite(focusedAnime.id) : false;

  const [debouncedTitle, setDebouncedTitle] = useState<string | null>(focusedAnime?.title || null);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTitle(focusedAnime?.title || null), 200);
    return () => clearTimeout(timer);
  }, [focusedAnime?.title]);

  const focusedTitle = focusedAnime?.title;
  const instantCachedTmdbUrl = useMemo(() => (focusedTitle ? TmdbService.getCachedBackdrop({ title: focusedTitle }) : null), [focusedTitle]);
  const { data: aniListData, isLoading: isAniListLoading } = useAniListMedia(undefined, debouncedTitle);
  const isAniListMatched = Boolean(aniListData && focusedAnime?.title && debouncedTitle === focusedAnime?.title);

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

  const [lastStableBackdrop, setLastStableBackdrop] = useState<string>("");
  const resolvedBackdrop = useMemo(() => {
    const isTmdbMatched = Boolean(tmdbBackdropUrl && focusedAnime?.title && debouncedTitle === focusedAnime?.title);
    if (isTmdbMatched && tmdbBackdropUrl) return tmdbBackdropUrl;
    if (instantCachedTmdbUrl) return instantCachedTmdbUrl;
    const isResolvingTmdb = Boolean(focusedAnime?.title && (debouncedTitle !== focusedAnime.title || isAniListLoading || (isTmdbPending && !isTmdbError)));
    if (isResolvingTmdb && lastStableBackdrop) return null;
    return (isAniListMatched && aniListData?.bannerImage) || focusedAnime?.banner || focusedAnime?.thumbnail || "";
  }, [tmdbBackdropUrl, instantCachedTmdbUrl, isAniListMatched, isAniListLoading, isTmdbPending, isTmdbError, aniListData, debouncedTitle, focusedAnime, lastStableBackdrop]);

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
  const handleFocusCwDuringLoad = useCallback((item: ContinueWatchingItem) => {
    if (loadingMountedAtRef.current > 0 && Date.now() - loadingMountedAtRef.current > 180) {
      focusedCwDuringLoadRef.current = item.animeId;
    }
  }, []);

  const handleRemoveContinueWatching = useCallback((item: ContinueWatchingItem) => setItemToRemove(item), []);
  const handleConfirmRemoveCW = useCallback(() => {
    if (!itemToRemove) return;
    AppStorage.removeContinueWatching(itemToRemove.animeId);
    setContinueWatching(AppStorage.getContinueWatching());
    setItemToRemove(null);
  }, [itemToRemove]);

  const handleSeeAllUpcoming = useCallback(() => router.push('/upcoming'), [router]);
  const handleOpenSourceSettings = useCallback(() => router.push('/settings/source' as any), [router]);
  const handleOpenFavorites = useCallback(() => router.replace('/favorites' as any), [router]);
  const handleManualRetry = useCallback(() => {
    void queryClient.cancelQueries({ queryKey: animeQueryKeys.home() }).then(() => refetch());
  }, [queryClient, refetch]);

  const handleToggleFavorite = useCallback(() => {
    if (!focusedAnime) return;
    const added = AppStorage.toggleFavorite(focusedAnime);
    setFavoriteOverride(added);
  }, [focusedAnime]);

  const showLoadingSkeleton = !homeData && (isLoading || isFetching);
  const removeConfirmModal = itemToRemove ? (
    <TVConfirmModal
      visible={Boolean(itemToRemove)} title="Rimuovi da Continua a Guardare"
      message={`Vuoi rimuovere "${itemToRemove.title}" dalla sezione Continua a Guardare?`}
      confirmLabel="Rimuovi" confirmVariant="danger"
      onConfirm={handleConfirmRemoveCW} onCancel={() => setItemToRemove(null)}
    />
  ) : null;

  if (showLoadingSkeleton) {
    return (
      <TVScreen withSidebar onBack={itemToRemove ? () => setItemToRemove(null) : undefined}>
        <TVMouseScrollArea fillContainer>
          {(scrollRef) => (
            <SpatialNavigationScrollView ref={scrollRef as any} offsetFromStart={100} contentContainerStyle={styles.loadingScrollContent}>
              <SpatialNavigationView direction="vertical" key={`home-loading-${continueWatching.length > 0 ? "cw" : "nocw"}`}>
                <HomeLoadingStatusBar
                  autoFocusActions={continueWatching.length === 0} onRetry={handleManualRetry}
                  onChangeSource={handleOpenSourceSettings} onFocusAction={() => { focusedCwDuringLoadRef.current = null; }}
                />
                {continueWatching.length > 0 && (
                  <ContinueWatchingRow
                    items={continueWatching} autoFocusFirst onResume={handleResumeContinueWatching}
                    onRemove={handleRemoveContinueWatching} onFocus={handleFocusCwDuringLoad}
                  />
                )}
                <HomeSkeleton showHero={continueWatching.length === 0} carouselRowsCount={2} />
              </SpatialNavigationView>
            </SpatialNavigationScrollView>
          )}
        </TVMouseScrollArea>
        {removeConfirmModal}
      </TVScreen>
    );
  }

  if (isError || !homeData) {
    return (
      <TVScreen withSidebar onBack={itemToRemove ? () => setItemToRemove(null) : undefined}>
        <SpatialNavigationView
          direction="vertical" key={`home-error-${continueWatching.length > 0 ? "cw" : "nocw"}`}
          style={continueWatching.length > 0 ? styles.errorContainerWithCw : styles.centerContainer}
        >
          {continueWatching.length > 0 && (
            <ContinueWatchingRow items={continueWatching} autoFocusFirst onResume={handleResumeContinueWatching} onRemove={handleRemoveContinueWatching} />
          )}
          <View style={styles.errorCenterBlock}>
            <Text style={styles.errorTitle}>Errore di caricamento</Text>
            <Text style={styles.errorSubtitle}>Impossibile recuperare il catalogo AnimeWorld dai mirror disponibili.</Text>
            <SpatialNavigationView direction="horizontal" style={styles.errorActionsRow}>
              <TVFocusable autoFocus={continueWatching.length === 0} onSelect={handleManualRetry} style={styles.retryButton}>
                {() => <Text style={styles.retryText}>Riprova</Text>}
              </TVFocusable>
              <TVButton size="md" variant="secondary" label="CAMBIA SORGENTE" onSelect={handleOpenSourceSettings} />
              <TVButton size="md" variant="ghost" label="PREFERITI" onSelect={handleOpenFavorites} />
            </SpatialNavigationView>
          </View>
        </SpatialNavigationView>
        {removeConfirmModal}
      </TVScreen>
    );
  }

  const sliders = homeData.sliders || [];

  return (
    <TVScreen withSidebar onBack={itemToRemove ? () => setItemToRemove(null) : undefined}>
      <HeroBackdrop imageUrl={isFeaturedFocused ? backdropImageUrl : ""} />
      {isSlowBackgroundRefresh && (
        <View pointerEvents="none" style={styles.backgroundSyncBadge}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.backgroundSyncText}>AGGIORNAMENTO CATALOGO...</Text>
        </View>
      )}
      <TVMouseScrollArea fillContainer>
        {(scrollRef) => (
          <SpatialNavigationScrollView ref={scrollRef as any} offsetFromStart={120} contentContainerStyle={styles.scrollContent}>
            <SpatialNavigationView direction="vertical" key={`home-rows-container-${continueWatching.length > 0 ? "cw" : "nocw"}`}>
              <HomeHero
                focusedAnime={focusedAnime} backdropImageUrl={backdropImageUrl} aniListData={aniListData} isFav={isFav} sliders={sliders}
                onPlay={handleSelectAnime} onDetail={handleSelectAnime} onToggleFavorite={handleToggleFavorite}
                onFocusSlider={handleFocusAnime} onSelectSlider={handleSelectAnime} onFocusAction={handleFocusHeroAction}
              />
              {continueWatching.length > 0 && (
              <ContinueWatchingRow
                items={continueWatching} restoreFocusAnimeId={restoreCwFocusId}
                onResume={handleResumeContinueWatching} onRemove={handleRemoveContinueWatching}
                onFocus={handleRowFocus} onRefreshCaughtUp={handleRefreshCaughtUp} isRefreshingCaughtUp={isRefreshingCaughtUp}
              />
              )}
              {homeData.all?.length > 0 && (
              <CarouselRow title="Ultimi Episodi Usciti" items={homeData.all} onSelect={handleSelectAnime} onFocus={handleRowFocus} />
              )}
              {homeData.trending?.length > 0 && (
              <CarouselRow title="Tendenze" items={homeData.trending} onSelect={handleSelectAnime} onFocus={handleRowFocus} />
              )}
              {homeData.ongoing?.length > 0 && (
              <CarouselRow title="Anime in Corso" items={homeData.ongoing} onSelect={handleSelectAnime} onFocus={handleRowFocus} deferMount={staggerLevel < 1} />
              )}
              {homeData.upcoming?.length > 0 && (
              <CarouselRow title={homeData.upcomingTitle || "Prossime Uscite"} items={homeData.upcoming} onSelect={handleSelectAnime} onFocus={handleRowFocus} onSeeAll={handleSeeAllUpcoming} seeAllLabel="VEDI TUTTE" deferMount={staggerLevel < 2} />
              )}
              {homeData.newAdded?.length > 0 && (
              <CarouselRow title="Nuove Aggiunte" items={homeData.newAdded} onSelect={handleSelectAnime} onFocus={handleRowFocus} deferMount={staggerLevel < 3} />
              )}
            </SpatialNavigationView>
          </SpatialNavigationScrollView>
        )}
      </TVMouseScrollArea>
      {removeConfirmModal}
    </TVScreen>
  );
};
