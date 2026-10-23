import React, { useState, useMemo, useRef, useEffect } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useRouter, useIsFocused } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { Play, Info, Heart, Star, Sparkle } from 'phosphor-react-native';
import { TVScreen, TVFocusable, AnimeCard } from '@/components';
import {
  useAnimeHome,
  useAniListMedia,
  AppStorage,
  type ContinueWatchingItem,
} from '@/services';
import { AnimeItem } from '@/types';

// Dynamic Fullscreen Hero Backdrop with Reanimated Crossfade
const HeroBackdrop: React.FC<{ imageUrl?: string }> = ({ imageUrl }) => {
  const [imageState, setImageState] = useState({ current: imageUrl || '', prev: '' });
  const fadeAnim = useSharedValue(1);
  const currentRef = useRef(imageState.current);

  useEffect(() => {
    if (imageUrl && imageUrl !== currentRef.current) {
      const prev = currentRef.current;
      currentRef.current = imageUrl;
      setImageState({ current: imageUrl, prev });
      fadeAnim.value = 0;
      fadeAnim.value = withTiming(1, { duration: 450 });
    }
  }, [imageUrl, fadeAnim]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: fadeAnim.value,
  }));

  const { current: currentUrl, prev: prevUrl } = imageState;

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
      {/* Previous image layer */}
      {prevUrl ? (
        <Image
          source={{ uri: prevUrl }}
          style={StyleSheet.absoluteFillObject}
          contentFit="cover"
          cachePolicy="disk"
        />
      ) : null}

      {/* Current crossfading image layer */}
      {currentUrl ? (
        <Animated.View style={[StyleSheet.absoluteFillObject, animatedStyle]}>
          <Image
            source={{ uri: currentUrl }}
            style={StyleSheet.absoluteFillObject}
            contentFit="cover"
            cachePolicy="disk"
          />
        </Animated.View>
      ) : null}

      {/* Vertical vignette gradient */}
      <LinearGradient
        colors={['rgba(0,0,0,0.15)', 'rgba(0,0,0,0.65)', '#000000']}
        locations={[0, 0.45, 0.95]}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Horizontal contrast gradient for UI text on the left */}
      <LinearGradient
        colors={['rgba(0,0,0,0.95)', 'rgba(0,0,0,0.7)', 'rgba(0,0,0,0.15)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.8, y: 0 }}
        locations={[0, 0.45, 1.0]}
        style={StyleSheet.absoluteFillObject}
      />
    </View>
  );
};

export const HomeScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useUnistyles();

  const { data: homeData, isLoading, isError, refetch } = useAnimeHome();
  const isScreenFocused = useIsFocused();
  const continueWatching = useMemo(() => {
    return isScreenFocused ? AppStorage.getContinueWatching() : [];
  }, [isScreenFocused]);

  // Active focused anime for dynamic backdrop and hero panel
  const [focusedAnimeOverride, setFocusedAnimeOverride] = useState<AnimeItem | null>(null);
  const focusedAnime = focusedAnimeOverride || homeData?.sliders?.[0] || null;

  const [favoriteOverride, setFavoriteOverride] = useState<boolean | null>(null);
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
      ''
    );
  }, [aniListData, focusedAnime]);

  const handleSelectAnime = (anime: AnimeItem) => {
    router.push({
      pathname: '/detail',
      params: {
        id: anime.id,
        slug: anime.id,
        title: anime.title,
      },
    });
  };

  const handleResumeContinueWatching = (item: ContinueWatchingItem) => {
    router.push({
      pathname: '/player',
      params: {
        slug: item.animeId,
        episodeId: item.episodeId,
        episodeNumber: String(item.episodeNumber),
      },
    });
  };

  const handleFocusAnime = (anime: AnimeItem) => {
    setFocusedAnimeOverride(anime);
    setFavoriteOverride(null);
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
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Caricamento KuroTV...</Text>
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
          <TVFocusable onSelect={() => refetch()} style={styles.retryButton}>
            {() => <Text style={styles.retryText}>Riprova</Text>}
          </TVFocusable>
        </View>
      </TVScreen>
    );
  }

  const sliders = homeData.sliders || [];
  const topAnimeList = homeData.topAnime?.[0] || homeData.topAnime?.flat() || [];

  const scoreText = aniListData?.averageScore
    ? `${(aniListData.averageScore / 10).toFixed(1)}`
    : focusedAnime?.score
    ? `${focusedAnime.score}`
    : null;

  const studioText = aniListData?.studios?.[0];
  const yearText = aniListData?.seasonYear || focusedAnime?.releaseYear;

  return (
    <TVScreen withSidebar>
      {/* Fullscreen Dynamic Crossfade Backdrop */}
      <HeroBackdrop imageUrl={backdropImageUrl} />

      {/* Main Spatial Scroll View */}
      <SpatialNavigationScrollView
        offsetFromStart={30}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero Section (16:9 widescreen in testata) */}
        <View style={styles.heroSection}>
          {/* Badge Row */}
          <View style={styles.badgeRow}>
            <View style={styles.featuredBadge}>
              <Sparkle size={14} color="#FFFFFF" weight="fill" />
              <Text style={styles.featuredBadgeText}>IN PRIMA VISIONE</Text>
            </View>

            {scoreText ? (
              <View style={styles.metaBadge}>
                <Star size={14} color="#F59E0B" weight="fill" />
                <Text style={styles.metaBadgeText}>{scoreText}</Text>
              </View>
            ) : null}

            {yearText ? (
              <View style={styles.metaBadge}>
                <Text style={styles.metaBadgeText}>{yearText}</Text>
              </View>
            ) : null}

            {studioText ? (
              <View style={styles.metaBadge}>
                <Text style={styles.metaBadgeText}>{studioText}</Text>
              </View>
            ) : null}
          </View>

          {/* Hero Title */}
          <Text numberOfLines={2} style={styles.heroTitle}>
            {focusedAnime?.title || 'Seleziona un titolo'}
          </Text>

          {/* Genres row */}
          {focusedAnime?.genres && focusedAnime.genres.length > 0 && (
            <View style={styles.genresRow}>
              {focusedAnime.genres.slice(0, 4).map((g) => (
                <View key={g} style={styles.genreChip}>
                  <Text style={styles.genreChipText}>{g}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Synopsis */}
          <Text numberOfLines={3} style={styles.heroSynopsis}>
            {focusedAnime?.synopsis ||
              aniListData?.description?.replace(/<[^>]+>/g, '') ||
              'Nessuna sinossi disponibile.'}
          </Text>

          {/* Action Buttons */}
          <SpatialNavigationView direction="horizontal" style={styles.heroActions}>
            <TVFocusable
              autoFocus
              onSelect={() => focusedAnime && handleSelectAnime(focusedAnime)}
              style={styles.heroPlayButton}
            >
              {({ isFocused }) => (
                <View style={styles.heroButtonContent}>
                  <Play
                    size={22}
                    weight="fill"
                    color={isFocused ? '#000000' : '#FFFFFF'}
                  />
                  <Text
                    style={[
                      styles.heroPlayText,
                      isFocused && styles.heroPlayTextFocused,
                    ]}
                  >
                    Guarda Ora
                  </Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={() => focusedAnime && handleSelectAnime(focusedAnime)}
              style={styles.heroDetailButton}
            >
              {() => (
                <View style={styles.heroButtonContent}>
                  <Info size={22} weight="bold" color="#FFFFFF" />
                  <Text style={styles.heroDetailText}>Dettagli</Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={handleToggleFavorite}
              style={styles.heroFavoriteButton}
            >
              {() => (
                <View style={styles.heroButtonContent}>
                  <Heart
                    size={22}
                    weight={isFav ? 'fill' : 'regular'}
                    color={isFav ? theme.colors.primary : '#FFFFFF'}
                  />
                  <Text style={styles.heroDetailText}>
                    {isFav ? 'Nei Preferiti' : 'Salva'}
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>

          {/* Widescreen Hero Slider Thumbnails Strip */}
          {sliders.length > 0 && (
            <View style={styles.sliderStripContainer}>
              <Text style={styles.sliderStripLabel}>TITOLI IN EVIDENZA</Text>
              <SpatialNavigationScrollView
                horizontal
                offsetFromStart={20}
                contentContainerStyle={styles.sliderStrip}
              >
                {sliders.map((item) => {
                  const isCurrent = focusedAnime?.id === item.id;
                  return (
                    <TVFocusable
                      key={item.id}
                      onFocus={() => handleFocusAnime(item)}
                      onSelect={() => handleSelectAnime(item)}
                      style={[
                        styles.sliderMiniCard,
                        isCurrent && styles.sliderMiniCardSelected,
                      ]}
                    >
                      {() => (
                        <View style={styles.sliderMiniInner}>
                          <Image
                            source={{ uri: item.thumbnail }}
                            style={styles.sliderMiniImage}
                            contentFit="cover"
                            cachePolicy="disk"
                          />
                          <LinearGradient
                            colors={['transparent', 'rgba(0,0,0,0.85)']}
                            style={styles.sliderMiniOverlay}
                          >
                            <Text numberOfLines={1} style={styles.sliderMiniTitle}>
                              {item.title}
                            </Text>
                          </LinearGradient>
                        </View>
                      )}
                    </TVFocusable>
                  );
                })}
              </SpatialNavigationScrollView>
            </View>
          )}
        </View>

        {/* Continue Watching Carousel */}
        {continueWatching.length > 0 && (
          <ContinueWatchingRow
            items={continueWatching}
            onResume={handleResumeContinueWatching}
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
      </SpatialNavigationScrollView>
    </TVScreen>
  );
};

// Reusable Carousel Row rendering @shopify/flash-list
const CarouselRow: React.FC<{
  title: string;
  items: AnimeItem[];
  onSelect: (item: AnimeItem) => void;
  onFocus: (item: AnimeItem) => void;
}> = ({ title, items, onSelect, onFocus }) => {
  const listRef = useRef<FlashListRef<AnimeItem>>(null);

  return (
    <View style={styles.carouselSection}>
      <Text style={styles.carouselTitle}>{title}</Text>
      <SpatialNavigationView direction="horizontal">
        <FlashList
          ref={listRef}
          horizontal
          data={items}
          drawDistance={1000}
          renderItem={({ item, index }) => (
            <AnimeCard
              item={item}
              onSelect={onSelect}
              onFocus={(focused) => {
                onFocus(focused);
                listRef.current?.scrollToIndex({
                  index,
                  animated: true,
                  viewPosition: 0.15,
                });
              }}
              width={190}
              height={280}
            />
          )}
          showsHorizontalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={{ width: 16 }} />}
          contentContainerStyle={styles.carouselContent}
        />
      </SpatialNavigationView>
    </View>
  );
};

// Reusable Continue Watching Carousel Row
const ContinueWatchingRow: React.FC<{
  items: ContinueWatchingItem[];
  onResume: (item: ContinueWatchingItem) => void;
}> = ({ items, onResume }) => {
  return (
    <View style={styles.carouselSection}>
      <Text style={styles.carouselTitle}>Continua a Guardare</Text>
      <SpatialNavigationScrollView
        horizontal
        offsetFromStart={20}
        contentContainerStyle={styles.continueStrip}
      >
        {items.map((item) => (
          <TVFocusable
            key={`${item.animeId}-${item.episodeNumber}`}
            onSelect={() => onResume(item)}
            style={styles.continueCard}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.continueCardInner,
                  isFocused && styles.continueCardFocused,
                ]}
              >
                <Image
                  source={{ uri: item.thumbnail }}
                  style={styles.continueCardImage}
                  contentFit="cover"
                  cachePolicy="disk"
                />
                <View style={styles.continueProgressBackground}>
                  <View
                    style={[
                      styles.continueProgressBar,
                      { width: `${Math.min(100, Math.max(0, item.percentage))}%` },
                    ]}
                  />
                </View>
                <LinearGradient
                  colors={['transparent', 'rgba(0,0,0,0.92)']}
                  style={styles.continueOverlay}
                >
                  <Text numberOfLines={1} style={styles.continueTitle}>
                    {item.title}
                  </Text>
                  <Text style={styles.continueEpisode}>
                    Episodio {item.episodeNumber} • {item.percentage}%
                  </Text>
                </LinearGradient>
              </View>
            )}
          </TVFocusable>
        ))}
      </SpatialNavigationScrollView>
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
  loadingText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.body.fontSize,
  },
  errorTitle: {
    color: theme.colors.error,
    fontSize: theme.typography.title.fontSize,
    fontWeight: 'bold',
  },
  errorSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.body.fontSize,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
    marginTop: theme.spacing.md,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  scrollContent: {
    paddingBottom: 80,
  },
  heroSection: {
    paddingLeft: theme.spacing.screenHorizontal,
    paddingRight: theme.spacing.screenHorizontal,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.lg,
    maxWidth: 950,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  featuredBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1.5,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  metaBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  heroTitle: {
    fontSize: 40,
    lineHeight: 48,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: theme.spacing.sm,
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  genresRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: theme.spacing.md,
  },
  genreChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 14,
  },
  genreChipText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12,
    fontWeight: '500',
  },
  heroSynopsis: {
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(255, 255, 255, 0.85)',
    marginBottom: theme.spacing.lg,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  heroButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  heroPlayButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
  },
  heroPlayText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  heroPlayTextFocused: {
    color: '#000000',
  },
  heroDetailButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
  },
  heroFavoriteButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
  },
  heroDetailText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  sliderStripContainer: {
    marginTop: theme.spacing.sm,
  },
  sliderStripLabel: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  sliderStrip: {
    flexDirection: 'row',
    gap: 12,
  },
  sliderMiniCard: {
    width: 140,
    height: 80,
    borderRadius: theme.radius.sm,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  sliderMiniCardSelected: {
    borderColor: theme.colors.primary,
  },
  sliderMiniInner: {
    flex: 1,
    backgroundColor: '#111111',
  },
  sliderMiniImage: {
    width: '100%',
    height: '100%',
  },
  sliderMiniOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '60%',
    justifyContent: 'flex-end',
    padding: 6,
  },
  sliderMiniTitle: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  carouselSection: {
    marginTop: theme.spacing.xl,
    paddingLeft: theme.spacing.screenHorizontal,
  },
  carouselTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: theme.spacing.md,
    letterSpacing: 0.5,
  },
  carouselContent: {
    paddingRight: theme.spacing.screenHorizontal,
  },
  continueStrip: {
    paddingRight: theme.spacing.screenHorizontal,
    gap: theme.spacing.md,
  },
  continueCard: {
    width: 250,
    height: 145,
    borderRadius: theme.radius.md,
  },
  continueCardInner: {
    flex: 1,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    backgroundColor: theme.colors.card,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  continueCardFocused: {
    borderColor: theme.colors.focusRing,
  },
  continueCardImage: {
    width: '100%',
    height: '100%',
  },
  continueProgressBackground: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    zIndex: 10,
  },
  continueProgressBar: {
    height: '100%',
    backgroundColor: theme.colors.primary,
  },
  continueOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '65%',
    justifyContent: 'flex-end',
    padding: theme.spacing.sm,
    paddingBottom: 8,
  },
  continueTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  continueEpisode: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 11,
    marginTop: 2,
  },
}));
