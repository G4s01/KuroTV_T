import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ActivityIndicator,
} from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { SpatialNavigationView } from "react-tv-space-navigation";
import { ArrowLeft } from "phosphor-react-native";
import { TVScreen, TVFocusable } from "@/components";
import {
  useAnimeDetail,
  useAniListMedia,
  useAnimeEpisodeMetadata,
  AppStorage,
} from "@/services";
import { Episode, VideoServer, AnimeItem } from "@/types";
import {
  chunkEpisodes,
  getPreferredServerId,
  getBatchIndexForEpisode,
  sliceProgressiveEpisodes,
} from "./helpers";
import { DetailHeroPanel, DetailEpisodesGrid } from "./components";
import { styles } from "./detail.styles";

export const DetailScreen: React.FC = () => {
  const router = useRouter();
  const leftScrollRef = useRef<any>(null);
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{
    id?: string;
    slug?: string;
    title?: string;
  }>();

  const animeId = params.slug || params.id || "";
  const initialTitle = params.title || "Dettagli Anime";

  // 1. Fetch AnimeWorld Scraper Detail
  const {
    data: detail,
    isLoading: isDetailLoading,
    isError,
    isFetching,
    refetch,
  } = useAnimeDetail(animeId);

  // 2. Enrich with AniList GraphQL metadata
  const { data: aniListData } = useAniListMedia(
    detail?.anilistId,
    detail?.title || initialTitle,
  );

  // 3. State: Active Server ID selected by user
  const [userSelectedServerId, setUserSelectedServerId] = useState<
    string | null
  >(null);
  const selectedServerId =
    userSelectedServerId || getPreferredServerId(detail?.servers);

  // 4. State: Active Episode Batch Index & Focused Episode Preview
  const [selectedBatchIndex, setSelectedBatchIndex] = useState<number>(0);
  const [focusedEpisode, setFocusedEpisode] = useState<Episode | null>(null);

  // 5. State: Favorite override
  const [favoriteOverride, setFavoriteOverride] = useState<boolean | null>(
    null,
  );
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

  const hasEpisodes = activeEpisodes.length > 0;

  // Episode batches (scaglioni) of 20
  const episodeBatches = useMemo(() => {
    return chunkEpisodes(activeEpisodes, 20);
  }, [activeEpisodes]);

  const [loadedBatchesCount, setLoadedBatchesCount] = useState<number>(1);
  const [pendingFocusEpisodeNumber, setPendingFocusEpisodeNumber] = useState<number | null>(null);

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

  // Episodes to display in the grid: starts at activeBatchIndex * 20, expands by loadedBatchesCount * 20
  const displayedEpisodes = useMemo(() => {
    if (episodeBatches.length === 0) return [];
    return sliceProgressiveEpisodes(activeEpisodes, activeBatchIndex, loadedBatchesCount, 20);
  }, [activeEpisodes, episodeBatches.length, activeBatchIndex, loadedBatchesCount]);

  const hasEarlierBatches = activeBatchIndex > 0;
  const prevBatch = hasEarlierBatches ? episodeBatches[activeBatchIndex - 1] : null;

  const nextBatchIdx = activeBatchIndex + loadedBatchesCount;
  const hasMoreNextBatches = nextBatchIdx < episodeBatches.length;
  const nextBatch = hasMoreNextBatches ? episodeBatches[nextBatchIdx] : null;

  const handleLoadMoreEpisodes = useCallback(() => {
    if (hasMoreNextBatches) {
      const targetNum = nextBatch?.episodes[0]?.number;
      setPendingFocusEpisodeNumber(targetNum ?? null);
      setLoadedBatchesCount((prev) => prev + 1);
    }
  }, [hasMoreNextBatches, nextBatch]);

  const handleLoadEarlierEpisodes = useCallback(() => {
    if (hasEarlierBatches) {
      const targetNum = prevBatch?.episodes[prevBatch.episodes.length - 1]?.number;
      setPendingFocusEpisodeNumber(targetNum ?? null);
      setSelectedBatchIndex((prev) => Math.max(0, prev - 1));
      setLoadedBatchesCount((prev) => prev + 1);
    }
  }, [hasEarlierBatches, prevBatch]);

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

  const handlePlayResumeOrFirst = useCallback(() => {
    if (activeEpisodes.length === 0) return;
    const latest = AppStorage.getLatestAnimeProgress(animeId);
    if (latest) {
      const ep = activeEpisodes.find((e) => e.number === latest.episodeNumber);
      if (ep) {
        handlePlayEpisode(ep);
        return;
      }
    }
    handlePlayEpisode(activeEpisodes[0]);
  }, [activeEpisodes, animeId, handlePlayEpisode]);

  const handleRestart = useCallback(() => {
    if (activeEpisodes.length === 0) return;
    const firstEp = activeEpisodes[0];
    AppStorage.removeContinueWatching(animeId);
    handlePlayEpisode(firstEp, true);
  }, [activeEpisodes, animeId, handlePlayEpisode]);

  const handleEpisodeFocus = useCallback((episode: Episode) => {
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

  const handleSelectServer = useCallback((serverId: string) => {
    setUserSelectedServerId(serverId);
    setSelectedBatchIndex(0);
    setLoadedBatchesCount(1);
    setFocusedEpisode(null);
  }, []);

  const handleSelectBatch = useCallback((idx: number) => {
    setSelectedBatchIndex(idx);
    setLoadedBatchesCount(1);
    setFocusedEpisode(null);
  }, []);

  const handleBack = useCallback(() => {
    router.back();
  }, [router]);

  if (isDetailLoading || (isFetching && !detail)) {
    return (
      <TVScreen key="detail-loading" onBack={handleBack} style={styles.loadingScreenContainer}>
        <View style={styles.loadingHeader}>
          <TVFocusable
            autoFocus
            onSelect={() => router.back()}
            style={styles.backButton}
            focusedStyle={styles.backButtonFocused}
          >
            {({ isFocused }) => (
              <View style={styles.iconButtonInner}>
                <ArrowLeft
                  size={22}
                  color={
                    isFocused ? theme.colors.focusRing : theme.colors.text
                  }
                  weight="bold"
                />
              </View>
            )}
          </TVFocusable>
        </View>
        <View style={styles.centerLoadingContent}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Caricamento dettagli...</Text>
        </View>
      </TVScreen>
    );
  }

  if (isError || !detail) {
    return (
      <TVScreen key="detail-error" onBack={handleBack} style={styles.centerContainer}>
        <Text style={styles.errorTitle}>Errore di caricamento</Text>
        <Text style={styles.errorSubtitle}>
          {animeId
            ? "Impossibile recuperare i dettagli per questo anime."
            : "Nessun identificativo anime specificato."}
        </Text>
        <SpatialNavigationView
          direction="horizontal"
          style={styles.errorActionsRow}
        >
          {Boolean(animeId) && (
            <TVFocusable
              autoFocus
              onSelect={() => {
                void refetch();
              }}
              style={styles.retryButton}
            >
              {({ isFocused }) => (
                <Text
                  style={[
                    styles.retryText,
                    isFocused && styles.retryTextFocused,
                  ]}
                >
                  Riprova
                </Text>
              )}
            </TVFocusable>
          )}
          <TVFocusable
            autoFocus={!animeId}
            onSelect={() => router.back()}
            style={styles.errorBackButton}
          >
            {({ isFocused }) => (
              <Text
                style={[
                  styles.errorBackText,
                  isFocused && styles.errorBackTextFocused,
                ]}
              >
                Torna Indietro
              </Text>
            )}
          </TVFocusable>
        </SpatialNavigationView>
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
    detail.studio || aniListData?.studios?.[0] || "Studio Indipendente";
  const year = detail.releaseYear || aniListData?.seasonYear;
  const status = detail.status || aniListData?.status || "In corso";
  const duration =
    detail.duration ||
    (aniListData?.duration ? `${aniListData.duration} min` : undefined);
  const synopsis =
    detail.synopsis ||
    aniListData?.description?.replace(/<[^>]+>/g, "") ||
    "Nessuna sinossi disponibile.";
  const genres =
    detail.genres && detail.genres.length > 0
      ? detail.genres
      : aniListData?.genres || [];
  const servers: VideoServer[] = detail.servers || [];

  const focusedEpisodeMeta = focusedEpisode
    ? episodeMetadataMap[focusedEpisode.number]
    : null;
  const focusedEpProgress = focusedEpisode
    ? progressMap.get(focusedEpisode.number)
    : undefined;

  return (
    <TVScreen key={`detail-${detail.id || animeId}`} onBack={handleBack}>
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
            colors={
              theme.name === "light"
                ? [
                    "rgba(255,255,255,0.4)",
                    "rgba(255,255,255,0.85)",
                    theme.colors.background,
                  ]
                : [
                    "rgba(0,0,0,0.4)",
                    "rgba(0,0,0,0.85)",
                    theme.colors.background,
                  ]
            }
            locations={[0, 0.4, 0.95]}
            style={StyleSheet.absoluteFillObject}
          />
          <LinearGradient
            colors={
              theme.name === "light"
                ? ["rgba(255,255,255,0.95)", "rgba(255,255,255,0.8)", "rgba(255,255,255,0.3)"]
                : ["rgba(0,0,0,0.95)", "rgba(0,0,0,0.8)", "rgba(0,0,0,0.3)"]
            }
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
          title={title}
          romajiTitle={romajiTitle}
          backdropUrl={backdropUrl}
          posterUrl={posterUrl}
          score={score}
          status={status}
          year={year}
          studio={studio}
          duration={duration}
          nextEpisode={detail.nextEpisode}
          genres={genres}
          synopsis={synopsis}
          focusedEpisode={focusedEpisode}
          focusedEpisodeMeta={focusedEpisodeMeta}
          focusedEpProgress={focusedEpProgress}
          isFav={isFav}
          hasEpisodes={hasEpisodes}
          onBack={handleBack}
          onClearFocusedEpisode={handleClearFocusedEpisode}
          onToggleFavorite={handleToggleFavorite}
          onPlay={handlePlayResumeOrFirst}
          onRestart={handleRestart}
        />

        {/* RIGHT PANEL: Server Selector, Batches & Episodes */}
        <DetailEpisodesGrid
          activeEpisodes={activeEpisodes}
          displayedEpisodes={displayedEpisodes}
          servers={servers}
          selectedServerId={selectedServerId}
          onSelectServer={handleSelectServer}
          episodeBatches={episodeBatches}
          activeBatchIndex={activeBatchIndex}
          onSelectBatch={handleSelectBatch}
          loadedBatchesCount={loadedBatchesCount}
          hasEarlierBatches={hasEarlierBatches}
          prevBatch={prevBatch}
          onLoadEarlierEpisodes={handleLoadEarlierEpisodes}
          hasMoreNextBatches={hasMoreNextBatches}
          nextBatch={nextBatch}
          onLoadMoreEpisodes={handleLoadMoreEpisodes}
          progressMap={progressMap}
          episodeMetadataMap={episodeMetadataMap}
          backdropUrl={backdropUrl}
          posterUrl={posterUrl}
          pendingFocusEpisodeNumber={pendingFocusEpisodeNumber}
          onEpisodeFocus={handleEpisodeFocus}
          onEpisodeSelect={handlePlayEpisode}
          onClearFocusedEpisode={handleClearFocusedEpisode}
        />
      </SpatialNavigationView>
    </TVScreen>
  );
};
