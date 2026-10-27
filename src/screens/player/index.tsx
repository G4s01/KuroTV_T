import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  useTVEventHandler,
  Platform,
} from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Video, {
  type VideoRef,
  type OnLoadData,
  type OnProgressData,
  type OnVideoErrorData,
  SelectedTrackType,
} from 'react-native-video';
import { useSharedValue, withTiming, withSequence } from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';
import { TVScreen } from '@/components';
import {
  useAnimeDetail,
  useEpisodeVideo,
  useAnimeEpisodeMetadata,
  animeQueryKeys,
  AppStorage,
} from '@/services';
import type { Episode, VideoServer, DirectVideoQuality } from '@/types';
import {
  getEpisodeBatchIndex,
  getSafeBatchIndex,
} from '@/screens/detail/helpers';
import { formatTime } from './helpers';
import { styles } from './player.styles';
import {
  PlayerOSDControls,
  PlayerEpisodesDrawer,
  PlayerQuickControls,
  PlayerEndingModal,
  PlayerErrorOverlay,
} from './components';

export const PlayerScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{
    slug?: string;
    episodeNumber?: string;
    episodeId?: string;
    serverId?: string;
    dataId?: string;
    restart?: string;
    title?: string;
  }>();

  const animeSlug = params.slug || '';
  const initialEpisodeNumber = Number(params.episodeNumber || '1');

  // Player Core State
  const [currentEpisodeNumber, setCurrentEpisodeNumber] = useState<number>(initialEpisodeNumber);
  const [activeServerId, setActiveServerId] = useState<string>(params.serverId || '9');
  const [selectedQualityUrl, setSelectedQualityUrl] = useState<string | null>(null);
  const [audioTracks, setAudioTracks] = useState<{ index: number; title?: string; language?: string }[]>([]);
  const [selectedAudioTrackIndex, setSelectedAudioTrackIndex] = useState<number | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);

  const [paused, setPaused] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isBuffering, setIsBuffering] = useState<boolean>(true);
  const [videoError, setVideoError] = useState<string | null>(null);

  // OSD & Overlays State
  const [osdVisible, setOsdVisible] = useState<boolean>(false);
  const [activeOverlay, setActiveOverlay] = useState<'none' | 'episodesDrawer' | 'quickControls'>('none');
  const [drawerFocusedEpisode, setDrawerFocusedEpisode] = useState<Episode | null>(null);
  const [seekAccumulator, setSeekAccumulator] = useState<number>(0);
  const [resumeNotice, setResumeNotice] = useState<string | null>(null);

  // Ending Management State
  const [endingBannerDismissed, setEndingBannerDismissed] = useState<boolean>(false);
  const [autoCountdown, setAutoCountdown] = useState<number | null>(null);

  // Animated values for central Play/Pause badge
  const playPauseScale = useSharedValue(0);
  const playPauseOpacity = useSharedValue(0);

  // Refs
  const videoRef = useRef<VideoRef>(null);
  const osdTimerRef = useRef<NodeJS.Timeout | null>(null);
  const seekAccumulatorRef = useRef<number>(0);
  const seekCommitTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastSavedTimeRef = useRef<number>(0);
  const hasResumedRef = useRef<boolean>(false);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const playPauseTimerRef = useRef<NodeJS.Timeout | null>(null);

  const currentTimeRef = useRef(currentTime);
  const durationRef = useRef(duration);
  const currentEpisodeNumberRef = useRef(currentEpisodeNumber);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  useEffect(() => {
    currentEpisodeNumberRef.current = currentEpisodeNumber;
  }, [currentEpisodeNumber]);

  // 1. Fetch Anime Detail (episodes list, title, servers)
  const {
    data: animeDetail,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    refetch: refetchDetail,
  } = useAnimeDetail(animeSlug);

  const storedProgress = useMemo(() => {
    return animeSlug ? AppStorage.getWatchProgress(animeSlug, currentEpisodeNumber) : undefined;
  }, [animeSlug, currentEpisodeNumber]);

  const displayAnimeTitle = useMemo(() => {
    return params.title || animeDetail?.title || storedProgress?.animeTitle || 'KuroTV Player';
  }, [params.title, animeDetail?.title, storedProgress?.animeTitle]);

  const titleFontSize = useMemo(() => {
    const len = displayAnimeTitle.length;
    if (len > 70) return 18;
    if (len > 55) return 20;
    if (len > 40) return 24;
    if (len > 30) return 28;
    return theme.typography.title.fontSize;
  }, [displayAnimeTitle, theme.typography.title.fontSize]);

  const detailEpisodes = useMemo(() => {
    if (!animeDetail) return [];
    if (animeDetail.servers && animeDetail.servers.length > 0) {
      const server = animeDetail.servers.find((s) => s.id === activeServerId);
      if (server?.episodes && server.episodes.length > 0) {
        return server.episodes;
      }
    }
    return animeDetail.episodes || [];
  }, [animeDetail, activeServerId]);

  const detailServers = useMemo(() => {
    return animeDetail?.servers || [];
  }, [animeDetail]);

  // Current Episode Object
  const currentEpisode = useMemo(() => {
    const found = detailEpisodes.find((e) => e.number === currentEpisodeNumber);
    if (found) return found;
    return {
      id: params.episodeId || '',
      number: currentEpisodeNumber,
      dataId: params.dataId,
    } as Episode;
  }, [detailEpisodes, currentEpisodeNumber, params.episodeId, params.dataId]);

  // Next and Previous Episodes
  const nextEpisode = useMemo(() => {
    return detailEpisodes.find((e) => e.number === currentEpisodeNumber + 1) || null;
  }, [detailEpisodes, currentEpisodeNumber]);

  const prevEpisode = useMemo(() => {
    return detailEpisodes.find((e) => e.number === currentEpisodeNumber - 1) || null;
  }, [detailEpisodes, currentEpisodeNumber]);

  const activeDrawerEpisode = drawerFocusedEpisode || currentEpisode;

  // Drawer batch pagination for high-performance rendering on long anime (>20 episodes)
  const [drawerBatchIndex, setDrawerBatchIndex] = useState<number>(0);

  const totalDrawerBatches = useMemo(() => {
    return Math.max(1, Math.ceil(detailEpisodes.length / 20));
  }, [detailEpisodes.length]);

  const currentEpBatchIndex = useMemo(() => {
    if (detailEpisodes.length === 0) return 0;
    return getEpisodeBatchIndex(detailEpisodes, currentEpisodeNumber, 20);
  }, [detailEpisodes, currentEpisodeNumber]);

  useEffect(() => {
    if (activeOverlay === 'episodesDrawer') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDrawerBatchIndex(currentEpBatchIndex);
    }
  }, [activeOverlay, currentEpBatchIndex]);

  // Safely clamped drawer batch index to prevent out-of-bounds rendering on server switch or rapid pagination
  const safeDrawerBatchIndex = useMemo(() => {
    return getSafeBatchIndex(drawerBatchIndex, detailEpisodes.length, 20);
  }, [drawerBatchIndex, detailEpisodes.length]);

  useEffect(() => {
    if (drawerBatchIndex >= totalDrawerBatches && totalDrawerBatches > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDrawerBatchIndex(Math.max(0, totalDrawerBatches - 1));
    }
  }, [drawerBatchIndex, totalDrawerBatches]);

  const visibleDrawerEpisodes = useMemo(() => {
    if (detailEpisodes.length <= 25) {
      return detailEpisodes;
    }
    const start = safeDrawerBatchIndex * 20;
    return detailEpisodes.slice(start, start + 20);
  }, [detailEpisodes, safeDrawerBatchIndex]);

  // Pre-index watch history for O(1) drawer rendering without synchronous MMKV deserialization
  const watchProgressMap = useMemo(() => {
    if (!animeSlug) return new Map<number, boolean>();
    const history = AppStorage.getWatchHistory();
    const map = new Map<number, boolean>();
    for (const h of history) {
      if (h.animeId === animeSlug) {
        map.set(
          h.episodeNumber,
          Boolean(h.isCompleted || (h.progressPercent && h.progressPercent >= 90)),
        );
      }
    }
    return map;
  }, [animeSlug]);

  // Fetch rich episode metadata for episodes drawer
  // Strictly bounded to 20 visible episodes to respect Kitsu limits and prevent playback stutter
  const drawerEpisodeNumbers = useMemo(() => {
    if (activeOverlay !== 'episodesDrawer') return [];
    if (visibleDrawerEpisodes.length === 0) return [];
    const targetEpNumber = activeDrawerEpisode?.number ?? currentEpisodeNumber;
    const _batchIndex = Math.max(0, Math.floor((targetEpNumber - 1) / 20));
    void _batchIndex;
    return visibleDrawerEpisodes.map((e) => e.number);
  }, [activeOverlay, visibleDrawerEpisodes, activeDrawerEpisode?.number, currentEpisodeNumber]);

  const { metadataMap: drawerMetadataMap } = useAnimeEpisodeMetadata({
    malId: animeDetail?.malId,
    anilistId: animeDetail?.anilistId,
    title: displayAnimeTitle,
    episodeNumbers: drawerEpisodeNumbers,
    enabled: activeOverlay === 'episodesDrawer',
  });

  const activeDrawerEpMeta = activeDrawerEpisode
    ? drawerMetadataMap[activeDrawerEpisode.number]
    : null;
  const activeDrawerThumbnail =
    activeDrawerEpMeta?.thumbnail ||
    activeDrawerEpisode?.thumbnail ||
    animeDetail?.banner ||
    animeDetail?.thumbnail ||
    '';
  const activeDrawerTitle =
    activeDrawerEpMeta?.title ||
    activeDrawerEpisode?.title ||
    (activeDrawerEpisode ? `Episodio ${activeDrawerEpisode.number}` : '');
  const activeDrawerSynopsis =
    activeDrawerEpMeta?.synopsis ||
    'Nessuna descrizione disponibile per questo episodio.';
  const activeDrawerDuration = activeDrawerEpMeta?.length
    ? `${activeDrawerEpMeta.length} min`
    : undefined;
  const activeDrawerAirdate = activeDrawerEpMeta?.airdate;

  // 2. Fetch Video Stream for current episode
  const {
    data: videoSource,
    isLoading: isVideoLoading,
    isFetching: isVideoFetching,
    isError: isVideoQueryError,
    refetch: refetchVideo,
  } = useEpisodeVideo(currentEpisode, activeServerId);

  const queryClient = useQueryClient();
  const [isRetrying, setIsRetrying] = useState<boolean>(false);
  const [playerRetryKey, setPlayerRetryKey] = useState<number>(0);

  const handleRetry = useCallback(async () => {
    setVideoError(null);
    setIsRetrying(true);
    setIsBuffering(true);
    setSelectedQualityUrl(null);

    try {
      let ep = currentEpisode;
      if (!ep?.dataId && animeSlug) {
        const detailRes = await refetchDetail();
        if (detailRes.data) {
          const srv = detailRes.data.servers?.find((s) => s.id === activeServerId);
          const eps =
            srv?.episodes && srv.episodes.length > 0
              ? srv.episodes
              : detailRes.data.episodes || [];
          const found = eps.find((e) => e.number === currentEpisodeNumber);
          if (found) ep = found;
        }
      }

      if (ep?.dataId) {
        await queryClient.invalidateQueries({
          queryKey: animeQueryKeys.video(ep.dataId, activeServerId),
        });
      }
      await refetchVideo();
    } catch (e) {
      console.warn('[PlayerScreen] Retry failed:', e);
    } finally {
      setPlayerRetryKey((k) => k + 1);
      setIsRetrying(false);
    }
  }, [
    currentEpisode,
    animeSlug,
    activeServerId,
    currentEpisodeNumber,
    refetchDetail,
    refetchVideo,
    queryClient,
  ]);

  // Active Video URL (matches preferred quality or default source)
  const activeStreamUrl = useMemo(() => {
    if (selectedQualityUrl) return selectedQualityUrl;
    if (!videoSource) return null;
    const preferredQuality = AppStorage.getPreferredQuality();
    if (preferredQuality !== 'auto' && videoSource.qualities && videoSource.qualities.length > 0) {
      const match = videoSource.qualities.find((q) => q.quality.toLowerCase().includes(preferredQuality));
      if (match) return match.url;
    }
    return videoSource.url;
  }, [selectedQualityUrl, videoSource]);

  // Notice helper
  const showNotice = useCallback((text: string) => {
    setResumeNotice(text);
    setTimeout(() => {
      setResumeNotice((prev) => (prev === text ? null : prev));
    }, 3500);
  }, []);

  // OSD Reset Timer (auto-hide after 4 seconds of inactivity)
  const resetOsdTimer = useCallback(() => {
    if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
    if (activeOverlay === 'none') {
      osdTimerRef.current = setTimeout(() => {
        setOsdVisible(false);
      }, 4000);
    }
  }, [activeOverlay]);

  // Play/Pause icon pop animation
  const triggerPlayPauseAnimation = useCallback(() => {
    if (playPauseTimerRef.current) clearTimeout(playPauseTimerRef.current);
    playPauseScale.value = 0.5;
    playPauseOpacity.value = 1;
    playPauseScale.value = withSequence(
      withTiming(1.2, { duration: 150 }),
      withTiming(1.0, { duration: 100 }),
    );
    playPauseTimerRef.current = setTimeout(() => {
      playPauseOpacity.value = withTiming(0, { duration: 250 });
    }, 600);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Seek Accumulator Handler (D-Pad Left / Right repeated clicks)
  const handleSeekDelta = useCallback(
    (deltaSeconds: number) => {
      seekAccumulatorRef.current += deltaSeconds;
      setSeekAccumulator(seekAccumulatorRef.current);

      if (seekCommitTimerRef.current) clearTimeout(seekCommitTimerRef.current);
      seekCommitTimerRef.current = setTimeout(() => {
        const target = Math.max(
          0,
          Math.min(durationRef.current, currentTimeRef.current + seekAccumulatorRef.current),
        );
        videoRef.current?.seek(target);
        setCurrentTime(target);
        seekAccumulatorRef.current = 0;
        setSeekAccumulator(0);
      }, 400);
    },
    [],
  );

  // Switch Episode In-Player
  const handleSwitchEpisode = useCallback(
    (targetEpisode: Episode) => {
      // Save current progress before switching
      if (animeSlug && currentTimeRef.current > 0 && durationRef.current > 0) {
        AppStorage.saveWatchProgress({
          animeId: animeSlug,
          animeTitle: animeDetail?.title || 'Anime',
          thumbnail: currentEpisode?.thumbnail || animeDetail?.thumbnail || '',
          episodeId: currentEpisode?.id || '',
          episodeNumber: currentEpisodeNumberRef.current,
          currentTime: currentTimeRef.current,
          duration: durationRef.current,
        });
      }

      // Reset playback state for new episode
      setCurrentEpisodeNumber(targetEpisode.number);
      setCurrentTime(0);
      setDuration(0);
      setPaused(false);
      setIsBuffering(true);
      setSelectedQualityUrl(null);
      setAudioTracks([]);
      setSelectedAudioTrackIndex(null);
      setPlaybackRate(1.0);
      setActiveOverlay('none');
      setEndingBannerDismissed(false);
      setAutoCountdown(null);
      setVideoError(null);
      hasResumedRef.current = false;
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      resetOsdTimer();
    },
    [animeSlug, animeDetail, currentEpisode, resetOsdTimer],
  );

  // Switch Video Server
  const handleSelectServer = (server: VideoServer) => {
    setActiveServerId(server.id);
    setSelectedQualityUrl(null);
    setAudioTracks([]);
    setSelectedAudioTrackIndex(null);
    setIsBuffering(true);
    setVideoError(null);
    setPlayerRetryKey((k) => k + 1);
    showNotice(`Server selezionato: ${server.name}`);
    setActiveOverlay('none');
    resetOsdTimer();
  };

  // Switch Video Quality
  const handleSelectQuality = (quality: DirectVideoQuality) => {
    setSelectedQualityUrl(quality.url);
    showNotice(`Qualità stream: ${quality.quality}`);
    setActiveOverlay('none');
    resetOsdTimer();
  };

  // Switch Audio Track
  const handleSelectAudioTrack = (trackIndex: number) => {
    setSelectedAudioTrackIndex(trackIndex);
    const track = audioTracks.find((t) => t.index === trackIndex);
    const label = track?.title || track?.language || `Traccia ${trackIndex + 1}`;
    showNotice(`Audio: ${label}`);
    setActiveOverlay('none');
    resetOsdTimer();
  };

  // Switch Playback Speed
  const handleSelectPlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    showNotice(`Velocità: ${rate}x`);
    setActiveOverlay('none');
    resetOsdTimer();
  };

  // Video Events
  const handleLoad = (data: OnLoadData) => {
    const videoDuration = data.duration;
    setDuration(videoDuration);
    setIsBuffering(false);
    setVideoError(null);

    // Populate available audio tracks if present
    if (data.audioTracks && data.audioTracks.length > 0) {
      setAudioTracks(data.audioTracks);
      const selected = data.audioTracks.find((t) => t.selected);
      if (selected) {
        setSelectedAudioTrackIndex(selected.index);
      }
    }

    // Auto-Resume transparently from MMKV
    if (!hasResumedRef.current && animeSlug) {
      hasResumedRef.current = true;
      if (params.restart === 'true') {
        videoRef.current?.seek(0);
        setCurrentTime(0);
        showNotice('Riavvio dall’inizio');
      } else {
        const saved = AppStorage.getWatchProgress(animeSlug, currentEpisodeNumber);
        if (saved && saved.currentTime > 5 && !saved.isCompleted && saved.currentTime < videoDuration - 15) {
          videoRef.current?.seek(saved.currentTime);
          setCurrentTime(saved.currentTime);
          showNotice(`Ripreso da ${formatTime(saved.currentTime)}`);
        }
      }
    }
  };

  const handleProgress = (data: OnProgressData) => {
    const time = data.currentTime;
    setCurrentTime(time);

    // Throttle progress save to MMKV every 5s
    if (duration > 0 && Date.now() - lastSavedTimeRef.current >= 5000 && animeSlug) {
      lastSavedTimeRef.current = Date.now();
      AppStorage.saveWatchProgress({
        animeId: animeSlug,
        animeTitle: animeDetail?.title || 'Anime',
        thumbnail: currentEpisode?.thumbnail || animeDetail?.thumbnail || '',
        episodeId: currentEpisode?.id || '',
        episodeNumber: currentEpisodeNumber,
        totalEpisodes: animeDetail?.totalEpisodes || detailEpisodes.length,
        currentTime: time,
        duration,
      });
    }
  };

  const handleVideoError = (err: OnVideoErrorData) => {
    console.warn('[PlayerScreen] Video player error:', err);
    setIsBuffering(false);
    setVideoError(
      err?.error?.errorString ||
        'Impossibile caricare il flusso video. Prova a selezionare un altro server.',
    );
  };

  const handleEnd = () => {
    // Save as 100% completed
    if (animeSlug && duration > 0) {
      AppStorage.saveWatchProgress({
        animeId: animeSlug,
        animeTitle: animeDetail?.title || 'Anime',
        thumbnail: currentEpisode?.thumbnail || animeDetail?.thumbnail || '',
        episodeId: currentEpisode?.id || '',
        episodeNumber: currentEpisodeNumber,
        currentTime: duration,
        duration,
      });
    }

    // Trigger auto countdown for next episode if available
    if (nextEpisode && AppStorage.getSettings().autoplayNext) {
      setAutoCountdown(10);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = setInterval(() => {
        setAutoCountdown((prev) => {
          if (prev === null) return null;
          if (prev <= 1) {
            if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
            handleSwitchEpisode(nextEpisode);
            return null;
          }
          return prev - 1;
        });
      }, 1000);
    }
  };

  // Real-time timeline calculations & Error Detection
  const isResolvingVideo = isVideoLoading || isVideoFetching || isRetrying;
  const isResolvingDetail = isDetailLoading || isDetailFetching;

  const isSourceNotFound =
    !isResolvingDetail &&
    !isResolvingVideo &&
    !videoSource &&
    Boolean(currentEpisode?.dataId);
  const hasError =
    !isRetrying &&
    !isResolvingVideo &&
    Boolean(videoError || isVideoQueryError || isSourceNotFound);

  const displayTime = Math.max(
    0,
    Math.min(duration, currentTime + seekAccumulator),
  );
  const displayRemaining = duration > 0 ? Math.max(0, duration - displayTime) : 0;
  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0;

  // Smart ending next-episode banner is disabled (superfluous controls and settings removed)
  const showSmartEndingBanner = false;

  const isModalActive =
    activeOverlay !== 'none' ||
    autoCountdown !== null ||
    showSmartEndingBanner ||
    hasError;

  // Hardware Back Handler
  const handleBackAction = useCallback((): boolean => {
    if (activeOverlay !== 'none') {
      setActiveOverlay('none');
      setDrawerFocusedEpisode(null);
      resetOsdTimer();
      return true;
    }
    if (autoCountdown !== null) {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      setAutoCountdown(null);
      setPaused(true);
      return true;
    }
    if (showSmartEndingBanner && !endingBannerDismissed) {
      setEndingBannerDismissed(true);
      return true;
    }
    if (osdVisible) {
      setOsdVisible(false);
      if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
      return true;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
    return true;
  }, [
    activeOverlay,
    autoCountdown,
    showSmartEndingBanner,
    endingBannerDismissed,
    osdVisible,
    resetOsdTimer,
    router,
  ]);

  // D-Pad Remote Hardware Key Event Handler (supports ACTION_UP = 1 and undefined)
  const handleRemoteKeyEvent = useCallback(
    (evt: any) => {
      if (!evt) return;
      if (evt.eventKeyAction !== undefined && Number(evt.eventKeyAction) !== 1) return;

      const eventType = evt.eventType;

      // Handle Menu key across all states (hardware Back is exclusively delegated to TVScreen onBack)
      if (eventType === 'menu') {
        handleBackAction();
        return;
      }

      // When an interactive overlay/dialog/banner/error is showing:
      // Spatial navigation handles directional arrows (Up/Down/Left/Right) and Select.
      // Do NOT intercept them for seek/play-pause!
      if (isModalActive) {
        if (activeOverlay === 'episodesDrawer' && (eventType === 'up' || eventType === 'dpadUp')) {
          setActiveOverlay('none');
          resetOsdTimer();
          return;
        }
        if (activeOverlay === 'quickControls' && (eventType === 'down' || eventType === 'dpadDown')) {
          setActiveOverlay('none');
          resetOsdTimer();
          return;
        }
        if (eventType === 'playPause' && !hasError) {
          setPaused((p) => !p);
          triggerPlayPauseAnimation();
        }
        return;
      }

      // Dedicated hardware media keys (always handled directly)
      if (eventType === 'playPause') {
        setPaused((p) => !p);
        triggerPlayPauseAnimation();
        if (osdVisible) resetOsdTimer();
        return;
      }
      if (eventType === 'rewind') {
        handleSeekDelta(-10);
        if (osdVisible) resetOsdTimer();
        return;
      }
      if (eventType === 'fastForward') {
        handleSeekDelta(10);
        if (osdVisible) resetOsdTimer();
        return;
      }

      // Direct Video Playback Mode (OSD is hidden)
      if (!osdVisible) {
        // D-Pad Down: first press shows timeline & transport controls
        if (eventType === 'down' || eventType === 'dpadDown') {
          setOsdVisible(true);
          resetOsdTimer();
          return;
        }

        // D-Pad Up: open quick controls & settings
        if (eventType === 'up' || eventType === 'dpadUp') {
          setActiveOverlay('quickControls');
          setOsdVisible(true);
          if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
          return;
        }

        if (eventType === 'select' || eventType === 'enter' || eventType === 'dpadCenter') {
          setPaused((p) => !p);
          triggerPlayPauseAnimation();
          return;
        }
        if (eventType === 'left' || eventType === 'dpadLeft') {
          handleSeekDelta(-10);
          return;
        }
        if (eventType === 'right' || eventType === 'dpadRight') {
          handleSeekDelta(10);
          return;
        }
        return;
      }

      // Active OSD Controls Mode (osdVisible === true)
      // D-Pad Down: second press opens horizontal episodes carousel
      if (eventType === 'down' || eventType === 'dpadDown') {
        setActiveOverlay('episodesDrawer');
        if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
        return;
      }

      // D-Pad Up: close timeline OSD and return to clean video playback
      if (eventType === 'up' || eventType === 'dpadUp') {
        setOsdVisible(false);
        if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
        return;
      }

      // Spatial navigation handles Left, Right, Select, Enter across the bottom controls row
      // (Back, Previous, Play/Pause, Next).
      // Keep OSD active while user navigates with remote:
      resetOsdTimer();
    },
    [
      isModalActive,
      activeOverlay,
      hasError,
      osdVisible,
      handleBackAction,
      triggerPlayPauseAnimation,
      resetOsdTimer,
      handleSeekDelta,
    ],
  );

  useTVEventHandler((evt) => {
    handleRemoteKeyEvent(evt);
  });

  // Web / Desktop / PC Emulator keyboard navigation listener
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleKeyDown = (e: KeyboardEvent) => {
        let eventType: string | undefined;
        if (e.code === 'ArrowDown') eventType = 'down';
        else if (e.code === 'ArrowUp') eventType = 'up';
        else if (e.code === 'ArrowLeft') eventType = 'left';
        else if (e.code === 'ArrowRight') eventType = 'right';
        else if (e.code === 'Enter') eventType = 'select';
        else if (e.code === 'Space') {
          e.preventDefault();
          eventType = 'playPause';
        }
        if (eventType) {
          handleRemoteKeyEvent({ eventType });
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [handleRemoteKeyEvent]);

  // Save on component unmount
  useEffect(() => {
    return () => {
      if (seekCommitTimerRef.current) clearTimeout(seekCommitTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      if (playPauseTimerRef.current) clearTimeout(playPauseTimerRef.current);
      if (osdTimerRef.current) clearTimeout(osdTimerRef.current);

      if (animeSlug && currentTimeRef.current > 0 && durationRef.current > 0) {
        AppStorage.saveWatchProgress({
          animeId: animeSlug,
          animeTitle: animeDetail?.title || 'Anime',
          thumbnail: currentEpisode?.thumbnail || animeDetail?.thumbnail || '',
          episodeId: currentEpisode?.id || '',
          episodeNumber: currentEpisodeNumberRef.current,
          currentTime: currentTimeRef.current,
          duration: durationRef.current,
        });
      }
    };
  }, [animeSlug, animeDetail, currentEpisode]);

  return (
    <TVScreen onBack={handleBackAction} style={styles.container}>
      {/* 1. Underlying Video Player Surface */}
      {activeStreamUrl && !isRetrying ? (
        <Video
          ref={videoRef}
          key={`video-player-${playerRetryKey}-${activeStreamUrl}`}
          source={{
            uri: activeStreamUrl,
            headers: videoSource?.headers,
            type: videoSource?.format === 'hls' ? 'm3u8' : 'mp4',
          }}
          paused={paused}
          rate={playbackRate}
          selectedAudioTrack={
            selectedAudioTrackIndex !== null
              ? { type: SelectedTrackType.INDEX, value: selectedAudioTrackIndex }
              : undefined
          }
          resizeMode="contain"
          onLoad={handleLoad}
          onProgress={handleProgress}
          onEnd={handleEnd}
          onError={handleVideoError}
          onBuffer={({ isBuffering: buff }) => setIsBuffering(buff)}
          progressUpdateInterval={500}
          style={StyleSheet.absoluteFillObject}
        />
      ) : null}

      {/* 2. Buffering / Loading Indicator */}
      {(isResolvingDetail || isResolvingVideo || isBuffering) && !hasError && (
        <View style={styles.bufferingOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.bufferingText}>
            {isResolvingDetail
              ? 'Caricamento dettagli...'
              : isResolvingVideo
              ? 'Risoluzione stream video...'
              : 'Caricamento buffer...'}
          </Text>
        </View>
      )}

      {/* 3. Error Overlay */}
      <PlayerErrorOverlay
        hasError={hasError}
        videoError={videoError}
        isSourceNotFound={isSourceNotFound}
        detailServers={detailServers}
        activeServerId={activeServerId}
        onRetry={handleRetry}
        onSelectServer={handleSelectServer}
        onBack={() => router.back()}
      />

      {/* 4. On-Screen Display Controls (Header, Timeline, Transport, Pop, SeekBadge, Toast) */}
      <PlayerOSDControls
        visible={osdVisible && activeOverlay === 'none' && !hasError}
        displayAnimeTitle={displayAnimeTitle}
        titleFontSize={titleFontSize}
        currentEpisodeNumber={currentEpisodeNumber}
        videoSource={videoSource}
        activeServerId={activeServerId}
        displayTime={displayTime}
        duration={duration}
        displayRemaining={displayRemaining}
        progressPercent={progressPercent}
        paused={paused}
        prevEpisode={prevEpisode}
        nextEpisode={nextEpisode}
        seekAccumulator={seekAccumulator}
        resumeNotice={resumeNotice}
        playPauseScale={playPauseScale}
        playPauseOpacity={playPauseOpacity}
        onBack={() => handleBackAction()}
        onPlayPause={() => {
          setPaused((p) => !p);
          triggerPlayPauseAnimation();
          resetOsdTimer();
        }}
        onRewind={() => handleSeekDelta(-10)}
        onFastForward={() => handleSeekDelta(10)}
        onSwitchEpisode={handleSwitchEpisode}
        onOpenEpisodesDrawer={() => {
          setActiveOverlay('episodesDrawer');
          if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
        }}
        onOpenQuickControls={() => {
          setActiveOverlay('quickControls');
          if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
        }}
      />

      {/* 5. Smart Ending Banner & Auto Countdown Modal */}
      <PlayerEndingModal
        showSmartEndingBanner={showSmartEndingBanner}
        autoCountdown={autoCountdown}
        nextEpisode={nextEpisode}
        displayRemaining={displayRemaining}
        onPlayNextEpisode={handleSwitchEpisode}
        onDismissBanner={() => setEndingBannerDismissed(true)}
        onCancelCountdown={() => {
          if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
          setAutoCountdown(null);
          setPaused(true);
        }}
      />

      {/* 6. Episodes Drawer Overlay (D-Pad Giù) */}
      <PlayerEpisodesDrawer
        visible={activeOverlay === 'episodesDrawer'}
        displayAnimeTitle={displayAnimeTitle}
        detailEpisodes={detailEpisodes}
        safeDrawerBatchIndex={safeDrawerBatchIndex}
        totalDrawerBatches={totalDrawerBatches}
        visibleDrawerEpisodes={visibleDrawerEpisodes}
        currentEpisodeNumber={currentEpisodeNumber}
        activeDrawerEpisode={activeDrawerEpisode}
        activeDrawerThumbnail={activeDrawerThumbnail}
        activeDrawerTitle={activeDrawerTitle}
        activeDrawerSynopsis={activeDrawerSynopsis}
        activeDrawerDuration={activeDrawerDuration}
        activeDrawerAirdate={activeDrawerAirdate}
        watchProgressMap={watchProgressMap}
        drawerMetadataMap={drawerMetadataMap}
        seriesFallbackThumbnail={animeDetail?.banner || animeDetail?.thumbnail || ''}
        onClose={() => {
          setActiveOverlay('none');
          setDrawerFocusedEpisode(null);
          resetOsdTimer();
        }}
        onSelectBatchIndex={(newBatchIdx) => {
          setDrawerBatchIndex(newBatchIdx);
          setDrawerFocusedEpisode(null);
        }}
        onFocusEpisode={(ep) => {
          setDrawerFocusedEpisode(ep);
        }}
        onSelectEpisode={handleSwitchEpisode}
      />

      {/* 7. Quick Controls & Settings Overlay (D-Pad Su) */}
      <PlayerQuickControls
        visible={activeOverlay === 'quickControls'}
        prevEpisode={prevEpisode}
        nextEpisode={nextEpisode}
        detailServers={detailServers}
        activeServerId={activeServerId}
        videoSource={videoSource}
        selectedQualityUrl={selectedQualityUrl}
        audioTracks={audioTracks}
        selectedAudioTrackIndex={selectedAudioTrackIndex}
        playbackRate={playbackRate}
        onClose={() => setActiveOverlay('none')}
        onSwitchEpisode={handleSwitchEpisode}
        onSelectServer={handleSelectServer}
        onSelectQuality={handleSelectQuality}
        onSelectAudioTrack={handleSelectAudioTrack}
        onSelectPlaybackRate={handleSelectPlaybackRate}
      />
    </TVScreen>
  );
};
