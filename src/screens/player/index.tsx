import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  useTVEventHandler,
  BackHandler,
  TouchableOpacity,
} from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Video, {
  type VideoRef,
  type OnLoadData,
  type OnProgressData,
  type OnVideoErrorData,
} from 'react-native-video';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import {
  Play,
  Pause,
  FastForward,
  Rewind,
  ArrowLeft,
  CheckCircle,
  X,
  Clock,
  FilmSlate,
  Sparkle,
  ArrowClockwise,
  TelevisionSimple,
  ListBullets,
  Sliders,
} from 'phosphor-react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SpatialNavigationScrollView, SpatialNavigationView } from 'react-tv-space-navigation';
import { TVScreen, TVFocusable } from '@/components';
import {
  useAnimeDetail,
  useEpisodeVideo,
  AppStorage,
} from '@/services';
import type { Episode, VideoServer, DirectVideoQuality } from '@/types';

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  if (h > 0) {
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }
  return `${pad(m)}:${pad(s)}`;
}

export const PlayerScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{
    slug?: string;
    episodeNumber?: string;
    episodeId?: string;
    serverId?: string;
    dataId?: string;
  }>();

  const animeSlug = params.slug || '';
  const initialEpisodeNumber = Number(params.episodeNumber || '1');

  // Player Core State
  const [currentEpisodeNumber, setCurrentEpisodeNumber] = useState<number>(initialEpisodeNumber);
  const [activeServerId, setActiveServerId] = useState<string>(params.serverId || '9');
  const [selectedQualityUrl, setSelectedQualityUrl] = useState<string | null>(null);

  const [paused, setPaused] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isBuffering, setIsBuffering] = useState<boolean>(true);
  const [videoError, setVideoError] = useState<string | null>(null);

  // OSD & Overlays State
  const [osdVisible, setOsdVisible] = useState<boolean>(true);
  const [activeOverlay, setActiveOverlay] = useState<'none' | 'episodesDrawer' | 'quickControls'>('none');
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
  const { data: animeDetail, isLoading: isDetailLoading } = useAnimeDetail(animeSlug);

  const detailEpisodes = useMemo(() => {
    return animeDetail?.episodes || [];
  }, [animeDetail]);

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

  // 2. Fetch Video Stream for current episode
  const {
    data: videoSource,
    isLoading: isVideoLoading,
    isError: isVideoQueryError,
    refetch: refetchVideo,
  } = useEpisodeVideo(currentEpisode, activeServerId);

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

  // Ending threshold from AppStorage settings (90s, 60s, 30s, or 0)
  const endingThreshold = AppStorage.getEndingThreshold();

  // Notice helper
  const showNotice = useCallback((text: string) => {
    setResumeNotice(text);
    setTimeout(() => {
      setResumeNotice((prev) => (prev === text ? null : prev));
    }, 3500);
  }, []);

  // OSD Reset Timer (auto-hide after 4 seconds of inactivity)
  const resetOsdTimer = useCallback(() => {
    setOsdVisible(true);
    if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
    if (activeOverlay === 'none') {
      osdTimerRef.current = setTimeout(() => {
        setOsdVisible(false);
      }, 4000);
    }
  }, [activeOverlay]);

  // Play/Pause icon pop animation
  const triggerPlayPauseAnimation = () => {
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
  };

  // Seek Accumulator Handler (D-Pad Left / Right repeated clicks)
  const handleSeekDelta = useCallback(
    (deltaSeconds: number) => {
      resetOsdTimer();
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
    [resetOsdTimer],
  );

  // Quick Action: Skip Ending (+85s)
  const handleSkipEnding = useCallback(() => {
    resetOsdTimer();
    const target = Math.min(durationRef.current, currentTimeRef.current + 85);
    videoRef.current?.seek(target);
    setCurrentTime(target);
    showNotice('Sigla saltata (+85s)');
    if (activeOverlay === 'quickControls') {
      setActiveOverlay('none');
    }
  }, [resetOsdTimer, showNotice, activeOverlay]);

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
    setIsBuffering(true);
    setVideoError(null);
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

  // Video Events
  const handleLoad = (data: OnLoadData) => {
    const videoDuration = data.duration;
    setDuration(videoDuration);
    setIsBuffering(false);
    setVideoError(null);

    // Auto-Resume transparently from MMKV
    if (!hasResumedRef.current && animeSlug) {
      hasResumedRef.current = true;
      const saved = AppStorage.getWatchProgress(animeSlug, currentEpisodeNumber);
      if (saved && saved.currentTime > 5 && !saved.isCompleted && saved.currentTime < videoDuration - 15) {
        videoRef.current?.seek(saved.currentTime);
        setCurrentTime(saved.currentTime);
        showNotice(`Ripreso da ${formatTime(saved.currentTime)}`);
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
  const isSourceNotFound =
    !isDetailLoading &&
    !isVideoLoading &&
    !videoSource &&
    Boolean(currentEpisode?.dataId);
  const hasError = Boolean(videoError || isVideoQueryError || isSourceNotFound);

  const displayTime = Math.max(
    0,
    Math.min(duration, currentTime + seekAccumulator),
  );
  const displayRemaining = duration > 0 ? Math.max(0, duration - displayTime) : 0;
  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0;

  // Smart Ending Banner Calculation (capped at 35% of total duration for anime shorts)
  const effectiveThreshold = Math.min(endingThreshold, duration * 0.35);
  const showSmartEndingBanner =
    endingThreshold > 0 &&
    duration > 45 &&
    displayRemaining <= effectiveThreshold &&
    displayRemaining > 3 &&
    nextEpisode !== null &&
    !endingBannerDismissed &&
    activeOverlay === 'none' &&
    !hasError &&
    autoCountdown === null;

  const isModalActive =
    activeOverlay !== 'none' ||
    autoCountdown !== null ||
    showSmartEndingBanner ||
    hasError;

  // Hardware Back Handler
  const handleBackAction = useCallback((): boolean => {
    if (activeOverlay !== 'none') {
      setActiveOverlay('none');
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
      return true;
    }
    router.back();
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

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      handleBackAction,
    );
    return () => subscription.remove();
  }, [handleBackAction]);

  // D-Pad Remote Hardware Key Event Handler
  useTVEventHandler((evt) => {
    if (!evt) return;
    if (evt.eventKeyAction !== undefined && Number(evt.eventKeyAction) !== 0) return;

    const eventType = evt.eventType;

    // Handle Back / Menu across all states
    if (eventType === 'menu' || eventType === 'back') {
      handleBackAction();
      return;
    }

    // When an interactive overlay/dialog/banner/error is showing:
    // Spatial navigation handles directional arrows (Up/Down/Left/Right) and Select.
    // Do NOT intercept them for seek/play-pause!
    if (isModalActive) {
      if (eventType === 'playPause' && !hasError) {
        setPaused((p) => !p);
        triggerPlayPauseAnimation();
      }
      return;
    }

    // Direct Video Playback Mode (no modal or interactive overlay active)
    if (eventType === 'select' || eventType === 'playPause') {
      setPaused((p) => !p);
      triggerPlayPauseAnimation();
      resetOsdTimer();
    } else if (eventType === 'left' || eventType === 'rewind') {
      handleSeekDelta(-10);
    } else if (eventType === 'right' || eventType === 'fastForward') {
      handleSeekDelta(10);
    } else if (eventType === 'down') {
      setActiveOverlay('episodesDrawer');
      setOsdVisible(true);
      if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
    } else if (eventType === 'up') {
      setActiveOverlay('quickControls');
      setOsdVisible(true);
      if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
    }
  });

  // Auto-hide OSD on initial mount after 4 seconds
  useEffect(() => {
    osdTimerRef.current = setTimeout(() => {
      setOsdVisible(false);
    }, 4000);
    return () => {
      if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
    };
  }, []);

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

  // Animated style for central play/pause pop
  const animatedPlayPauseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: playPauseScale.value }],
    opacity: playPauseOpacity.value,
  }));

  return (
    <TVScreen style={styles.container}>
      {/* 1. Underlying Video Player Surface */}
      {activeStreamUrl ? (
        <Video
          ref={videoRef}
          source={{
            uri: activeStreamUrl,
            headers: videoSource?.headers,
            type: videoSource?.format === 'hls' ? 'm3u8' : 'mp4',
          }}
          paused={paused}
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
      {(isDetailLoading || isVideoLoading || isBuffering) && !hasError && (
        <View style={styles.bufferingOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.bufferingText}>
            {isDetailLoading
              ? 'Caricamento dettagli...'
              : isVideoLoading
              ? 'Risoluzione stream video...'
              : 'Caricamento buffer...'}
          </Text>
        </View>
      )}

      {/* 3. Error Overlay */}
      {hasError && (
        <View style={styles.errorOverlay}>
          <TelevisionSimple size={56} color="#EF4444" weight="duotone" />
          <Text style={styles.errorTitle}>Errore Riproduzione Stream</Text>
          <Text style={styles.errorSubtitle}>
            {videoError ||
              (isSourceNotFound
                ? 'Nessun flusso video trovato per questo server. Prova a selezionare un server alternativo.'
                : 'Impossibile riprodurre l’episodio dal server corrente.')}
          </Text>

          <View style={styles.errorActionsRow}>
            <TVFocusable autoFocus onSelect={() => refetchVideo()} style={styles.overlayActionButton}>
              {({ isFocused }) => (
                <View style={styles.actionInner}>
                  <ArrowClockwise size={20} color="#FFFFFF" />
                  <Text style={[styles.actionText, isFocused && styles.textFocused]}>Riprova</Text>
                </View>
              )}
            </TVFocusable>

            {detailServers.length > 1 && (
              <TVFocusable
                onSelect={() => {
                  const otherServer = detailServers.find((s) => s.id !== activeServerId);
                  if (otherServer) handleSelectServer(otherServer);
                }}
                style={styles.overlayActionButton}
              >
                {({ isFocused }) => (
                  <View style={styles.actionInner}>
                    <Sliders size={20} color="#FFFFFF" />
                    <Text style={[styles.actionText, isFocused && styles.textFocused]}>
                      Prova Server Alternativo
                    </Text>
                  </View>
                )}
              </TVFocusable>
            )}

            <TVFocusable onSelect={() => router.back()} style={styles.overlayActionButton}>
              {({ isFocused }) => (
                <View style={styles.actionInner}>
                  <ArrowLeft size={20} color="#FFFFFF" />
                  <Text style={[styles.actionText, isFocused && styles.textFocused]}>Torna Indietro</Text>
                </View>
              )}
            </TVFocusable>
          </View>
        </View>
      )}

      {/* 4. Central Play/Pause Animated Icon Pop */}
      <Animated.View style={[styles.centerPlayPausePop, animatedPlayPauseStyle]} pointerEvents="none">
        <View style={styles.centerPopCircle}>
          {paused ? (
            <Pause size={48} color="#FFFFFF" weight="fill" />
          ) : (
            <Play size={48} color="#FFFFFF" weight="fill" />
          )}
        </View>
      </Animated.View>

      {/* 5. Seek Accumulator Badge Overlay (+10s, +20s, -10s) */}
      {seekAccumulator !== 0 && (
        <View style={styles.seekBadgeContainer} pointerEvents="none">
          <View style={styles.seekBadge}>
            {seekAccumulator > 0 ? (
              <FastForward size={32} color="#FFFFFF" weight="fill" />
            ) : (
              <Rewind size={32} color="#FFFFFF" weight="fill" />
            )}
            <Text style={styles.seekBadgeText}>
              {seekAccumulator > 0 ? `+${seekAccumulator}s` : `${seekAccumulator}s`}
            </Text>
          </View>
        </View>
      )}

      {/* 6. Resume / Action Toast Notification */}
      {resumeNotice && (
        <View style={styles.resumeToast} pointerEvents="none">
          <Clock size={20} color="#FFFFFF" weight="bold" />
          <Text style={styles.resumeToastText}>{resumeNotice}</Text>
        </View>
      )}

      {/* 7. On-Screen Display (OSD Controls & Header & Timeline) */}
      {osdVisible && activeOverlay === 'none' && !hasError && (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
          {/* Top Gradient Header */}
          <LinearGradient
            colors={['rgba(0, 0, 0, 0.95)', 'rgba(0, 0, 0, 0.4)', 'transparent']}
            style={styles.topHeaderGradient}
          >
            <View style={styles.headerLeft}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.back()}
                style={styles.backButton}
              >
                <View style={styles.actionInner}>
                  <ArrowLeft size={22} color="#FFFFFF" weight="bold" />
                  <Text style={styles.backButtonText}>Torna Indietro</Text>
                </View>
              </TouchableOpacity>

              <View style={styles.titlesBox}>
                <Text numberOfLines={1} style={styles.animeTitleText}>
                  {animeDetail?.title || 'KuroTV Player'}
                </Text>
                <Text style={styles.episodeSubtitleText}>
                  Episodio {currentEpisodeNumber} • {videoSource?.serverName || `Server ${activeServerId}`}
                </Text>
              </View>
            </View>

            {/* Quick action: Skip Ending button always on top right */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleSkipEnding}
              style={styles.skipEndingTopBtn}
            >
              <View style={styles.actionInner}>
                <FastForward size={20} color="#FFFFFF" weight="bold" />
                <Text style={styles.skipEndingText}>
                  Salta Sigla (+85s) [▲]
                </Text>
              </View>
            </TouchableOpacity>
          </LinearGradient>

          {/* Bottom Gradient Timeline & D-Pad Hints */}
          <LinearGradient
            colors={['transparent', 'rgba(0, 0, 0, 0.6)', 'rgba(0, 0, 0, 0.98)']}
            style={styles.bottomTimelineGradient}
          >
            {/* Timeline Progress Bar */}
            <View style={styles.timelineRow}>
              <Text style={styles.timeLabel}>{formatTime(displayTime)}</Text>
              <View style={styles.trackBackground}>
                <View style={[styles.trackFilled, { width: `${progressPercent}%` }]} />
              </View>
              <Text style={styles.timeLabel}>
                {formatTime(duration)} {displayRemaining > 0 ? `(-${formatTime(displayRemaining)})` : ''}
              </Text>
            </View>

            {/* D-Pad 10-foot Navigation Hints Bar */}
            <View style={styles.dpadHintsRow}>
              <View style={styles.hintItem}>
                <View style={styles.keyBadge}><Text style={styles.keyText}>OK</Text></View>
                <Text style={styles.hintText}>{paused ? 'Riproduci' : 'Pausa'}</Text>
              </View>

              <View style={styles.hintItem}>
                <View style={styles.keyBadge}><Text style={styles.keyText}>◄ / ►</Text></View>
                <Text style={styles.hintText}>Seek 10s</Text>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setActiveOverlay('episodesDrawer');
                  if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
                }}
                style={styles.hintItem}
              >
                <View style={styles.keyBadge}><Text style={styles.keyText}>▼</Text></View>
                <ListBullets size={18} color="#FFFFFF" />
                <Text style={styles.hintText}>Episodi</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setActiveOverlay('quickControls');
                  if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
                }}
                style={styles.hintItem}
              >
                <View style={styles.keyBadge}><Text style={styles.keyText}>▲</Text></View>
                <Sliders size={18} color="#FFFFFF" />
                <Text style={styles.hintText}>Controlli & Qualità</Text>
              </TouchableOpacity>

              <View style={styles.hintItem}>
                <View style={styles.keyBadge}><Text style={styles.keyText}>Back</Text></View>
                <Text style={styles.hintText}>Esci</Text>
              </View>
            </View>
          </LinearGradient>
        </View>
      )}

      {/* 8. Smart Anime Ending Notification Banner (Non-intrusive) */}
      {showSmartEndingBanner && nextEpisode && (
        <View style={styles.smartEndingBanner}>
          <View style={styles.endingBannerHeader}>
            <FastForward size={24} color="#E50914" weight="duotone" />
            <View style={styles.endingBannerTexts}>
              <Text style={styles.endingBannerTitle}>Prossimo Episodio: Ep. {nextEpisode.number}</Text>
              <Text style={styles.endingBannerSubtitle}>
                Sigla di chiusura in riproduzione ({formatTime(displayRemaining)} rimanenti)
              </Text>
            </View>
          </View>

          <SpatialNavigationView direction="horizontal" style={styles.endingBannerActions}>
            <TVFocusable
              autoFocus
              onSelect={() => handleSwitchEpisode(nextEpisode)}
              style={styles.endingPlayNextBtn}
            >
              {({ isFocused }) => (
                <View style={styles.actionInner}>
                  <Play size={18} color="#FFFFFF" weight="fill" />
                  <Text style={[styles.endingPlayNextText, isFocused && styles.textFocused]}>
                    Riproduci Ora
                  </Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={() => setEndingBannerDismissed(true)}
              style={styles.endingDismissBtn}
            >
              {({ isFocused }) => (
                <View style={styles.actionInner}>
                  <X size={18} color={isFocused ? '#FFFFFF' : '#A0A0A0'} />
                  <Text style={[styles.endingDismissText, isFocused && styles.textFocused]}>
                    Rimani qui (Post-credits)
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </View>
      )}

      {/* 9. Video End 10-Second Auto Countdown */}
      {autoCountdown !== null && nextEpisode && (
        <View style={styles.countdownModal}>
          <Sparkle size={48} color="#E50914" weight="duotone" />
          <Text style={styles.countdownTitle}>Episodio Completato</Text>
          <Text style={styles.countdownSubtitle}>
            Prossimo episodio (Ep. {nextEpisode.number}) tra {autoCountdown} secondi...
          </Text>

          <SpatialNavigationView direction="horizontal" style={styles.countdownActions}>
            <TVFocusable
              autoFocus
              onSelect={() => {
                if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
                handleSwitchEpisode(nextEpisode);
              }}
              style={styles.countdownPrimaryBtn}
            >
              {({ isFocused }) => (
                <View style={styles.actionInner}>
                  <Play size={20} color="#FFFFFF" weight="fill" />
                  <Text style={[styles.countdownBtnText, isFocused && styles.textFocused]}>
                    Riproduci Subito
                  </Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={() => {
                if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
                setAutoCountdown(null);
                setPaused(true);
              }}
              style={styles.countdownSecondaryBtn}
            >
              {({ isFocused }) => (
                <View style={styles.actionInner}>
                  <X size={20} color="#FFFFFF" />
                  <Text style={[styles.countdownBtnText, isFocused && styles.textFocused]}>
                    Annulla
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </View>
      )}

      {/* 10. Episodes Drawer Overlay (D-Pad Giù) */}
      {activeOverlay === 'episodesDrawer' && (
        <View style={styles.drawerOverlay}>
          <LinearGradient
            colors={['transparent', 'rgba(0, 0, 0, 0.85)', '#000000']}
            style={styles.drawerInner}
          >
            <View style={styles.drawerHeader}>
              <View style={styles.drawerTitleRow}>
                <ListBullets size={26} color="#E50914" weight="bold" />
                <Text style={styles.drawerTitle}>
                  Episodi • {animeDetail?.title || 'Anime'}
                </Text>
              </View>

              <TVFocusable onSelect={() => setActiveOverlay('none')} style={styles.drawerCloseBtn}>
                {() => (
                  <View style={styles.actionInner}>
                    <X size={20} color="#FFFFFF" />
                    <Text style={styles.drawerCloseText}>Chiudi</Text>
                  </View>
                )}
              </TVFocusable>
            </View>

            <SpatialNavigationScrollView
              horizontal
              offsetFromStart={30}
              contentContainerStyle={styles.drawerEpisodesStrip}
            >
              {detailEpisodes.map((ep) => {
                const isCurrent = ep.number === currentEpisodeNumber;
                const progress = animeSlug
                  ? AppStorage.getWatchProgress(animeSlug, ep.number)
                  : undefined;
                const isWatched = progress?.isCompleted;

                return (
                  <TVFocusable
                    key={ep.id || String(ep.number)}
                    autoFocus={isCurrent}
                    onSelect={() => handleSwitchEpisode(ep)}
                    style={[styles.drawerEpCard, isCurrent && styles.drawerEpCardActive]}
                  >
                    {({ isFocused }) => (
                      <View style={[styles.drawerEpInner, isFocused && styles.drawerEpInnerFocused]}>
                        {ep.thumbnail ? (
                          <Image
                            source={{ uri: ep.thumbnail }}
                            style={styles.drawerEpImage}
                            contentFit="cover"
                          />
                        ) : (
                          <View style={styles.drawerEpFallback}>
                            <TelevisionSimple size={32} color="#444444" />
                          </View>
                        )}

                        {isWatched && (
                          <View style={styles.watchedBadge}>
                            <CheckCircle size={14} color="#10B981" weight="fill" />
                          </View>
                        )}

                        <LinearGradient
                          colors={['transparent', 'rgba(0,0,0,0.95)']}
                          style={styles.drawerEpOverlay}
                        >
                          <Text style={styles.drawerEpNumber}>Episodio {ep.number}</Text>
                          {isCurrent && (
                            <Text style={styles.drawerEpCurrentText}>In riproduzione</Text>
                          )}
                        </LinearGradient>
                      </View>
                    )}
                  </TVFocusable>
                );
              })}
            </SpatialNavigationScrollView>
          </LinearGradient>
        </View>
      )}

      {/* 11. Quick Controls & Settings Overlay (D-Pad Su) */}
      {activeOverlay === 'quickControls' && (
        <View style={styles.quickControlsOverlay}>
          <LinearGradient
            colors={['#000000', 'rgba(0, 0, 0, 0.92)', 'transparent']}
            style={styles.quickControlsInner}
          >
            <View style={styles.quickControlsHeader}>
              <View style={styles.drawerTitleRow}>
                <Sliders size={26} color="#E50914" weight="bold" />
                <Text style={styles.drawerTitle}>Controlli Rapidi & Qualità Stream</Text>
              </View>

              <TVFocusable onSelect={() => setActiveOverlay('none')} style={styles.drawerCloseBtn}>
                {() => (
                  <View style={styles.actionInner}>
                    <X size={20} color="#FFFFFF" />
                    <Text style={styles.drawerCloseText}>Chiudi</Text>
                  </View>
                )}
              </TVFocusable>
            </View>

            <View style={styles.quickControlsBody}>
              {/* Skip ending quick button */}
              <View style={styles.quickSection}>
                <Text style={styles.quickSectionLabel}>SALTA SIGLA</Text>
                <SpatialNavigationView direction="horizontal" style={styles.quickRow}>
                  <TVFocusable autoFocus onSelect={handleSkipEnding} style={styles.quickActionBtn}>
                    {({ isFocused }) => (
                      <View style={styles.actionInner}>
                        <FastForward size={20} color={isFocused ? '#FFFFFF' : '#E50914'} weight="bold" />
                        <Text style={[styles.quickBtnText, isFocused && styles.textFocused]}>
                          Salta Ending Anime (+85s)
                        </Text>
                      </View>
                    )}
                  </TVFocusable>

                  {prevEpisode && (
                    <TVFocusable
                      onSelect={() => handleSwitchEpisode(prevEpisode)}
                      style={styles.quickActionBtn}
                    >
                      {({ isFocused }) => (
                        <View style={styles.actionInner}>
                          <Rewind size={20} color="#FFFFFF" />
                          <Text style={[styles.quickBtnText, isFocused && styles.textFocused]}>
                            Episodio Precedente ({prevEpisode.number})
                          </Text>
                        </View>
                      )}
                    </TVFocusable>
                  )}

                  {nextEpisode && (
                    <TVFocusable
                      onSelect={() => handleSwitchEpisode(nextEpisode)}
                      style={styles.quickActionBtn}
                    >
                      {({ isFocused }) => (
                        <View style={styles.actionInner}>
                          <FastForward size={20} color="#FFFFFF" />
                          <Text style={[styles.quickBtnText, isFocused && styles.textFocused]}>
                            Episodio Successivo ({nextEpisode.number})
                          </Text>
                        </View>
                      )}
                    </TVFocusable>
                  )}
                </SpatialNavigationView>
              </View>

              {/* Server selector */}
              {detailServers.length > 0 && (
                <View style={styles.quickSection}>
                  <Text style={styles.quickSectionLabel}>SERVER VIDEO DISPONIBILI</Text>
                  <SpatialNavigationView direction="horizontal" style={styles.quickRow}>
                    {detailServers.map((server) => {
                      const isSelected = activeServerId === server.id;
                      return (
                        <TVFocusable
                          key={server.id}
                          onSelect={() => handleSelectServer(server)}
                          style={[styles.quickServerBtn, isSelected && styles.quickServerBtnActive]}
                        >
                          {({ isFocused }) => (
                            <View style={styles.actionInner}>
                              <TelevisionSimple
                                size={18}
                                color={isSelected ? '#E50914' : isFocused ? '#FFFFFF' : '#888888'}
                              />
                              <Text
                                style={[
                                  styles.quickBtnText,
                                  isSelected && styles.quickServerTextActive,
                                  isFocused && styles.textFocused,
                                ]}
                              >
                                {server.name} {isSelected ? '(Attivo)' : ''}
                              </Text>
                            </View>
                          )}
                        </TVFocusable>
                      );
                    })}
                  </SpatialNavigationView>
                </View>
              )}

              {/* Qualities selector if HLS has parsed qualities */}
              {videoSource?.qualities && videoSource.qualities.length > 0 && (
                <View style={styles.quickSection}>
                  <Text style={styles.quickSectionLabel}>QUALITÀ STREAM HLS</Text>
                  <SpatialNavigationView direction="horizontal" style={styles.quickRow}>
                    {videoSource.qualities.map((q) => {
                      const isSelected = selectedQualityUrl === q.url;
                      return (
                        <TVFocusable
                          key={q.quality}
                          onSelect={() => handleSelectQuality(q)}
                          style={[styles.quickQualityBtn, isSelected && styles.quickServerBtnActive]}
                        >
                          {({ isFocused }) => (
                            <View style={styles.actionInner}>
                              <FilmSlate
                                size={18}
                                color={isSelected ? '#E50914' : isFocused ? '#FFFFFF' : '#888888'}
                              />
                              <Text
                                style={[
                                  styles.quickBtnText,
                                  isSelected && styles.quickServerTextActive,
                                  isFocused && styles.textFocused,
                                ]}
                              >
                                {q.quality}
                              </Text>
                            </View>
                          )}
                        </TVFocusable>
                      );
                    })}
                  </SpatialNavigationView>
                </View>
              )}
            </View>
          </LinearGradient>
        </View>
      )}
    </TVScreen>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  bufferingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    gap: theme.spacing.md,
    zIndex: 20,
  },
  bufferingText: {
    color: '#FFFFFF',
    fontSize: theme.typography.body.fontSize,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    padding: theme.spacing.xxl,
    gap: theme.spacing.md,
    zIndex: 50,
  },
  errorTitle: {
    color: '#EF4444',
    fontSize: theme.typography.title.fontSize,
    fontWeight: 'bold',
  },
  errorSubtitle: {
    color: '#A0A0A0',
    fontSize: theme.typography.body.fontSize,
    textAlign: 'center',
    maxWidth: 600,
  },
  errorActionsRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginTop: theme.spacing.lg,
  },
  overlayActionButton: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
  },
  centerPlayPausePop: {
    position: 'absolute',
    alignSelf: 'center',
    top: '40%',
    zIndex: 25,
  },
  centerPopCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekBadgeContainer: {
    position: 'absolute',
    alignSelf: 'center',
    top: '40%',
    zIndex: 30,
  },
  seekBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderWidth: 2,
    borderColor: '#E50914',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.lg,
  },
  seekBadgeText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
  },
  resumeToast: {
    position: 'absolute',
    top: 30,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(16, 185, 129, 0.9)',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    zIndex: 40,
  },
  resumeToastText: {
    color: '#FFFFFF',
    fontSize: theme.typography.body.fontSize,
    fontWeight: 'bold',
  },
  topHeaderGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 120,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingTop: theme.spacing.xl,
    zIndex: 35,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.lg,
  },
  backButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  titlesBox: {
    maxWidth: 600,
  },
  animeTitleText: {
    color: '#FFFFFF',
    fontSize: theme.typography.title.fontSize,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  episodeSubtitleText: {
    color: '#B0B0B0',
    fontSize: theme.typography.body.fontSize,
    marginTop: 2,
  },
  skipEndingTopBtn: {
    backgroundColor: 'rgba(229, 9, 20, 0.85)',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  skipEndingText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  bottomTimelineGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingBottom: theme.spacing.xl,
    paddingTop: theme.spacing.xxl,
    zIndex: 35,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  timeLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    minWidth: 60,
    textAlign: 'center',
  },
  trackBackground: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    overflow: 'hidden',
  },
  trackFilled: {
    height: '100%',
    backgroundColor: '#E50914',
  },
  dpadHintsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xl,
  },
  hintItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  keyBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  keyText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  hintText: {
    color: '#B0B0B0',
    fontSize: 13,
    fontWeight: '500',
  },
  hintFocusableButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  smartEndingBanner: {
    position: 'absolute',
    bottom: 90,
    right: 60,
    backgroundColor: 'rgba(15, 15, 15, 0.95)',
    borderColor: '#E50914',
    borderWidth: 1.5,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    zIndex: 45,
    maxWidth: 420,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
  },
  endingBannerHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  endingBannerTexts: {
    flex: 1,
  },
  endingBannerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  endingBannerSubtitle: {
    color: '#A0A0A0',
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  endingBannerActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    justifyContent: 'flex-end',
  },
  endingPlayNextBtn: {
    backgroundColor: '#E50914',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  endingPlayNextText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  endingDismissBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  endingDismissText: {
    color: '#B0B0B0',
    fontSize: 12,
    fontWeight: '600',
  },
  countdownModal: {
    position: 'absolute',
    alignSelf: 'center',
    top: '32%',
    backgroundColor: 'rgba(10, 10, 10, 0.96)',
    borderColor: '#E50914',
    borderWidth: 2,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.xxl,
    alignItems: 'center',
    gap: theme.spacing.md,
    zIndex: 60,
    minWidth: 460,
  },
  countdownTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: 'bold',
  },
  countdownSubtitle: {
    color: '#B0B0B0',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  countdownActions: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  countdownPrimaryBtn: {
    backgroundColor: '#E50914',
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
  },
  countdownSecondaryBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
  },
  countdownBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  drawerOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    zIndex: 50,
  },
  drawerInner: {
    height: 290,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.screenHorizontal,
    marginBottom: theme.spacing.md,
  },
  drawerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  drawerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  drawerCloseBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
  },
  drawerCloseText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  drawerEpisodesStrip: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    gap: theme.spacing.md,
  },
  drawerEpCard: {
    width: 220,
    height: 145,
    borderRadius: theme.radius.md,
  },
  drawerEpCardActive: {
    borderColor: '#E50914',
    borderWidth: 2,
  },
  drawerEpInner: {
    flex: 1,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    backgroundColor: '#181818',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  drawerEpInnerFocused: {
    borderColor: theme.colors.focusRing,
  },
  drawerEpImage: {
    width: '100%',
    height: '100%',
  },
  drawerEpFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1C1C1C',
  },
  watchedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 10,
    padding: 3,
    zIndex: 5,
  },
  drawerEpOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '60%',
    justifyContent: 'flex-end',
    padding: theme.spacing.sm,
  },
  drawerEpNumber: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  drawerEpCurrentText: {
    color: '#E50914',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  quickControlsOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-start',
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    zIndex: 50,
  },
  quickControlsInner: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
  },
  quickControlsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
  },
  quickControlsBody: {
    gap: theme.spacing.lg,
  },
  quickSection: {
    gap: theme.spacing.xs,
  },
  quickSectionLabel: {
    color: '#888888',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.8,
  },
  quickRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  quickActionBtn: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
  },
  quickServerBtn: {
    backgroundColor: theme.colors.card,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
  },
  quickServerBtnActive: {
    borderColor: '#E50914',
    borderWidth: 2,
  },
  quickServerTextActive: {
    color: '#E50914',
    fontWeight: 'bold',
  },
  quickQualityBtn: {
    backgroundColor: theme.colors.card,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
  },
  quickBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  actionInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  textFocused: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
}));
