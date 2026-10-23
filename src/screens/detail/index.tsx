import React, { useState, useMemo } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import {
  Play,
  Heart,
  ArrowLeft,
  Star,
  CheckCircle,
  HardDrives,
} from 'phosphor-react-native';
import { TVScreen, TVFocusable } from '@/components';
import {
  useAnimeDetail,
  useAniListMedia,
  AppStorage,
} from '@/services';
import { Episode, VideoServer, AnimeItem } from '@/types';
import { chunkEpisodes, getPreferredServerId } from './helpers';

export const DetailScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{
    id?: string;
    slug?: string;
    title?: string;
  }>();

  const animeId = params.slug || params.id || '';
  const initialTitle = params.title || 'Dettagli Anime';

  // 1. Fetch AnimeWorld Scraper Detail
  const {
    data: detail,
    isLoading: isDetailLoading,
    isError,
    refetch,
  } = useAnimeDetail(animeId);

  // 2. Enrich with AniList GraphQL metadata
  const { data: aniListData } = useAniListMedia(
    detail?.anilistId,
    detail?.title || initialTitle,
  );

  // 3. State: Active Server ID selected by user
  const [userSelectedServerId, setUserSelectedServerId] = useState<string | null>(null);
  const selectedServerId = userSelectedServerId || getPreferredServerId(detail?.servers);

  // 4. State: Active Episode Batch Index
  const [selectedBatchIndex, setSelectedBatchIndex] = useState<number>(0);

  // 5. State: Favorite override
  const [favoriteOverride, setFavoriteOverride] = useState<boolean | null>(null);
  const isFav = favoriteOverride !== null ? favoriteOverride : (animeId ? AppStorage.isFavorite(animeId) : false);

  const handleToggleFavorite = () => {
    if (!detail && !animeId) return;
    const itemToSave: AnimeItem = {
      id: detail?.id || animeId,
      title: detail?.title || initialTitle,
      thumbnail: detail?.thumbnail || aniListData?.coverImage?.large || '',
      banner: detail?.banner || aniListData?.bannerImage || '',
      genres: (detail?.genres && detail.genres.length > 0) ? detail.genres : (aniListData?.genres || []),
      link: detail?.link || `/play/${animeId}`,
      score: detail?.score,
      status: detail?.status || (aniListData?.status as string) || undefined,
      releaseYear: detail?.releaseYear || aniListData?.seasonYear || undefined,
    };
    const added = AppStorage.toggleFavorite(itemToSave);
    setFavoriteOverride(added);
  };

  // Pre-index watch history progress for O(1) rendering without repetitive JSON parsing
  const progressMap = useMemo(() => {
    if (!animeId) return new Map<number, number>();
    const history = AppStorage.getWatchHistory();
    const map = new Map<number, number>();
    for (const h of history) {
      if (h.animeId === animeId) {
        map.set(h.episodeNumber, h.progressPercent ?? 0);
      }
    }
    return map;
  }, [animeId]);

  // Resolve episode list based on selected server
  const activeEpisodes: Episode[] = useMemo(() => {
    if (!detail) return [];
    if (detail.servers && detail.servers.length > 0) {
      const server = detail.servers.find((s) => s.id === selectedServerId);
      if (server?.episodes && server.episodes.length > 0) {
        return server.episodes;
      }
    }
    return detail.episodes || [];
  }, [detail, selectedServerId]);

  // Episode batches (scaglioni) of 25
  const episodeBatches = useMemo(() => {
    return chunkEpisodes(activeEpisodes, 25);
  }, [activeEpisodes]);

  // Current batch of episodes to display
  const currentBatchEpisodes = useMemo(() => {
    if (episodeBatches.length === 0) return [];
    const safeIndex =
      selectedBatchIndex >= 0 && selectedBatchIndex < episodeBatches.length
        ? selectedBatchIndex
        : 0;
    return episodeBatches[safeIndex].episodes;
  }, [episodeBatches, selectedBatchIndex]);

  const handlePlayEpisode = (episode: Episode) => {
    router.push({
      pathname: '/player',
      params: {
        slug: animeId,
        episodeId: episode.id,
        episodeNumber: String(episode.number),
        serverId: selectedServerId,
        dataId: episode.dataId || '',
      },
    });
  };

  const handlePlayFirst = () => {
    if (activeEpisodes.length > 0) {
      handlePlayEpisode(activeEpisodes[0]);
    }
  };

  if (isDetailLoading) {
    return (
      <TVScreen style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Caricamento dettagli...</Text>
      </TVScreen>
    );
  }

  if (isError || !detail) {
    return (
      <TVScreen style={styles.centerContainer}>
        <Text style={styles.errorTitle}>Errore di caricamento</Text>
        <Text style={styles.errorSubtitle}>
          Impossibile recuperare i dettagli per questo anime.
        </Text>
        <TVFocusable onSelect={() => refetch()} style={styles.retryButton}>
          {() => <Text style={styles.retryText}>Riprova</Text>}
        </TVFocusable>
      </TVScreen>
    );
  }

  // Derived metadata
  const title = detail.title || initialTitle;
  const romajiTitle = aniListData?.title?.romaji;
  const backdropUrl =
    aniListData?.bannerImage || detail.banner || detail.thumbnail;
  const posterUrl =
    aniListData?.coverImage?.large ||
    aniListData?.coverImage?.extraLarge ||
    detail.thumbnail;
  const score = aniListData?.averageScore
    ? `${(aniListData.averageScore / 10).toFixed(1)}`
    : detail.rating || detail.score
    ? `${detail.rating || detail.score}`
    : null;
  const studio =
    detail.studio || aniListData?.studios?.[0] || 'Studio Indipendente';
  const year = detail.releaseYear || aniListData?.seasonYear;
  const status = detail.status || aniListData?.status || 'In corso';
  const duration =
    detail.duration ||
    (aniListData?.duration ? `${aniListData.duration} min` : undefined);
  const synopsis =
    detail.synopsis ||
    aniListData?.description?.replace(/<[^>]+>/g, '') ||
    'Nessuna sinossi disponibile.';
  const genres =
    detail.genres && detail.genres.length > 0
      ? detail.genres
      : aniListData?.genres || [];
  const servers: VideoServer[] = detail.servers || [];

  return (
    <TVScreen>
      {/* Immersive Dimmed Fullscreen Backdrop */}
      {backdropUrl ? (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
          <Image
            source={{ uri: backdropUrl }}
            style={StyleSheet.absoluteFillObject}
            contentFit="cover"
            cachePolicy="disk"
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.4)', 'rgba(0,0,0,0.85)', '#000000']}
            locations={[0, 0.4, 0.95]}
            style={StyleSheet.absoluteFillObject}
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.95)', 'rgba(0,0,0,0.8)', 'rgba(0,0,0,0.3)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.7, y: 0 }}
            style={StyleSheet.absoluteFillObject}
          />
        </View>
      ) : null}

      {/* 10-foot Split-Screen Layout */}
      <View style={styles.splitLayout}>
        {/* LEFT PANEL: Hero, Locandina & Metadata */}
        <View style={styles.leftPanel}>
          {/* Back button */}
          <TVFocusable onSelect={() => router.back()} style={styles.backButton}>
            {({ isFocused }) => (
              <View style={styles.buttonInner}>
                <ArrowLeft
                  size={20}
                  color={isFocused ? '#FFFFFF' : '#A3A3A3'}
                  weight="bold"
                />
                <Text style={styles.backButtonText}>Torna Indietro</Text>
              </View>
            )}
          </TVFocusable>

          <SpatialNavigationScrollView
            offsetFromStart={20}
            contentContainerStyle={styles.leftScrollContent}
          >
            {/* Poster & Main Info Row */}
            <View style={styles.posterRow}>
              {posterUrl ? (
                <View style={styles.posterContainer}>
                  <Image
                    source={{ uri: posterUrl }}
                    style={styles.posterImage}
                    contentFit="cover"
                    cachePolicy="disk"
                  />
                </View>
              ) : null}

              <View style={styles.posterMeta}>
                {/* Score & Status Badges */}
                <View style={styles.badgeRow}>
                  {score ? (
                    <View style={styles.scoreBadge}>
                      <Star size={13} color="#F59E0B" weight="fill" />
                      <Text style={styles.scoreBadgeText}>{score}</Text>
                    </View>
                  ) : null}

                  <View style={styles.statusBadge}>
                    <Text style={styles.statusBadgeText}>{status}</Text>
                  </View>

                  {year ? (
                    <View style={styles.infoBadge}>
                      <Text style={styles.infoBadgeText}>{year}</Text>
                    </View>
                  ) : null}
                </View>

                {studio ? (
                  <Text style={styles.studioText}>Studio: {studio}</Text>
                ) : null}

                {duration ? (
                  <Text style={styles.durationText}>Durata: {duration}</Text>
                ) : null}

                {detail.nextEpisode ? (
                  <Text style={styles.nextEpisodeText}>
                    Prossima uscita: {detail.nextEpisode}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Title & Romaji Subtitle */}
            <Text numberOfLines={2} style={styles.mainTitle}>
              {title}
            </Text>
            {romajiTitle && romajiTitle !== title ? (
              <Text numberOfLines={1} style={styles.romajiTitle}>
                {romajiTitle}
              </Text>
            ) : null}

            {/* Genre Chips */}
            {genres.length > 0 && (
              <View style={styles.genresRow}>
                {genres.slice(0, 5).map((g) => (
                  <View key={g} style={styles.genreChip}>
                    <Text style={styles.genreChipText}>{g}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Synopsis */}
            <Text numberOfLines={5} style={styles.synopsisText}>
              {synopsis}
            </Text>

            {/* Quick Actions: Riproduci & Preferiti */}
            <SpatialNavigationView
              direction="horizontal"
              style={styles.actionButtonsRow}
            >
              <TVFocusable
                autoFocus
                onSelect={handlePlayFirst}
                style={styles.playButton}
              >
                {({ isFocused }) => (
                  <View style={styles.buttonInner}>
                    <Play
                      size={22}
                      weight="fill"
                      color={isFocused ? '#000000' : '#FFFFFF'}
                    />
                    <Text
                      style={[
                        styles.playButtonText,
                        isFocused && styles.playButtonTextFocused,
                      ]}
                    >
                      Riproduci
                    </Text>
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                onSelect={handleToggleFavorite}
                style={[
                  styles.favoriteButton,
                  isFav && styles.favoriteButtonActive,
                ]}
              >
                {({ isFocused }) => (
                  <View style={styles.buttonInner}>
                    <Heart
                      size={22}
                      weight={isFav ? 'fill' : 'regular'}
                      color={isFav ? theme.colors.primary : '#FFFFFF'}
                    />
                    <Text
                      style={[
                        styles.favoriteButtonText,
                        isFocused && styles.buttonTextFocused,
                      ]}
                    >
                      {isFav ? 'Nei Preferiti' : 'Preferiti'}
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>
          </SpatialNavigationScrollView>
        </View>

        {/* RIGHT PANEL: Server Selector, Batches & Episodes */}
        <View style={styles.rightPanel}>
          {/* Header & Server Selector */}
          <View style={styles.rightHeader}>
            <View style={styles.episodesCountRow}>
              <Text style={styles.rightPanelTitle}>Episodi</Text>
              <Text style={styles.episodesTotalBadge}>
                {activeEpisodes.length} totali
              </Text>
            </View>

            {/* Server Selector Tabs */}
            {servers.length > 0 && (
              <View style={styles.serverSelectorContainer}>
                <View style={styles.serverLabelRow}>
                  <HardDrives size={16} color="#A3A3A3" />
                  <Text style={styles.serverSelectorLabel}>Server Video:</Text>
                </View>
                <SpatialNavigationScrollView
                  horizontal
                  offsetFromStart={16}
                  contentContainerStyle={styles.serversRow}
                >
                  {servers.map((server) => {
                    const isSelected = selectedServerId === server.id;
                    return (
                      <TVFocusable
                        key={server.id}
                        onSelect={() => {
                          setUserSelectedServerId(server.id);
                          setSelectedBatchIndex(0);
                        }}
                        style={[
                          styles.serverPill,
                          isSelected && styles.serverPillSelected,
                        ]}
                      >
                        {({ isFocused }) => (
                          <Text
                            style={[
                              styles.serverPillText,
                              isSelected && styles.serverPillTextSelected,
                              isFocused && styles.serverPillTextFocused,
                            ]}
                          >
                            {server.name}
                          </Text>
                        )}
                      </TVFocusable>
                    );
                  })}
                </SpatialNavigationScrollView>
              </View>
            )}

            {/* Episode Batch Tabs (Scaglioni: 1-25, 26-50, etc.) */}
            {episodeBatches.length > 1 && (
              <SpatialNavigationScrollView
                horizontal
                offsetFromStart={16}
                contentContainerStyle={styles.batchTabsRow}
              >
                {episodeBatches.map((batch, idx) => {
                  const isSelected = selectedBatchIndex === idx;
                  return (
                    <TVFocusable
                      key={batch.label}
                      onSelect={() => setSelectedBatchIndex(idx)}
                      style={[
                        styles.batchTab,
                        isSelected && styles.batchTabSelected,
                      ]}
                    >
                      {({ isFocused }) => (
                        <Text
                          style={[
                            styles.batchTabText,
                            isSelected && styles.batchTabTextSelected,
                            isFocused && styles.batchTabTextFocused,
                          ]}
                        >
                          {batch.label}
                        </Text>
                      )}
                    </TVFocusable>
                  );
                })}
              </SpatialNavigationScrollView>
            )}
          </View>

          {/* Episode Grid / List */}
          <SpatialNavigationScrollView
            offsetFromStart={20}
            contentContainerStyle={styles.episodesGridContent}
          >
            <View style={styles.episodesGrid}>
              {currentBatchEpisodes.map((episode) => {
                const progressPercent = progressMap.get(episode.number);
                const hasProgress = progressPercent !== undefined;
                const isCompleted = hasProgress && progressPercent >= 90;

                return (
                  <TVFocusable
                    key={episode.id || episode.number}
                    onSelect={() => handlePlayEpisode(episode)}
                    style={styles.episodeCard}
                  >
                    {({ isFocused }) => (
                      <View
                        style={[
                          styles.episodeCardInner,
                          isFocused && styles.episodeCardFocused,
                        ]}
                      >
                        <View style={styles.episodeTopRow}>
                          <View
                            style={[
                              styles.episodeNumBadge,
                              isFocused && styles.episodeNumBadgeFocused,
                            ]}
                          >
                            <Text style={styles.episodeNumText}>
                              EP {episode.number}
                            </Text>
                          </View>

                          {isCompleted ? (
                            <CheckCircle
                              size={18}
                              weight="fill"
                              color="#10B981"
                            />
                          ) : (
                            <Play
                              size={18}
                              weight={isFocused ? 'fill' : 'regular'}
                              color={isFocused ? '#FFFFFF' : '#A3A3A3'}
                            />
                          )}
                        </View>

                        <Text
                          numberOfLines={2}
                          style={[
                            styles.episodeTitle,
                            isFocused && styles.episodeTitleFocused,
                          ]}
                        >
                          {episode.title || `Episodio ${episode.number}`}
                        </Text>

                        {/* Watch progress bar indicator */}
                        {hasProgress ? (
                          <View style={styles.progressBarContainer}>
                            <View
                              style={[
                                styles.progressBarFill,
                                {
                                  width: `${Math.min(
                                    100,
                                    progressPercent,
                                  )}%`,
                                },
                              ]}
                            />
                          </View>
                        ) : null}
                      </View>
                    )}
                  </TVFocusable>
                );
              })}
            </View>
          </SpatialNavigationScrollView>
        </View>
      </View>
    </TVScreen>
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
  splitLayout: {
    flex: 1,
    flexDirection: 'row',
  },
  // LEFT PANEL
  leftPanel: {
    width: '42%',
    paddingLeft: theme.spacing.screenHorizontal,
    paddingRight: theme.spacing.xl,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.08)',
  },
  backButton: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    borderRadius: theme.radius.sm,
    marginBottom: theme.spacing.md,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  leftScrollContent: {
    paddingBottom: 40,
  },
  posterRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  posterContainer: {
    width: 130,
    height: 185,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    backgroundColor: theme.colors.card,
    elevation: 8,
  },
  posterImage: {
    width: '100%',
    height: '100%',
  },
  posterMeta: {
    flex: 1,
    justifyContent: 'center',
    gap: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  scoreBadgeText: {
    color: '#F59E0B',
    fontSize: 12,
    fontWeight: 'bold',
  },
  statusBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  statusBadgeText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '600',
  },
  infoBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  infoBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  studioText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
  },
  durationText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
  },
  nextEpisodeText: {
    color: theme.colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  mainTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  romajiTitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.65)',
    fontStyle: 'italic',
    marginBottom: theme.spacing.sm,
  },
  genresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: theme.spacing.md,
  },
  genreChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  genreChipText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12,
    fontWeight: '500',
  },
  synopsisText: {
    fontSize: 15,
    lineHeight: 22,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: theme.spacing.lg,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  playButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
  },
  playButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  playButtonTextFocused: {
    color: '#000000',
  },
  favoriteButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
  },
  favoriteButtonActive: {
    backgroundColor: 'rgba(229, 9, 20, 0.2)',
    borderColor: theme.colors.primary,
    borderWidth: 1,
  },
  favoriteButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonTextFocused: {
    color: '#FFFFFF',
  },
  // RIGHT PANEL
  rightPanel: {
    flex: 1,
    paddingLeft: theme.spacing.xl,
    paddingRight: theme.spacing.screenHorizontal,
    paddingTop: theme.spacing.lg,
  },
  rightHeader: {
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  episodesCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.sm,
  },
  rightPanelTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  episodesTotalBadge: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  serverSelectorContainer: {
    gap: 6,
    marginTop: 4,
  },
  serverLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  serverSelectorLabel: {
    color: '#A3A3A3',
    fontSize: 13,
    fontWeight: '600',
  },
  serversRow: {
    flexDirection: 'row',
    gap: 8,
  },
  serverPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  serverPillSelected: {
    backgroundColor: 'rgba(229, 9, 20, 0.25)',
    borderColor: theme.colors.primary,
  },
  serverPillText: {
    color: '#A3A3A3',
    fontSize: 13,
    fontWeight: '600',
  },
  serverPillTextSelected: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  serverPillTextFocused: {
    color: '#FFFFFF',
  },
  batchTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  batchTab: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  batchTabSelected: {
    backgroundColor: '#FFFFFF',
  },
  batchTabText: {
    color: '#A3A3A3',
    fontSize: 13,
    fontWeight: '600',
  },
  batchTabTextSelected: {
    color: '#000000',
    fontWeight: 'bold',
  },
  batchTabTextFocused: {
    color: '#FFFFFF',
  },
  episodesGridContent: {
    paddingBottom: 60,
  },
  episodesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  episodeCard: {
    width: 200,
    height: 90,
  },
  episodeCardInner: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: theme.radius.sm,
    padding: 10,
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  episodeCardFocused: {
    borderColor: theme.colors.focusRing,
    backgroundColor: '#1C1C1C',
  },
  episodeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  episodeNumBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  episodeNumBadgeFocused: {
    backgroundColor: theme.colors.primary,
  },
  episodeNumText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  episodeTitle: {
    color: '#CCCCCC',
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  episodeTitleFocused: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  progressBarContainer: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
  },
}));
