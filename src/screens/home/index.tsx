import React, { useState, useMemo, useEffect } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { useRouter, useIsFocused } from "expo-router";
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from "react-tv-space-navigation";
import { TVScreen, TVFocusable } from "@/components";
import {
  useAnimeHome,
  useAniListMedia,
  AppStorage,
  type ContinueWatchingItem,
} from "@/services";
import type { AnimeItem } from "@/types";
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
  const [continueWatching, setContinueWatching] = useState<
    ContinueWatchingItem[]
  >(() => AppStorage.getContinueWatching());

  useEffect(() => {
    if (!isScreenFocused) return;
    const timer = setTimeout(() => {
      const latest = AppStorage.getContinueWatching();
      setContinueWatching((prev) => {
        if (
          prev.length === latest.length &&
          prev.every(
            (p, idx) =>
              p.animeId === latest[idx]?.animeId &&
              p.episodeNumber === latest[idx]?.episodeNumber &&
              p.percentage === latest[idx]?.percentage,
          )
        ) {
          return prev;
        }
        return latest;
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [isScreenFocused]);

  // Active focused anime for dynamic backdrop and hero panel
  const [focusedAnimeOverride, setFocusedAnimeOverride] =
    useState<AnimeItem | null>(null);
  const focusedAnime = focusedAnimeOverride || homeData?.sliders?.[0] || null;

  const [favoriteOverride, setFavoriteOverride] = useState<boolean | null>(
    null,
  );
  const isFav =
    favoriteOverride !== null
      ? favoriteOverride
      : focusedAnime?.id
        ? AppStorage.isFavorite(focusedAnime.id)
        : false;

  // Enrich metadata with AniList GraphQL
  const { data: aniListData } = useAniListMedia(
    undefined,
    focusedAnime?.title || null,
  );

  // Determine highest quality backdrop image
  const backdropImageUrl = useMemo(() => {
    return (
      aniListData?.bannerImage ||
      focusedAnime?.banner ||
      focusedAnime?.thumbnail ||
      ""
    );
  }, [aniListData, focusedAnime]);

  const handleSelectAnime = (anime: AnimeItem) => {
    router.push({
      pathname: "/detail",
      params: {
        id: anime.id,
        slug: anime.id,
        title: anime.title,
      },
    });
  };

  const handleResumeContinueWatching = (item: ContinueWatchingItem) => {
    router.push({
      pathname: "/player",
      params: {
        slug: item.animeId,
        episodeId: item.episodeId,
        episodeNumber: String(item.episodeNumber),
        title: item.title,
      },
    });
  };

  const handleFocusAnime = (anime: AnimeItem) => {
    setFocusedAnimeOverride(anime);
    setFavoriteOverride(null);
  };

  const handleRemoveContinueWatching = (item: ContinueWatchingItem) => {
    AppStorage.removeContinueWatching(item.animeId);
    setContinueWatching(AppStorage.getContinueWatching());
  };

  const handleToggleFavorite = () => {
    if (!focusedAnime) return;
    const added = AppStorage.toggleFavorite(focusedAnime);
    setFavoriteOverride(added);
  };

  if (isLoading) {
    return (
      <TVScreen withSidebar>
        <View style={styles.centerContainer}>
          <TVFocusable
            autoFocus
            style={styles.loadingContainer}
            focusedStyle={styles.loadingContainerFocused}
          >
            {() => (
              <>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={styles.loadingText}>Caricamento KuroTV...</Text>
              </>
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
          <Text style={styles.errorSubtitle}>
            Impossibile recuperare i contenuti da AnimeWorld.
          </Text>
          <TVFocusable autoFocus onSelect={() => refetch()} style={styles.retryButton}>
            {() => <Text style={styles.retryText}>Riprova</Text>}
          </TVFocusable>
        </View>
      </TVScreen>
    );
  }

  const sliders = homeData.sliders || [];
  const topAnimeList =
    homeData.topAnime?.[0] || homeData.topAnime?.flat() || [];

  return (
    <TVScreen withSidebar>
      {/* Fullscreen Dynamic Crossfade Backdrop */}
      <HeroBackdrop imageUrl={backdropImageUrl} />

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
          />

        {/* Continue Watching Carousel */}
        {continueWatching.length > 0 && (
          <ContinueWatchingRow
            items={continueWatching}
            onResume={handleResumeContinueWatching}
            onRemove={handleRemoveContinueWatching}
          />
        )}

        {/* Trending Anime Carousel */}
        {homeData.trending?.length > 0 && (
          <CarouselRow
            title="Anime di Tendenza"
            items={homeData.trending}
            onSelect={handleSelectAnime}
            onFocus={handleFocusAnime}
          />
        )}

        {/* Category Carousels using @shopify/flash-list */}
        {homeData.all?.length > 0 && (
          <CarouselRow
            title="Novità della Settimana"
            items={homeData.all}
            onSelect={handleSelectAnime}
            onFocus={handleFocusAnime}
          />
        )}

        {homeData.subITA?.length > 0 && (
          <CarouselRow
            title="Sub ITA"
            items={homeData.subITA}
            onSelect={handleSelectAnime}
            onFocus={handleFocusAnime}
          />
        )}

        {homeData.dubbed?.length > 0 && (
          <CarouselRow
            title="Doppiati in Italiano"
            items={homeData.dubbed}
            onSelect={handleSelectAnime}
            onFocus={handleFocusAnime}
          />
        )}

        {homeData.ongoing?.length > 0 && (
          <CarouselRow
            title="Anime in Corso"
            items={homeData.ongoing}
            onSelect={handleSelectAnime}
            onFocus={handleFocusAnime}
          />
        )}

        {topAnimeList.length > 0 && (
          <CarouselRow
            title="Classifica Top Anime"
            items={topAnimeList}
            onSelect={handleSelectAnime}
            onFocus={handleFocusAnime}
          />
        )}

        {homeData.newAdded?.length > 0 && (
          <CarouselRow
            title="Ultime Uscite"
            items={homeData.newAdded}
            onSelect={handleSelectAnime}
            onFocus={handleFocusAnime}
          />
        )}

        {homeData.upcoming?.length > 0 && (
          <CarouselRow
            title={homeData.upcomingTitle || "Prossime Uscite"}
            items={homeData.upcoming}
            onSelect={handleSelectAnime}
            onFocus={handleFocusAnime}
          />
        )}
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
    </TVScreen>
  );
};
