import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { View, Text } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useLocalSearchParams, useRouter, useIsFocused } from "expo-router";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { SpatialNavigationView } from "react-tv-space-navigation";
import { TVScreen, TVFocusable, TVConfirmModal } from "@/components";
import {
  useAnimeDetail,
  useAniListMedia,
  useTmdbBackdrop,
  useAnimeEpisodeMetadata,
  AppStorage,
} from "@/services";
import { Episode, AnimeItem } from "@/types";
import {
  chunkEpisodes,
  getPreferredServerId,
  getBatchIndexForEpisode,
  resolveDetailPlayTarget,
  deriveDetailHeroMetadata,
  BACKDROP_GRADIENT_LOCATIONS,
  getDetailBackdropColors,
} from "./helpers";
import {
  DetailHeroPanel,
  DetailEpisodesGrid,
  DetailCoverModal,
  DetailScreenSkeleton,
  type DetailPaginationFocusTarget,
} from "./components";
import { useDetailTrailer } from "./use-detail-trailer";
import { styles } from "./detail.styles";

export const DetailScreen: React.FC = () => {
  const router = useRouter();
  const isScreenFocused = useIsFocused();
  const leftScrollRef = useRef<any>(null);
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const params = useLocalSearchParams<{ id?: string; slug?: string; title?: string }>();

  const animeId = params.slug || params.id || "";
  const initialTitle = params.title || "Dettagli Anime";

  // 1. Fetch AnimeWorld Scraper Detail
  const { data: detail, isLoading: isDetailLoading, isError, isFetching, refetch } = useAnimeDetail(animeId);

  // 2. Enrich with AniList GraphQL metadata + TMDB 16:9 backdrop
  const { data: aniListData, isLoading: isAniListLoading } = useAniListMedia(detail?.anilistId, detail?.title || initialTitle);
  const { data: tmdbBackdropUrl } = useTmdbBackdrop(
    { title: detail?.title || initialTitle, englishTitle: aniListData?.title?.english, romajiTitle: aniListData?.title?.romaji, anilistId: detail?.anilistId || aniListData?.id, year: detail?.releaseYear || aniListData?.seasonYear, format: aniListData?.format },
    { enabled: Boolean((detail?.title || initialTitle) && !isAniListLoading) },
  );

  const { trailerUrl, trailerNotice, handleOpenTrailer, openExternalWithNotice } = useDetailTrailer(
    detail?.trailerUrl || detail?.trailer,
    detail?.title || initialTitle,
  );
  const backdropColors = useMemo(() => getDetailBackdropColors(theme.colors), [theme.colors]);

  // 3. State: Active Server ID selected by user
  const [userSelectedServerId, setUserSelectedServerId] = useState<string | null>(null);
  const selectedServerId = userSelectedServerId || getPreferredServerId(detail?.servers);

  // 4. State: Active Episode Batch Index & Focused Episode Preview
  const [selectedBatchIndex, setSelectedBatchIndex] = useState<number>(0);
  const [focusedEpisode, setFocusedEpisode] = useState<Episode | null>(null);
  const [isCoverModalOpen, setIsCoverModalOpen] = useState<boolean>(false);
  const [isRemoveProgressConfirmOpen, setIsRemoveProgressConfirmOpen] = useState<boolean>(false);
  const [historyRevision, setHistoryRevision] = useState<number>(0);

  useEffect(() => {
    const refreshProgress = () => setHistoryRevision((v) => v + 1);
    const unsubStorage = AppStorage.addStorageListener(refreshProgress);
    const unsubMutation = AppStorage.addMutationListener(refreshProgress);
    const timer = isScreenFocused ? setTimeout(refreshProgress, 0) : null;
    return () => {
      unsubStorage();
      unsubMutation();
      if (timer) clearTimeout(timer);
    };
  }, [isScreenFocused]);

  // 5. State: Favorite override
  const [favoriteOverride, setFavoriteOverride] = useState<boolean | null>(null);
  const isFav =
    favoriteOverride !== null
      ? favoriteOverride
      : animeId
        ? AppStorage.isFavorite(animeId)
        : false;

  const handleToggleFavorite = useCallback(() => {
    if (!detail && !animeId) return;
    const itemToSave: AnimeItem = {
      id: detail?.id || animeId,
      title: detail?.title || initialTitle,
      thumbnail: detail?.thumbnail || aniListData?.coverImage?.large || "",
      banner: detail?.banner || aniListData?.bannerImage || "",
      genres:
        detail?.genres && detail.genres.length > 0
          ? detail.genres
          : aniListData?.genres || [],
      link: detail?.link || `/play/${animeId}`,
      score: detail?.score,
      status: detail?.status || (aniListData?.status as string) || undefined,
      releaseYear: detail?.releaseYear || aniListData?.seasonYear || undefined,
    };
    const added = AppStorage.toggleFavorite(itemToSave);
    setFavoriteOverride(added);
  }, [detail, animeId, initialTitle, aniListData]);

  // Pre-index watch history progress for O(1) rendering without repetitive JSON parsing
  const progressMap = useMemo(() => {
    void historyRevision;
    if (!animeId) return new Map<number, number>();
    const history = AppStorage.getWatchHistory();
    const map = new Map<number, number>();
    for (const h of history) {
      if (h.animeId === animeId) {
        map.set(h.episodeNumber, h.progressPercent ?? 0);
      }
    }
    return map;
  }, [animeId, historyRevision]);

  const hasProgress = progressMap.size > 0 || Boolean(animeId && AppStorage.getLatestAnimeProgress(animeId));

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

  const hasEpisodes = activeEpisodes.length > 0;

  // Episode batches (scaglioni) of 20
  const episodeBatches = useMemo(() => {
    return chunkEpisodes(activeEpisodes, 20);
  }, [activeEpisodes]);

  const [pendingFocusEpisodeNumber, setPendingFocusEpisodeNumber] = useState<number | null>(null);
  const [pendingPaginationFocus, setPendingPaginationFocus] = useState<DetailPaginationFocusTarget>(null);

  // Determine initial batch index from last watched episode
  const initialBatchIndex = useMemo(() => {
    if (!animeId || activeEpisodes.length === 0) return 0;
    const latest = AppStorage.getLatestAnimeProgress(animeId);
    return getBatchIndexForEpisode(episodeBatches, latest?.episodeNumber);
  }, [animeId, activeEpisodes.length, episodeBatches]);

  const lastInitializedAnimeIdRef = useRef<string>("");
  useEffect(() => {
    if (animeId && lastInitializedAnimeIdRef.current !== animeId && activeEpisodes.length > 0) {
      lastInitializedAnimeIdRef.current = animeId;
      if (initialBatchIndex > 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedBatchIndex(initialBatchIndex);
      }
    }
  }, [animeId, activeEpisodes.length, initialBatchIndex]);

  // Safely clamped active batch index
  const activeBatchIndex =
    selectedBatchIndex >= 0 && selectedBatchIndex < episodeBatches.length
      ? selectedBatchIndex
      : 0;

  // Episodes to display in the grid: corresponding to the active batch
  const displayedEpisodes = useMemo(() => {
    if (episodeBatches.length === 0) return [];
    const batch = episodeBatches[activeBatchIndex];
    return batch ? batch.episodes : [];
  }, [episodeBatches, activeBatchIndex]);

  // Fetch Kitsu rich episode metadata (thumbnails, synopsis, airdate, duration)
  const currentBatchNumbers = useMemo(() => {
    return displayedEpisodes.map((e) => e.number);
  }, [displayedEpisodes]);

  const { metadataMap: episodeMetadataMap } = useAnimeEpisodeMetadata({
    malId: detail?.malId,
    anilistId: detail?.anilistId,
    title: detail?.title || initialTitle,
    episodeNumbers: currentBatchNumbers,
  });

  const handlePlayEpisode = useCallback((episode: Episode, restart?: boolean) => {
    router.push({
      pathname: "/player",
      params: {
        slug: animeId,
        episodeId: episode.id,
        episodeNumber: String(episode.number),
        serverId: selectedServerId,
        dataId: episode.dataId || "",
        title: detail?.title || initialTitle || "",
        ...(restart ? { restart: "true" } : {}),
      },
    });
  }, [router, animeId, selectedServerId, detail?.title, initialTitle]);

  const playTarget = useMemo(() => {
    void historyRevision;
    const latest = animeId ? AppStorage.getLatestAnimeProgress(animeId) : undefined;
    return resolveDetailPlayTarget(activeEpisodes, progressMap, latest);
  }, [activeEpisodes, progressMap, animeId, historyRevision]);

  const handlePlayResumeOrFirst = useCallback(() => {
    if (playTarget.episode) {
      handlePlayEpisode(playTarget.episode);
      return;
    }
    if (activeEpisodes.length > 0) {
      handlePlayEpisode(activeEpisodes[0]);
    }
  }, [playTarget.episode, activeEpisodes, handlePlayEpisode]);

  const handleRestart = useCallback(() => {
    if (activeEpisodes.length === 0) return;
    const firstEp = activeEpisodes[0];
    AppStorage.removeContinueWatching(animeId);
    handlePlayEpisode(firstEp, true);
  }, [activeEpisodes, animeId, handlePlayEpisode]);

  const handleConfirmRemoveProgress = useCallback(() => {
    if (!animeId) return;
    AppStorage.removeWatchHistoryItem(animeId);
    AppStorage.removeContinueWatching(animeId);
    setHistoryRevision((v) => v + 1);
    setIsRemoveProgressConfirmOpen(false);
  }, [animeId]);

  const handleEpisodeFocus = useCallback((episode: Episode) => {
    setPendingPaginationFocus(null);
    if (pendingFocusEpisodeNumber === episode.number) {
      setPendingFocusEpisodeNumber(null);
    }
    setFocusedEpisode(episode);
    if (leftScrollRef.current) {
      if (typeof leftScrollRef.current.scrollTo === 'function') {
        leftScrollRef.current.scrollTo({ y: 0, animated: false });
      } else if (typeof leftScrollRef.current.scrollToOffset === 'function') {
        leftScrollRef.current.scrollToOffset({ offset: 0, animated: false });
      }
    }
  }, [pendingFocusEpisodeNumber]);

  const handleClearFocusedEpisode = useCallback(() => {
    setFocusedEpisode(null);
  }, []);

  const handleClearPaginationFocus = useCallback(() => {
    setPendingPaginationFocus(null);
  }, []);

  const handleSelectServer = useCallback((serverId: string) => {
    setUserSelectedServerId(serverId);
    setSelectedBatchIndex(0);
    setFocusedEpisode(null);
    setPendingFocusEpisodeNumber(null);
    setPendingPaginationFocus(null);
  }, []);

  const handleSelectBatch = useCallback((
    idx: number,
    focusEpisodeNumber?: number | null,
    source?: 'prev' | 'next',
  ) => {
    setSelectedBatchIndex(idx);
    setFocusedEpisode(null);
    if (source) {
      setPendingFocusEpisodeNumber(null);
      setPendingPaginationFocus(source);
      return;
    }
    setPendingPaginationFocus(null);
    if (focusEpisodeNumber !== undefined) {
      setPendingFocusEpisodeNumber(focusEpisodeNumber);
    }
  }, []);

  const handleBack = useCallback(() => {
    if (isRemoveProgressConfirmOpen) {
      setIsRemoveProgressConfirmOpen(false);
      return;
    }
    if (isCoverModalOpen) {
      setIsCoverModalOpen(false);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, [isRemoveProgressConfirmOpen, isCoverModalOpen, router]);

  if (!detail && (isDetailLoading || isFetching)) {
    return (
      <TVScreen key="detail-screen-root" onBack={handleBack}>
        {/* key="detail-loading" onBack={handleBack} style={styles.centerContainer} */}
        <DetailScreenSkeleton initialTitle={initialTitle} />
      </TVScreen>
    );
  }

  if (isError || !detail) {
    return (
      <TVScreen key="detail-screen-root" onBack={handleBack} style={styles.centerContainer}>
        <Text style={styles.errorTitle}>Errore di caricamento</Text>
        <Text style={styles.errorSubtitle}>
          {animeId
            ? "Impossibile recuperare i dettagli per questo anime."
            : "Nessun identificativo anime specificato."}
        </Text>
        <SpatialNavigationView direction="horizontal" style={styles.errorActionsRow}>
          {Boolean(animeId) && (
            <TVFocusable autoFocus onSelect={() => { void refetch(); }} style={styles.retryButton}>
              {({ isFocused }) => (
                <Text style={[styles.retryText, isFocused && styles.retryTextFocused]}>Riprova</Text>
              )}
            </TVFocusable>
          )}
          <TVFocusable autoFocus={!animeId} onSelect={() => router.back()} style={styles.errorBackButton}>
            {({ isFocused }) => (
              <Text style={[styles.errorBackText, isFocused && styles.errorBackTextFocused]}>Torna Indietro</Text>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      </TVScreen>
    );
  }

  // Derived metadata
  const meta = deriveDetailHeroMetadata(detail, aniListData, initialTitle);
  const { title, posterUrl, servers, externalLinks } = meta;
  const backdropUrl = tmdbBackdropUrl || meta.backdropUrl;

  const focusedEpisodeMeta = focusedEpisode
    ? episodeMetadataMap[focusedEpisode.number]
    : null;
  const focusedEpProgress = focusedEpisode
    ? progressMap.get(focusedEpisode.number)
    : undefined;

  return (
    <TVScreen key="detail-screen-root" onBack={handleBack}>
      {/* Immersive Dimmed Fullscreen Backdrop */}
      {backdropUrl ? (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
          <Image
            source={{ uri: backdropUrl }}
            style={StyleSheet.absoluteFillObject}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
          <LinearGradient
            colors={backdropColors.vertical}
            locations={BACKDROP_GRADIENT_LOCATIONS}
            style={StyleSheet.absoluteFillObject}
          />
          <LinearGradient
            colors={backdropColors.horizontal}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.7, y: 0 }}
            style={StyleSheet.absoluteFillObject}
          />
        </View>
      ) : null}

      {/* 10-foot Split-Screen Layout */}
      <SpatialNavigationView direction="horizontal" style={styles.splitLayout}>
        {/* LEFT PANEL: Hero, Locandina & Metadata */}
        <DetailHeroPanel
          scrollRef={leftScrollRef}
          malId={detail.malId}
          title={title}
          romajiTitle={meta.romajiTitle}
          backdropUrl={backdropUrl}
          posterUrl={posterUrl}
          audio={detail.audio}
          rating={detail.rating}
          score={meta.score}
          status={meta.status}
          releaseDate={detail.releaseDate}
          year={meta.year}
          studio={meta.studio}
          studios={meta.studios}
          duration={meta.duration}
          episodesCount={activeEpisodes.length}
          totalEpisodes={detail.totalEpisodes ?? aniListData?.episodes}
          nextEpisode={detail.nextEpisode}
          genres={meta.genres}
          synopsis={meta.synopsis}
          focusedEpisode={focusedEpisode}
          focusedEpisodeMeta={focusedEpisodeMeta}
          focusedEpProgress={focusedEpProgress}
          isFav={isFav}
          hasEpisodes={hasEpisodes}
          hasProgress={hasProgress}
          playTargetEpisodeNumber={playTarget.episode?.number ?? null}
          hasStartedWatching={playTarget.hasStartedWatching}
          onBack={handleBack}
          onClearFocusedEpisode={handleClearFocusedEpisode}
          onToggleFavorite={handleToggleFavorite}
          onPlay={handlePlayResumeOrFirst}
          onRestart={handleRestart}
          onRemoveProgress={() => setIsRemoveProgressConfirmOpen(true)}
          onOpenCover={() => setIsCoverModalOpen(true)}
          trailerUrl={trailerUrl}
          onOpenTrailer={handleOpenTrailer}
          onOpenMal={() =>
            void openExternalWithNotice(
              externalLinks.malUrl,
              "Nessun browser disponibile per aprire MyAnimeList.",
            )
          }
          onOpenAnilist={() =>
            void openExternalWithNotice(
              externalLinks.anilistUrl,
              "Nessun browser disponibile per aprire AniList.",
            )
          }
          trailerNotice={trailerNotice}
        />

        {/* RIGHT PANEL: Server Selector, Batches & Episodes */}
        <DetailEpisodesGrid
          isLoading={isDetailLoading || (isFetching && !hasEpisodes)}
          activeEpisodes={activeEpisodes}
          displayedEpisodes={displayedEpisodes}
          servers={servers}
          selectedServerId={selectedServerId}
          onSelectServer={handleSelectServer}
          episodeBatches={episodeBatches}
          activeBatchIndex={activeBatchIndex}
          onSelectBatch={handleSelectBatch}
          progressMap={progressMap}
          episodeMetadataMap={episodeMetadataMap}
          backdropUrl={backdropUrl}
          posterUrl={posterUrl}
          pendingFocusEpisodeNumber={pendingFocusEpisodeNumber}
          pendingPaginationFocus={pendingPaginationFocus}
          onEpisodeFocus={handleEpisodeFocus}
          onEpisodeSelect={handlePlayEpisode}
          onClearFocusedEpisode={handleClearFocusedEpisode}
          onClearPaginationFocus={handleClearPaginationFocus}
        />
      </SpatialNavigationView>

      {/* Fullscreen Cover Modal */}
      <DetailCoverModal
        visible={isCoverModalOpen}
        coverUrl={posterUrl || backdropUrl}
        title={title}
        onClose={() => setIsCoverModalOpen(false)}
      />

      {isRemoveProgressConfirmOpen && (
        <TVConfirmModal
          visible={isRemoveProgressConfirmOpen}
          title="Rimuovi Cronologia Serie"
          message={`Vuoi rimuovere "${title}" da Continua a Guardare e azzerare la cronologia di visione per questa serie?`}
          confirmLabel="Rimuovi"
          confirmVariant="danger"
          onConfirm={handleConfirmRemoveProgress}
          onCancel={() => setIsRemoveProgressConfirmOpen(false)}
        />
      )}
    </TVScreen>
  );
};
