import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  DeviceEventEmitter,
  Platform,
  AppState,
} from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import Video, {
  type VideoRef,
  type OnLoadData,
  type OnProgressData,
  type OnSeekData,
  type OnVideoErrorData,
  type OnBufferData,
  type OnPlaybackStateChangedData,
  SelectedTrackType,
} from 'react-native-video';
import {
  useSharedValue,
  useFrameCallback,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { useQueryClient } from '@tanstack/react-query';
import { TVScreen, TVButton } from '@/components';
import {
  useAnimeDetail,
  useEpisodeVideo,
  useAnimeEpisodeMetadata,
  useAniListMedia,
  useAniSkipTimes,
  computeAniSkipOverlayState,
  isEndingSkipType,
  animeQueryKeys,
  AppStorage,
  SyncManager,
  MalSyncService,
  extractSlugFromUrl,
  getMappedMalIdForAnime,
  recordAnimeMalMapping,
  sanitizeTitleForSearch,
  createMediaSessionController,
  isMediaSessionSupported,
  subscribeMediaSessionActions,
  subscribeMediaSessionAudioDuck,
  HARDWARE_KEYBOARD_EVENT,
  normalizeHardwareKeyName,
  usePointerDevice,
  hasExceededDragThreshold,
  isMousePointerEvent,
  isPrimaryMouseClick,
  type HardwareKeyboardEventPayload,
  type MediaSessionActionEvent,
  type AniSkipSettings,
} from '@/services';
import type { Episode, VideoServer, EpisodeMetadata, AniSkipResult } from '@/types';
import { formatTime, resolveBestStreamUrl } from './helpers';
import {
  SCRUB_ADVANCE_STOP_MS,
  SCRUB_FINE_STEP_SECONDS,
  SCRUB_HOLD_TRIGGER_MS,
  SCRUB_LIVE_SEEK_THROTTLE_MS,
  SCRUB_REHOLD_TRIGGER_MS,
  SCRUB_TAP_DISAMBIGUATION_MS,
  type RawHorizontalKeyState,
  type TapStreakState,
  applyFineScrubStep,
  clampScrubTime,
  classifyAndNormalizeHorizontalHWKey,
  computeScrubSpeedPerSecond,
  createRawHorizontalKeyState,
  evaluateBurstTapStreak,
  isSyntheticRepeatPress,
  resetRawHorizontalKeyState,
  resolveInitialScrubTime,
  shouldCommitSeekAfterPreview,
  shouldIssueLivePreviewSeek,
  shouldPromoteBurstOnPressDown,
} from './scrub-state';
import { styles } from './player.styles';
import {
  resolvePlayingChangeState,
  resolveStatusChangeState,
  syncPlayerSnapshot,
  evaluatePlaybackStall,
  resolvePauseTransitionState,
  shouldSwallowSelectForManualReload,
  resolveMediaSessionPlaybackStatus,
  type PlayerStatusLike,
} from './playback-state';
import {
  PlayerOSDControls,
  PlayerEpisodesDrawer,
  PlayerQuickControls,
  PlayerEndingModal,
  PlayerErrorOverlay,
  PlayerSkipPrompt,
  PlayerTimelineScrubber,
  getAutoSkipToast,
} from './components';

type ProgressSavePayload = Parameters<typeof AppStorage.saveWatchProgress>[0] & {
  currentTime: number;
  duration: number;
};

function hasCrossedCompletionThreshold(currentTime: number, duration: number): boolean {
  if (duration <= 0 || currentTime <= 0) return false;
  const endingThreshold = AppStorage.getEndingThreshold() ?? 90;
  return (
    currentTime / duration >= 0.9 ||
    (endingThreshold > 0 &&
      duration - currentTime <= endingThreshold &&
      currentTime > 30)
  );
}

function saveWatchProgressAndSync(
  payload: ProgressSavePayload,
  immediate = false,
  pureMalId?: number | null,
) {
  const saved = AppStorage.saveWatchProgress(payload);
  if (saved && SyncManager.isConnected()) {
    void SyncManager.recordPlaybackProgress(
      {
        ...payload,
        currentTime: saved.currentTime,
        duration: saved.duration,
        isCompleted: saved.isCompleted,
      },
      immediate,
    );
  }
  const crossedCompletionThreshold = hasCrossedCompletionThreshold(
    payload.currentTime,
    payload.duration,
  );
  const completedForMal =
    crossedCompletionThreshold &&
    (saved?.isCompleted === true || !AppStorage.isHistoryEnabled());
  if (completedForMal) {
    const resolvedMalId =
      typeof pureMalId === 'number' && Number.isFinite(pureMalId) && pureMalId > 0
        ? Math.floor(pureMalId)
        : getMappedMalIdForAnime(payload.animeId);
    if (resolvedMalId && resolvedMalId > 0) {
      void MalSyncService.enqueueOrAutoSyncEpisode({
        animeId: payload.animeId,
        malId: resolvedMalId,
        episodeNumber: saved?.episodeNumber ?? payload.episodeNumber,
        title: payload.animeTitle,
        totalEpisodes: payload.totalEpisodes,
        isOngoingSeries: payload.isOngoing,
      }).catch(() => {});
    }
  }
  return saved;
}

export const PlayerScreen: React.FC = () => {
  const router = useRouter();
  const { theme, rt } = useUnistyles();
  void rt.themeName;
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
  const [activeServerId, setActiveServerId] = useState<string>(
    () => params.serverId || (animeSlug ? AppStorage.getWatchProgress(animeSlug, initialEpisodeNumber)?.serverId : undefined) || '9'
  );
  const [selectedAudioTrackIndex, setSelectedAudioTrackIndex] = useState<number | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);

  const [paused, setPaused] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isBuffering, setIsBuffering] = useState<boolean>(true);
  const [showManualReload, setShowManualReload] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [hasEnded, setHasEnded] = useState<boolean>(false);
  const [isAudioDucked, setIsAudioDucked] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // OSD & Overlays State
  const [osdVisible, setOsdVisible] = useState<boolean>(false);
  const [activeOverlay, setActiveOverlay] = useState<'none' | 'episodesDrawer' | 'quickControls'>('none');
  const [isDrawerPrewarmed, setIsDrawerPrewarmed] = useState<boolean>(false);
  const [drawerFocusedEpisode, setDrawerFocusedEpisode] = useState<Episode | null>(null);
  const [seekAccumulator, setSeekAccumulator] = useState<number>(0);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [isPreviewSeeking, setIsPreviewSeeking] = useState<boolean>(false);
  const [scrubInitialState, setScrubInitialState] = useState<{
    targetTime: number;
    deltaSeconds: number;
    direction: -1 | 1;
  }>({ targetTime: 0, deltaSeconds: 0, direction: 1 });
  const [resumeNotice, setResumeNotice] = useState<string | null>(null);

  // Ending Management State
  const [endingBannerDismissed, setEndingBannerDismissed] = useState<boolean>(false);
  const [autoCountdown, setAutoCountdown] = useState<number | null>(null);

  // Animated values for central Play/Pause badge
  const playPauseScale = useSharedValue(0);
  const playPauseOpacity = useSharedValue(0);

  // Reanimated 60fps UI-thread Scrubbing SharedValues
  const scrubActive = useSharedValue(false);
  const scrubAdvancing = useSharedValue(false);
  const scrubCurrentTime = useSharedValue(0);
  const scrubStartTime = useSharedValue(0);
  const scrubElapsedMs = useSharedValue(0);
  const scrubDuration = useSharedValue(0);
  const scrubDirection = useSharedValue<-1 | 1>(1);
  const scrubTimeEpochSV = useSharedValue(0);
  const scrubUiAdvancedSV = useSharedValue(false);

  // Refs
  const { deviceTypeRef, setDeviceType } = usePointerDevice();
  const videoRef = useRef<VideoRef>(null);
  const osdTimerRef = useRef<NodeJS.Timeout | null>(null);
  const videoPointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const lastPointerMoveAtRef = useRef<number>(0);
  const prewarmTimerRef = useRef<NodeJS.Timeout | null>(null);
  const seekAccumulatorRef = useRef<number>(0);
  const seekCommitTimerRef = useRef<NodeJS.Timeout | null>(null);
  const holdDetectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reholdDetectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tapDisambiguationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advancingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrubLiveSeekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrubSeekSettledTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heldDirectionRef = useRef<-1 | 1 | null>(null);
  const isScrubbingRef = useRef<boolean>(false);
  const isScrubAdvancingRef = useRef<boolean>(false);
  const scrubDirectionRef = useRef<-1 | 1>(1);
  const scrubOriginTimeRef = useRef<number>(0);
  const lastPreviewSeekAtRef = useRef<number>(0);
  const lastPreviewSeekTargetRef = useRef<number | null>(null);
  const didLivePreviewSeekRef = useRef<boolean>(false);
  const scrubMirrorTimeRef = useRef<number>(0);
  const scrubTimeEpochRef = useRef<number>(0);
  const scrubConfirmedEpochRef = useRef<number>(0);
  const scrubDidAdvanceInEpochRef = useRef<boolean>(false);
  const isSyntheticBurstScrubRef = useRef<boolean>(false);
  const lastTapUpRef = useRef<{ dir: -1 | 1; timestamp: number } | null>(null);
  const tapStreakRef = useRef<TapStreakState>({ dir: null, count: 0, lastTimestamp: 0 });
  const lastSavedTimeRef = useRef<number>(0);
  const hasResumedRef = useRef<boolean>(false);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const playPauseTimerRef = useRef<NodeJS.Timeout | null>(null);
  const noticeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const activeDownKeysRef = useRef<Set<string>>(new Set());
  const rawHorizontalKeyStateRef = useRef<RawHorizontalKeyState>(
    createRawHorizontalKeyState(),
  );

  // Playback State Watchdog Refs
  const playerPlayingRef = useRef<boolean>(false);
  const playerStatusRef = useRef<PlayerStatusLike>('loading');
  const userWantsPlaybackRef = useRef<boolean>(true);
  const hasEndedRef = useRef<boolean>(false);
  const pausedRef = useRef<boolean>(false);
  const isBufferingRef = useRef<boolean>(true);
  const showManualReloadRef = useRef<boolean>(false);
  const lastAdvanceTimeRef = useRef<number>(0);
  const lastAdvanceTimestampRef = useRef<number>(0);
  const softKickAttemptedRef = useRef<boolean>(false);
  const stallReloadAttemptsRef = useRef<number>(0);
  const pendingResumePositionRef = useRef<number | null>(null);
  const resumeSeekGuardRef = useRef<{ target: number; expiresAt: number } | null>(null);
  const pendingPauseConfirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressNextSelectPauseRef = useRef<boolean>(false);

  const clearPendingPauseConfirm = useCallback(() => {
    if (pendingPauseConfirmTimerRef.current) {
      clearTimeout(pendingPauseConfirmTimerRef.current);
      pendingPauseConfirmTimerRef.current = null;
    }
  }, []);

  const setBufferingState = useCallback((next: boolean) => {
    isBufferingRef.current = next;
    setIsBuffering(next);
  }, []);

  const setManualReloadVisible = useCallback((next: boolean) => {
    showManualReloadRef.current = next;
    setShowManualReload(next);
  }, []);

  const animeSlugRef = useRef(animeSlug);
  const currentTimeRef = useRef(currentTime);
  const bufferedTimeRef = useRef<number>(0);
  const durationRef = useRef(duration);
  const currentEpisodeNumberRef = useRef(currentEpisodeNumber);
  const activeOverlayRef = useRef(activeOverlay);
  const osdVisibleRef = useRef(osdVisible);
  const playbackRateRef = useRef(playbackRate);
  const currentEpisodeRef = useRef<Episode | undefined>(undefined);
  const activeServerIdRef = useRef(activeServerId);
  const detailEpisodesRef = useRef<Episode[]>([]);
  const nextEpisodeRef = useRef<Episode | null>(null);
  const prevEpisodeRef = useRef<Episode | null>(null);
  const hasErrorRef = useRef<boolean>(false);
  const isResolvingVideoRef = useRef<boolean>(false);
  const isNativeMediaSessionSupported = useMemo(() => isMediaSessionSupported(), []);
  const mediaSessionController = useMemo(() => createMediaSessionController(), []);

  useEffect(() => {
    animeSlugRef.current = animeSlug;
  }, [animeSlug]);

  useEffect(() => {
    isBufferingRef.current = isBuffering;
  }, [isBuffering]);

  useEffect(() => {
    showManualReloadRef.current = showManualReload;
  }, [showManualReload]);

  useEffect(() => {
    pausedRef.current = paused;
    userWantsPlaybackRef.current = !paused && !hasEndedRef.current;
    if (paused) {
      clearPendingPauseConfirm();
    } else if (!hasEndedRef.current) {
      lastAdvanceTimestampRef.current = Date.now();
    }
  }, [paused, clearPendingPauseConfirm]);

  useEffect(() => {
    activeServerIdRef.current = activeServerId;
  }, [activeServerId]);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    durationRef.current = duration;
    scrubDuration.set(duration);
  }, [duration, scrubDuration]);

  const handleScrubFrame = useCallback(
    (frameInfo: { timeSincePreviousFrame: number | null }) => {
      'worklet';
      if (!scrubActive.get() || !scrubAdvancing.get()) return;
      const dur = scrubDuration.get();
      if (dur <= 0) return;
      const dtMs =
        frameInfo.timeSincePreviousFrame === null
          ? 16.67
          : Math.min(Math.max(frameInfo.timeSincePreviousFrame, 0), 50);
      const nextElapsed = scrubElapsedMs.get() + dtMs;
      scrubElapsedMs.set(nextElapsed);
      const speed = computeScrubSpeedPerSecond(nextElapsed, dur);
      const dir = scrubDirection.get();
      const delta = dir * speed * (dtMs / 1000);
      const nextTime = clampScrubTime(scrubCurrentTime.get() + delta, dur);
      scrubCurrentTime.set(nextTime);
      scrubUiAdvancedSV.set(true);
    },
    [
      scrubActive,
      scrubAdvancing,
      scrubDuration,
      scrubElapsedMs,
      scrubDirection,
      scrubCurrentTime,
      scrubUiAdvancedSV,
    ],
  );

  const scrubFrameCallback = useFrameCallback(handleScrubFrame, false);

  useEffect(() => {
    scrubFrameCallback.setActive(isScrubbing);
  }, [isScrubbing, scrubFrameCallback]);

  useEffect(() => {
    currentEpisodeNumberRef.current = currentEpisodeNumber;
  }, [currentEpisodeNumber]);

  useEffect(() => {
    activeOverlayRef.current = activeOverlay;
  }, [activeOverlay]);

  useEffect(() => {
    osdVisibleRef.current = osdVisible;
  }, [osdVisible]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  // 1. Fetch Anime Detail (episodes list, title, servers)
  const {
    data: animeDetail,
    isLoading: isDetailLoading,
    isFetching: isDetailFetching,
    refetch: refetchDetail,
  } = useAnimeDetail(animeSlug);

  const animeDetailRef = useRef(animeDetail);
  // Strict pure MyAnimeList ID (ONLY animeDetail.malId, never aniListMedia.idMal fallback)
  const pureMalIdRef = useRef<number | null>(null);
  useEffect(() => {
    pureMalIdRef.current = null;
  }, [animeSlug]);
  useEffect(() => {
    animeDetailRef.current = animeDetail;
    const normalizedSlug = extractSlugFromUrl(animeSlug) || animeSlug;
    const detailMatchesSlug =
      Boolean(animeDetail) &&
      (animeDetail?.id === animeSlug ||
        animeDetail?.id === normalizedSlug ||
        extractSlugFromUrl(animeDetail?.id) === normalizedSlug);
    if (
      detailMatchesSlug &&
      animeDetail &&
      typeof animeDetail.malId === 'number' &&
      Number.isFinite(animeDetail.malId) &&
      animeDetail.malId > 0
    ) {
      const resolvedMalId = Math.floor(animeDetail.malId);
      pureMalIdRef.current = resolvedMalId;
      recordAnimeMalMapping(animeDetail);

      // If the current episode already crossed completion before animeDetail finished loading,
      // trigger MAL auto-sync immediately now that pureMalIdRef is available.
      const completedNow =
        hasEndedRef.current ||
        hasCrossedCompletionThreshold(currentTimeRef.current, durationRef.current);
      if (animeSlug && completedNow) {
        const statusLower = animeDetail.status?.toLowerCase() || '';
        const isOngoing =
          String(animeDetail.totalEpisodes ?? '').includes('?') ||
          statusLower.includes('ongoing') ||
          statusLower.includes('in corso');
        void MalSyncService.enqueueOrAutoSyncEpisode({
          animeId: animeSlug,
          malId: resolvedMalId,
          episodeNumber: currentEpisodeNumberRef.current,
          title: animeDetail.title || undefined,
          totalEpisodes: animeDetail.totalEpisodes,
          isOngoingSeries: isOngoing,
        }).catch(() => {});
      }
    } else {
      pureMalIdRef.current = null;
    }
  }, [animeDetail, animeSlug]);

  const storedProgress = useMemo(() => {
    return animeSlug ? AppStorage.getWatchProgress(animeSlug, currentEpisodeNumber) : undefined;
  }, [animeSlug, currentEpisodeNumber]);

  const displayAnimeTitle = useMemo(() => {
    return params.title || animeDetail?.title || storedProgress?.animeTitle || 'KuroTV Player';
  }, [params.title, animeDetail?.title, storedProgress?.animeTitle]);

  const displayAnimeTitleRef = useRef(displayAnimeTitle);
  useEffect(() => {
    displayAnimeTitleRef.current = displayAnimeTitle;
  }, [displayAnimeTitle]);

  const flushRefProgressToStorageAndSync = useCallback((markCurrentCompleted = false) => {
    const slug = animeSlugRef.current;
    if (!slug || durationRef.current <= 0) return;
    if (!markCurrentCompleted && currentTimeRef.current <= 0) return;
    const eps = detailEpisodesRef.current;
    const epNum = currentEpisodeNumberRef.current;
    const nextEpForSaved =
      eps.find((e) => e.number === epNum + 1) ||
      eps.find((e) => e.number > epNum) ||
      null;
    const statusLower = animeDetailRef.current?.status?.toLowerCase() || '';
    const isOngoing =
      String(animeDetailRef.current?.totalEpisodes ?? '').includes('?') ||
      statusLower.includes('ongoing') ||
      statusLower.includes('in corso');
    const effectiveCurrentTime = markCurrentCompleted
      ? durationRef.current
      : currentTimeRef.current;
    saveWatchProgressAndSync(
      {
        animeId: slug,
        animeTitle: animeDetailRef.current?.title || displayAnimeTitleRef.current || 'Anime',
        thumbnail: currentEpisodeRef.current?.thumbnail || animeDetailRef.current?.thumbnail || '',
        episodeId: currentEpisodeRef.current?.id || '',
        episodeNumber: epNum,
        totalEpisodes: animeDetailRef.current?.totalEpisodes ?? (eps.length > 0 ? eps.length : undefined),
        isOngoing,
        nextEpisode: nextEpForSaved
          ? {
              id: nextEpForSaved.id,
              number: nextEpForSaved.number,
              dataId: nextEpForSaved.dataId,
            }
          : undefined,
        currentTime: effectiveCurrentTime,
        duration: durationRef.current,
        dataId: currentEpisodeRef.current?.dataId,
        serverId: activeServerIdRef.current,
      },
      true,
      pureMalIdRef.current,
    );
  }, []);

  const applyPausedState = useCallback(
    (nextPaused: boolean) => {
      const wasPaused = pausedRef.current;
      const transition = resolvePauseTransitionState({
        paused: nextPaused,
        hasEnded: hasEndedRef.current,
      });
      pausedRef.current = transition.paused;
      userWantsPlaybackRef.current = transition.userWantsPlayback;
      if (transition.shouldResetSoftKick) {
        softKickAttemptedRef.current = false;
      }
      setBufferingState(transition.isBuffering);
      setManualReloadVisible(transition.showManualReload);
      if (transition.paused) {
        clearPendingPauseConfirm();
        if (!wasPaused) {
          flushRefProgressToStorageAndSync();
        }
      } else if (transition.shouldResetAdvanceTimestamp) {
        lastAdvanceTimestampRef.current = Date.now();
      }
      setPaused(transition.paused);
    },
    [
      clearPendingPauseConfirm,
      flushRefProgressToStorageAndSync,
      setBufferingState,
      setManualReloadVisible,
    ],
  );

  const togglePaused = useCallback(() => {
    applyPausedState(!pausedRef.current);
  }, [applyPausedState]);

  // AniList Media (to get idMal fallback if animeDetail.malId is missing)
  const { data: aniListMedia } = useAniListMedia(
    animeDetail?.anilistId,
    displayAnimeTitle,
  );

  const effectiveMalId = useMemo(() => {
    if (animeDetail?.malId && animeDetail.malId > 0) return animeDetail.malId;
    if (aniListMedia?.idMal && aniListMedia.idMal > 0) return aniListMedia.idMal;
    return null;
  }, [animeDetail?.malId, aniListMedia?.idMal]);

  // AniSkip Configuration & Queries (reactive on focus & storage updates)
  const [aniSkipSettings, setAniSkipSettings] = useState<AniSkipSettings>(() =>
    AppStorage.getAniSkipSettings(),
  );
  const aniSkipSettingsRef = useRef<AniSkipSettings>(aniSkipSettings);

  useFocusEffect(
    useCallback(() => {
      setAniSkipSettings(AppStorage.getAniSkipSettings());
    }, []),
  );

  useEffect(() => {
    return AppStorage.addStorageListener(() => {
      setAniSkipSettings(AppStorage.getAniSkipSettings());
    });
  }, []);

  useEffect(() => {
    aniSkipSettingsRef.current = aniSkipSettings;
  }, [aniSkipSettings]);

  const isEpisodeNumberValid =
    currentEpisodeNumber !== undefined &&
    currentEpisodeNumber !== null &&
    Number.isFinite(currentEpisodeNumber) &&
    currentEpisodeNumber >= 0;

  const { data: aniSkipResults = [] } = useAniSkipTimes({
    malId: effectiveMalId,
    episodeNumber: currentEpisodeNumber,
    enabled:
      aniSkipSettings.mode !== 'disabled' &&
      Boolean(effectiveMalId && effectiveMalId > 0 && isEpisodeNumberValid),
  });

  const aniSkipResultsRef = useRef<AniSkipResult[]>(aniSkipResults);
  useEffect(() => {
    aniSkipResultsRef.current = aniSkipResults;
  }, [aniSkipResults]);

  const eligibleSkipTimes = useMemo(() => {
    if (aniSkipSettings.mode === 'disabled') return [];
    return aniSkipResults.filter((item) => {
      const t = item.skipType;
      if ((t === 'op' || t === 'mixed-op') && !aniSkipSettings.enableOpening) return false;
      if ((t === 'ed' || t === 'mixed-ed') && !aniSkipSettings.enableEnding) return false;
      if (t === 'recap' && !aniSkipSettings.enableRecap) return false;
      return true;
    });
  }, [aniSkipResults, aniSkipSettings]);

  const [skippedIntervalIds, setSkippedIntervalIds] = useState<Set<string>>(new Set());
  const skippedIntervalIdsRef = useRef<Set<string>>(new Set());
  const autoSkippedIntervalIdsRef = useRef<Set<string>>(new Set());

  const titleFontSize = useMemo(() => {
    const len = displayAnimeTitle.length;
    if (len > 70) return 14;
    if (len > 55) return 15;
    if (len > 40) return 17;
    if (len > 30) return 18;
    return 20;
  }, [displayAnimeTitle]);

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
    if (found) {
      if (!found.dataId && (params.dataId || storedProgress?.dataId)) {
        return {
          ...found,
          dataId: params.dataId || storedProgress?.dataId,
        };
      }
      return found;
    }
    return {
      id: params.episodeId || '',
      number: currentEpisodeNumber,
      dataId: params.dataId || storedProgress?.dataId,
    } as Episode;
  }, [detailEpisodes, currentEpisodeNumber, params.episodeId, params.dataId, storedProgress?.dataId]);
 
  useEffect(() => {
    currentEpisodeRef.current = currentEpisode;
  }, [currentEpisode]);

  // Next and Previous Episodes
  const nextEpisode = useMemo(() => {
    return detailEpisodes.find((e) => e.number === currentEpisodeNumber + 1) || null;
  }, [detailEpisodes, currentEpisodeNumber]);

  const prevEpisode = useMemo(() => {
    return detailEpisodes.find((e) => e.number === currentEpisodeNumber - 1) || null;
  }, [detailEpisodes, currentEpisodeNumber]);

  useEffect(() => {
    detailEpisodesRef.current = detailEpisodes;
  }, [detailEpisodes]);

  useEffect(() => {
    nextEpisodeRef.current = nextEpisode;
  }, [nextEpisode]);

  useEffect(() => {
    prevEpisodeRef.current = prevEpisode;
  }, [prevEpisode]);

  const aniSkipOverlayState = useMemo(() => {
    return computeAniSkipOverlayState({
      currentTime,
      episodeDuration: duration,
      skips: aniSkipResults,
      settings: aniSkipSettings,
      hasNextEpisode: Boolean(nextEpisode),
    });
  }, [currentTime, duration, aniSkipResults, aniSkipSettings, nextEpisode]);

  const activeSkipInterval = useMemo(() => {
    if (aniSkipSettings.mode !== 'manual') return null;
    const match = aniSkipOverlayState.primarySkip?.skip ?? null;
    if (!match) return null;
    if (skippedIntervalIds.has(match.skipId)) return null;
    return match;
  }, [aniSkipSettings.mode, aniSkipOverlayState.primarySkip, skippedIntervalIds]);

  const activeSkipPrompt = useMemo(() => {
    if (aniSkipSettings.mode === 'disabled') return null;
    if (aniSkipOverlayState.primarySkip && activeSkipInterval) {
      return {
        action: aniSkipOverlayState.primarySkip.action,
        skip: aniSkipOverlayState.primarySkip.skip,
        promptId: aniSkipOverlayState.primarySkip.skip.skipId,
      };
    }
    if (
      aniSkipOverlayState.separateNext &&
      nextEpisode &&
      !skippedIntervalIds.has(aniSkipOverlayState.separateNext.promptId)
    ) {
      return {
        action: 'next' as const,
        skip: null,
        promptId: aniSkipOverlayState.separateNext.promptId,
      };
    }
    return null;
  }, [aniSkipSettings.mode, aniSkipOverlayState, activeSkipInterval, nextEpisode, skippedIntervalIds]);

  const isSkipPromptVisible = Boolean(activeSkipPrompt);

  const isSeriesOngoing = useMemo(() => {
    const totalStr = String(animeDetail?.totalEpisodes ?? '').trim();
    const statusStr = animeDetail?.status?.toLowerCase() || '';
    return totalStr.includes('?') || statusStr.includes('ongoing') || statusStr.includes('in corso');
  }, [animeDetail?.totalEpisodes, animeDetail?.status]);

  const activeDrawerEpisode = drawerFocusedEpisode || currentEpisode;

  const [metadataAnchor, setMetadataAnchor] = useState<number>(() => currentEpisodeNumber);
  const metadataAnchorRef = useRef<number>(currentEpisodeNumber);
  const [accumulatedMetadataMap, setAccumulatedMetadataMap] = useState<Record<number, EpisodeMetadata>>({});

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAccumulatedMetadataMap({});
  }, [animeSlug]);

  useEffect(() => {
    if (activeOverlay === 'episodesDrawer') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMetadataAnchor(currentEpisodeNumber);
      metadataAnchorRef.current = currentEpisodeNumber;
    } else {
      setDrawerFocusedEpisode(null);
    }
  }, [activeOverlay, currentEpisodeNumber]);

  const handleFocusEpisode = useCallback((ep: Episode) => {
    setDrawerFocusedEpisode(ep);
    // Smooth dynamic window shift:
    // If the user moves by 2 or more episodes in the scrolling direction,
    // advance or retract the metadata anchor in steps of 2 so the next 2 episodes are fetched.
    const currentAnchor = metadataAnchorRef.current;
    const diff = ep.number - currentAnchor;
    if (diff >= 2) {
      const step = Math.floor(diff / 2) * 2;
      const nextAnchor = currentAnchor + step;
      metadataAnchorRef.current = nextAnchor;
      setMetadataAnchor(nextAnchor);
    } else if (diff <= -2) {
      const step = Math.floor(Math.abs(diff) / 2) * 2;
      const nextAnchor = currentAnchor - step;
      metadataAnchorRef.current = nextAnchor;
      setMetadataAnchor(nextAnchor);
    }
  }, []);

  // Pre-index watch history for O(1) drawer rendering without synchronous MMKV deserialization
  // Refresh when current episode switches or drawer opens (without churning on 5s progress ticks)
  const isEpisodesDrawerOpen = activeOverlay === 'episodesDrawer';
  const watchProgressMap = useMemo(() => {
    void currentEpisodeNumber;
    void isEpisodesDrawerOpen;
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
  }, [animeSlug, currentEpisodeNumber, isEpisodesDrawerOpen]);

  useEffect(() => {
    metadataAnchorRef.current = metadataAnchor;
  }, [metadataAnchor]);

  // Fetch rich episode metadata for episodes drawer
  // Dynamic sliding window: loads 4 episodes before metadataAnchor and 4 after (9 episodes),
  // shifting by 2 in the direction of scroll to prefetch thumbnails and synopses without stutter.
  const drawerEpisodeNumbers = useMemo(() => {
    if (activeOverlay !== 'episodesDrawer') return [];
    if (detailEpisodes.length === 0) return [];

    const anchor = Number.isFinite(metadataAnchor) ? metadataAnchor : currentEpisodeNumber;
    const minEp = detailEpisodes[0].number;
    const maxEp = detailEpisodes[detailEpisodes.length - 1].number;
    const startNum = Math.max(minEp, anchor - 4);
    const endNum = Math.min(maxEp, anchor + 4);

    const requestedNumbers: number[] = [];
    for (let num = startNum; num <= endNum; num++) {
      requestedNumbers.push(num);
    }
    return requestedNumbers;
  }, [activeOverlay, detailEpisodes, metadataAnchor, currentEpisodeNumber]);

  const { metadataMap: drawerMetadataMap } = useAnimeEpisodeMetadata({
    malId: effectiveMalId,
    anilistId: animeDetail?.anilistId,
    title: displayAnimeTitle,
    episodeNumbers: drawerEpisodeNumbers,
    enabled: activeOverlay === 'episodesDrawer',
  });

  useEffect(() => {
    if (drawerMetadataMap && Object.keys(drawerMetadataMap).length > 0) {
      setAccumulatedMetadataMap((prev) => {
        const merged = { ...prev, ...drawerMetadataMap };
        const keys = Object.keys(merged);
        if (keys.length <= 50) return merged;
        const anchor = metadataAnchorRef.current;
        const sorted = keys
          .map(Number)
          .sort((a, b) => Math.abs(a - anchor) - Math.abs(b - anchor))
          .slice(0, 50);
        const bounded: Record<number, EpisodeMetadata> = {};
        for (const k of sorted) {
          bounded[k] = merged[k];
        }
        return bounded;
      });
    }
  }, [drawerMetadataMap]);

  const mergedDrawerMetadata = useMemo(() => {
    return { ...accumulatedMetadataMap, ...drawerMetadataMap };
  }, [accumulatedMetadataMap, drawerMetadataMap]);

  const activeDrawerEpMeta = activeDrawerEpisode
    ? (mergedDrawerMetadata[activeDrawerEpisode.number] || drawerMetadataMap[activeDrawerEpisode.number])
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
    animeDetail?.synopsis ||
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
    clearPendingPauseConfirm();
    resumeSeekGuardRef.current = null;
    setVideoError(null);
    setIsRetrying(true);
    setBufferingState(true);
    setManualReloadVisible(false);
    setDuration(0);
    durationRef.current = 0;
    playerPlayingRef.current = false;
    playerStatusRef.current = 'loading';
    hasEndedRef.current = false;
    setHasEnded(false);
    userWantsPlaybackRef.current = !pausedRef.current;
    softKickAttemptedRef.current = false;
    lastAdvanceTimestampRef.current = Date.now();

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
      lastAdvanceTimestampRef.current = Date.now();
      setPlayerRetryKey((k) => k + 1);
      setIsRetrying(false);
    }
  }, [
    clearPendingPauseConfirm,
    setBufferingState,
    setManualReloadVisible,
    currentEpisode,
    animeSlug,
    activeServerId,
    currentEpisodeNumber,
    refetchDetail,
    refetchVideo,
    queryClient,
  ]);

  const handleManualReload = useCallback(() => {
    suppressNextSelectPauseRef.current = true;
    Promise.resolve().then(() => {
      suppressNextSelectPauseRef.current = false;
    });
    if (currentTimeRef.current > 1) {
      pendingResumePositionRef.current = currentTimeRef.current;
    }
    hasResumedRef.current = false;
    stallReloadAttemptsRef.current = 0;
    softKickAttemptedRef.current = false;
    setManualReloadVisible(false);
    void handleRetry();
  }, [handleRetry, setManualReloadVisible]);

  const handleErrorRetry = useCallback(() => {
    stallReloadAttemptsRef.current = 0;
    softKickAttemptedRef.current = false;
    if (pausedRef.current) {
      applyPausedState(false);
    }
    void handleRetry();
  }, [applyPausedState, handleRetry]);

  // Active Video URL (always selects best offered variant, preserving master for demuxed HLS audio)
  const activeStreamUrl = useMemo(
    () => resolveBestStreamUrl(videoSource),
    [videoSource],
  );

  // Notice helper
  const showNotice = useCallback((text: string) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setResumeNotice(text);
    noticeTimerRef.current = setTimeout(() => {
      setResumeNotice((prev) => (prev === text ? null : prev));
      noticeTimerRef.current = null;
    }, 3500);
  }, []);

  // AniSkip Execution Helper
  const handleExecuteSkip = useCallback(
    (skipItem: AniSkipResult) => {
      if (skippedIntervalIdsRef.current.has(skipItem.skipId)) return;
      skippedIntervalIdsRef.current.add(skipItem.skipId);
      setSkippedIntervalIds((prev) => new Set(prev).add(skipItem.skipId));
      autoSkippedIntervalIdsRef.current.add(skipItem.skipId);
      videoRef.current?.seek(skipItem.interval.endTime);
      setCurrentTime(skipItem.interval.endTime);
      currentTimeRef.current = skipItem.interval.endTime;
      mediaSessionController.syncPlaybackState(
        {
          state: resolveMediaSessionPlaybackStatus({
            hasError: hasErrorRef.current,
            hasEnded: hasEndedRef.current,
            paused: pausedRef.current,
            isScrubbing: isScrubbingRef.current,
            isBuffering: isBufferingRef.current,
            isResolvingVideo: isResolvingVideoRef.current,
          }),
          positionMs: Math.round(skipItem.interval.endTime * 1000),
          bufferedPositionMs: Math.round(
            Math.max(skipItem.interval.endTime, bufferedTimeRef.current) * 1000,
          ),
          playbackSpeed: playbackRateRef.current,
          canSkipNext: Boolean(nextEpisodeRef.current),
          canSkipPrevious: Boolean(prevEpisodeRef.current),
        },
        { force: true },
      );
      showNotice(getAutoSkipToast(skipItem.skipType));
    },
    [mediaSessionController, showNotice],
  );


  // OSD Reset Timer (auto-hide after 4 seconds of inactivity)
  const resetOsdTimer = useCallback(() => {
    if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
    if (activeOverlayRef.current === 'none') {
      osdTimerRef.current = setTimeout(() => {
        setOsdVisible(false);
      }, 4000);
    }
  }, []);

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

  const resetSkipFlagsForTargetTime = useCallback((targetTime: number) => {
    const items = aniSkipResultsRef.current;
    if (!items || items.length === 0) return;
    let changed = false;
    for (const item of items) {
      if (targetTime <= 0.5 || targetTime < item.interval.startTime - 2) {
        if (skippedIntervalIdsRef.current.has(item.skipId)) {
          skippedIntervalIdsRef.current.delete(item.skipId);
          changed = true;
        }
        autoSkippedIntervalIdsRef.current.delete(item.skipId);
      }
      if (
        isEndingSkipType(item.skipType) &&
        (targetTime <= 0.5 || targetTime < item.interval.endTime - 2)
      ) {
        const postPromptId = `${item.skipId}-post-next`;
        if (skippedIntervalIdsRef.current.has(postPromptId)) {
          skippedIntervalIdsRef.current.delete(postPromptId);
          changed = true;
        }
      }
    }
    if (changed) {
      setSkippedIntervalIds(new Set(skippedIntervalIdsRef.current));
    }
  }, []);

  const clearHoldDetectTimer = useCallback(() => {
    if (holdDetectTimerRef.current) {
      clearTimeout(holdDetectTimerRef.current);
      holdDetectTimerRef.current = null;
    }
  }, []);

  const clearReholdDetectTimer = useCallback(() => {
    if (reholdDetectTimerRef.current) {
      clearTimeout(reholdDetectTimerRef.current);
      reholdDetectTimerRef.current = null;
    }
  }, []);

  const clearTapDisambiguationTimer = useCallback(() => {
    if (tapDisambiguationTimerRef.current) {
      clearTimeout(tapDisambiguationTimerRef.current);
      tapDisambiguationTimerRef.current = null;
    }
  }, []);

  const clearAdvancingStopTimer = useCallback(() => {
    if (advancingStopTimerRef.current) {
      clearTimeout(advancingStopTimerRef.current);
      advancingStopTimerRef.current = null;
    }
  }, []);

  const clearLivePreviewSeekTimers = useCallback(() => {
    if (scrubLiveSeekTimerRef.current) {
      clearTimeout(scrubLiveSeekTimerRef.current);
      scrubLiveSeekTimerRef.current = null;
    }
    if (scrubSeekSettledTimerRef.current) {
      clearTimeout(scrubSeekSettledTimerRef.current);
      scrubSeekSettledTimerRef.current = null;
    }
  }, []);

  const writeScrubCurrentTimeFromJS = useCallback(
    (nextTime: number): number => {
      const clamped = clampScrubTime(nextTime, durationRef.current);
      const nextEpoch = scrubTimeEpochRef.current + 1;
      scrubTimeEpochRef.current = nextEpoch;
      scrubMirrorTimeRef.current = clamped;
      scrubDidAdvanceInEpochRef.current = false;
      scrubUiAdvancedSV.set(false);
      scrubTimeEpochSV.set(nextEpoch);
      scrubCurrentTime.set(clamped);
      return clamped;
    },
    [scrubCurrentTime, scrubTimeEpochSV, scrubUiAdvancedSV],
  );

  const readCurrentScrubTimeOnJS = useCallback((): number => {
    const dur = durationRef.current;
    if (
      scrubConfirmedEpochRef.current === scrubTimeEpochRef.current &&
      scrubDidAdvanceInEpochRef.current
    ) {
      const live = clampScrubTime(scrubCurrentTime.get(), dur);
      scrubMirrorTimeRef.current = live;
      return live;
    }
    return clampScrubTime(scrubMirrorTimeRef.current, dur);
  }, [scrubCurrentTime]);

  const dispatchLivePreviewSeek = useCallback((targetTime: number) => {
    const dur = durationRef.current;
    if (dur <= 0 || !isScrubbingRef.current) return;
    const clamped = clampScrubTime(targetTime, dur);
    if (
      !shouldIssueLivePreviewSeek({
        targetTime: clamped,
        lastSeekTime: lastPreviewSeekTargetRef.current,
        originTime: scrubOriginTimeRef.current,
      })
    ) {
      return;
    }
    lastPreviewSeekAtRef.current = Date.now();
    lastPreviewSeekTargetRef.current = clamped;
    didLivePreviewSeekRef.current = true;
    setIsPreviewSeeking(true);
    if (scrubSeekSettledTimerRef.current) {
      clearTimeout(scrubSeekSettledTimerRef.current);
    }
    scrubSeekSettledTimerRef.current = setTimeout(() => {
      scrubSeekSettledTimerRef.current = null;
      setIsPreviewSeeking(false);
    }, 1500);
    videoRef.current?.seek(clamped);
  }, []);

  const scheduleLivePreviewSeek = useCallback(
    (targetTime: number, options?: { immediate?: boolean }) => {
      if (!isScrubbingRef.current) return;
      if (options?.immediate) {
        if (scrubLiveSeekTimerRef.current) {
          clearTimeout(scrubLiveSeekTimerRef.current);
          scrubLiveSeekTimerRef.current = null;
        }
        dispatchLivePreviewSeek(targetTime);
        return;
      }
      const elapsed = Date.now() - lastPreviewSeekAtRef.current;
      if (elapsed >= SCRUB_LIVE_SEEK_THROTTLE_MS) {
        if (scrubLiveSeekTimerRef.current) {
          clearTimeout(scrubLiveSeekTimerRef.current);
          scrubLiveSeekTimerRef.current = null;
        }
        dispatchLivePreviewSeek(targetTime);
        return;
      }
      if (scrubLiveSeekTimerRef.current === null) {
        const waitMs = Math.max(16, SCRUB_LIVE_SEEK_THROTTLE_MS - elapsed);
        scrubLiveSeekTimerRef.current = setTimeout(() => {
          scrubLiveSeekTimerRef.current = null;
          if (!isScrubbingRef.current) return;
          dispatchLivePreviewSeek(readCurrentScrubTimeOnJS());
        }, waitMs);
      }
    },
    [dispatchLivePreviewSeek, readCurrentScrubTimeOnJS],
  );

  const handleScrubUiSync = useCallback(
    (epoch: number, time: number, uiAdvanced: boolean) => {
      if (epoch !== scrubTimeEpochRef.current) return;
      scrubConfirmedEpochRef.current = epoch;
      scrubMirrorTimeRef.current = time;
      scrubDidAdvanceInEpochRef.current = uiAdvanced;
      if (isScrubbingRef.current && isScrubAdvancingRef.current && uiAdvanced) {
        scheduleLivePreviewSeek(time);
      }
    },
    [scheduleLivePreviewSeek],
  );

  const beginAdvancing = useCallback(
    (direction: -1 | 1) => {
      clearAdvancingStopTimer();
      isScrubAdvancingRef.current = true;
      scrubDirectionRef.current = direction;
      scrubDirection.set(direction);
      scrubElapsedMs.set(0);
      scrubAdvancing.set(true);
    },
    [clearAdvancingStopTimer, scrubDirection, scrubElapsedMs, scrubAdvancing],
  );

  const stopAdvancing = useCallback(() => {
    clearAdvancingStopTimer();
    isScrubAdvancingRef.current = false;
    scrubAdvancing.set(false);
    scrubElapsedMs.set(0);
    if (isScrubbingRef.current) {
      scheduleLivePreviewSeek(readCurrentScrubTimeOnJS(), { immediate: true });
    }
  }, [
    clearAdvancingStopTimer,
    readCurrentScrubTimeOnJS,
    scheduleLivePreviewSeek,
    scrubAdvancing,
    scrubElapsedMs,
  ]);

  const cancelScrubbing = useCallback(
    (options?: { restorePosition?: boolean }) => {
      clearHoldDetectTimer();
      clearReholdDetectTimer();
      clearTapDisambiguationTimer();
      clearAdvancingStopTimer();
      clearLivePreviewSeekTimers();
      heldDirectionRef.current = null;
      isSyntheticBurstScrubRef.current = false;
      isScrubAdvancingRef.current = false;
      lastTapUpRef.current = null;
      tapStreakRef.current = { dir: null, count: 0, lastTimestamp: 0 };
      setIsPreviewSeeking(false);
      if (!isScrubbingRef.current) return;
      const shouldRestore = Boolean(
        options?.restorePosition && didLivePreviewSeekRef.current,
      );
      const originTime = clampScrubTime(
        scrubOriginTimeRef.current,
        durationRef.current,
      );
      didLivePreviewSeekRef.current = false;
      lastPreviewSeekTargetRef.current = null;
      lastPreviewSeekAtRef.current = 0;

      scrubActive.set(false);
      scrubAdvancing.set(false);
      scrubFrameCallback.setActive(false);
      isScrubbingRef.current = false;
      setIsScrubbing(false);

      if (shouldRestore) {
        resumeSeekGuardRef.current = {
          target: originTime,
          expiresAt: Date.now() + 2000,
        };
        videoRef.current?.seek(originTime);
        setCurrentTime(originTime);
        currentTimeRef.current = originTime;
        lastAdvanceTimeRef.current = originTime;
        resetSkipFlagsForTargetTime(originTime);
        mediaSessionController.syncPlaybackState(
          {
            state: resolveMediaSessionPlaybackStatus({
              hasError: hasErrorRef.current,
              hasEnded: hasEndedRef.current,
              paused: pausedRef.current,
              isScrubbing: false,
              isBuffering: isBufferingRef.current,
              isResolvingVideo: isResolvingVideoRef.current,
            }),
            positionMs: Math.round(originTime * 1000),
            bufferedPositionMs: Math.round(Math.max(originTime, bufferedTimeRef.current) * 1000),
            playbackSpeed: playbackRateRef.current,
            canSkipNext: Boolean(nextEpisodeRef.current),
            canSkipPrevious: Boolean(prevEpisodeRef.current),
          },
          { force: true },
        );
      }
      lastAdvanceTimestampRef.current = Date.now();
    },
    [
      clearHoldDetectTimer,
      clearReholdDetectTimer,
      clearTapDisambiguationTimer,
      clearAdvancingStopTimer,
      clearLivePreviewSeekTimers,
      mediaSessionController,
      resetSkipFlagsForTargetTime,
      scrubActive,
      scrubAdvancing,
      scrubFrameCallback,
    ],
  );

  const startScrubbing = useCallback(
    (
      direction: -1 | 1,
      options?: { syntheticBurst?: boolean; startAdvancing?: boolean },
    ) => {
      const dur = durationRef.current;
      if (dur <= 0) return;
      clearHoldDetectTimer();
      clearReholdDetectTimer();
      clearTapDisambiguationTimer();
      clearAdvancingStopTimer();
      clearLivePreviewSeekTimers();
      if (seekCommitTimerRef.current) {
        clearTimeout(seekCommitTimerRef.current);
        seekCommitTimerRef.current = null;
      }
      const pendingDelta = seekAccumulatorRef.current;
      const originTime = clampScrubTime(currentTimeRef.current, dur);
      const startTime = resolveInitialScrubTime(
        currentTimeRef.current,
        pendingDelta,
        dur,
      );
      if (pendingDelta !== 0) {
        seekAccumulatorRef.current = 0;
        setSeekAccumulator(0);
      }
      clearPendingPauseConfirm();
      setManualReloadVisible(false);
      setBufferingState(false);

      const shouldAdvance = options?.startAdvancing !== false;
      isSyntheticBurstScrubRef.current = Boolean(options?.syntheticBurst);
      isScrubAdvancingRef.current = shouldAdvance;
      scrubDirectionRef.current = direction;
      scrubOriginTimeRef.current = originTime;
      lastPreviewSeekAtRef.current = 0;
      lastPreviewSeekTargetRef.current = null;
      didLivePreviewSeekRef.current = false;
      setIsPreviewSeeking(false);
      scrubStartTime.set(originTime);
      writeScrubCurrentTimeFromJS(startTime);
      scrubElapsedMs.set(0);
      scrubDuration.set(dur);
      scrubDirection.set(direction);
      scrubActive.set(true);
      scrubAdvancing.set(shouldAdvance);

      isScrubbingRef.current = true;
      setScrubInitialState({
        targetTime: startTime,
        deltaSeconds: Math.round(startTime - originTime),
        direction,
      });
      setIsScrubbing(true);
      scrubFrameCallback.setActive(true);
      if (Math.abs(startTime - originTime) >= 0.75) {
        dispatchLivePreviewSeek(startTime);
      }
    },
    [
      clearHoldDetectTimer,
      clearReholdDetectTimer,
      clearTapDisambiguationTimer,
      clearAdvancingStopTimer,
      clearLivePreviewSeekTimers,
      clearPendingPauseConfirm,
      dispatchLivePreviewSeek,
      setBufferingState,
      setManualReloadVisible,
      scrubStartTime,
      writeScrubCurrentTimeFromJS,
      scrubElapsedMs,
      scrubDuration,
      scrubDirection,
      scrubActive,
      scrubAdvancing,
      scrubFrameCallback,
    ],
  );

  const commitScrubbing = useCallback(() => {
    clearHoldDetectTimer();
    clearReholdDetectTimer();
    clearTapDisambiguationTimer();
    clearAdvancingStopTimer();
    clearLivePreviewSeekTimers();
    heldDirectionRef.current = null;
    isSyntheticBurstScrubRef.current = false;
    isScrubAdvancingRef.current = false;
    lastTapUpRef.current = null;
    tapStreakRef.current = { dir: null, count: 0, lastTimestamp: 0 };
    setIsPreviewSeeking(false);
    if (!isScrubbingRef.current) return;

    const target = readCurrentScrubTimeOnJS();
    const needsSeek = shouldCommitSeekAfterPreview(
      target,
      didLivePreviewSeekRef.current ? lastPreviewSeekTargetRef.current : null,
    );
    didLivePreviewSeekRef.current = false;
    lastPreviewSeekTargetRef.current = null;
    lastPreviewSeekAtRef.current = 0;

    scrubActive.set(false);
    scrubAdvancing.set(false);
    scrubFrameCallback.setActive(false);
    isScrubbingRef.current = false;
    setIsScrubbing(false);

    resumeSeekGuardRef.current = { target, expiresAt: Date.now() + 2000 };
    if (needsSeek) {
      videoRef.current?.seek(target);
    }
    setCurrentTime(target);
    currentTimeRef.current = target;
    lastAdvanceTimeRef.current = target;
    lastAdvanceTimestampRef.current = Date.now();
    softKickAttemptedRef.current = false;
    setManualReloadVisible(false);
    resetSkipFlagsForTargetTime(target);
    mediaSessionController.syncPlaybackState(
      {
        state: resolveMediaSessionPlaybackStatus({
          hasError: hasErrorRef.current,
          hasEnded: hasEndedRef.current,
          paused: pausedRef.current,
          isScrubbing: false,
          isBuffering: isBufferingRef.current,
          isResolvingVideo: isResolvingVideoRef.current,
        }),
        positionMs: Math.round(target * 1000),
        bufferedPositionMs: Math.round(Math.max(target, bufferedTimeRef.current) * 1000),
        playbackSpeed: playbackRateRef.current,
        canSkipNext: Boolean(nextEpisodeRef.current),
        canSkipPrevious: Boolean(prevEpisodeRef.current),
      },
      { force: true },
    );
  }, [
    clearHoldDetectTimer,
    clearReholdDetectTimer,
    clearTapDisambiguationTimer,
    clearAdvancingStopTimer,
    clearLivePreviewSeekTimers,
    mediaSessionController,
    readCurrentScrubTimeOnJS,
    scrubActive,
    scrubAdvancing,
    scrubFrameCallback,
    setManualReloadVisible,
    resetSkipFlagsForTargetTime,
  ]);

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
        resumeSeekGuardRef.current = null;
        videoRef.current?.seek(target);
        setCurrentTime(target);
        currentTimeRef.current = target;
        lastAdvanceTimeRef.current = target;
        lastAdvanceTimestampRef.current = Date.now();
        softKickAttemptedRef.current = false;
        setManualReloadVisible(false);
        seekAccumulatorRef.current = 0;
        setSeekAccumulator(0);
        mediaSessionController.syncPlaybackState(
          {
            state: resolveMediaSessionPlaybackStatus({
              hasError: hasErrorRef.current,
              hasEnded: hasEndedRef.current,
              paused: pausedRef.current,
              isScrubbing: isScrubbingRef.current,
              isBuffering: isBufferingRef.current,
              isResolvingVideo: isResolvingVideoRef.current,
            }),
            positionMs: Math.round(target * 1000),
            bufferedPositionMs: Math.round(Math.max(target, bufferedTimeRef.current) * 1000),
            playbackSpeed: playbackRateRef.current,
            canSkipNext: Boolean(nextEpisodeRef.current),
            canSkipPrevious: Boolean(prevEpisodeRef.current),
          },
          { force: true },
        );
      }, 400);
    },
    [mediaSessionController, setManualReloadVisible],
  );

  // Direct Seek Handler (timeline mouse click / drag)
  const handleDirectSeekToTime = useCallback(
    (targetSeconds: number) => {
      const dur = durationRef.current;
      if (!Number.isFinite(targetSeconds) || dur <= 0) return;
      const clamped = Math.max(0, Math.min(dur, targetSeconds));
      resumeSeekGuardRef.current = null;
      videoRef.current?.seek(clamped);
      setCurrentTime(clamped);
      currentTimeRef.current = clamped;
      lastAdvanceTimeRef.current = clamped;
      lastAdvanceTimestampRef.current = Date.now();
      softKickAttemptedRef.current = false;
      setManualReloadVisible(false);
      resetSkipFlagsForTargetTime(clamped);
      setOsdVisible(true);
      resetOsdTimer();
      mediaSessionController.syncPlaybackState(
        {
          state: resolveMediaSessionPlaybackStatus({
            hasError: hasErrorRef.current,
            hasEnded: hasEndedRef.current,
            paused: pausedRef.current,
            isScrubbing: isScrubbingRef.current,
            isBuffering: isBufferingRef.current,
            isResolvingVideo: isResolvingVideoRef.current,
          }),
          positionMs: Math.round(clamped * 1000),
          bufferedPositionMs: Math.round(Math.max(clamped, bufferedTimeRef.current) * 1000),
          playbackSpeed: playbackRateRef.current,
          canSkipNext: Boolean(nextEpisodeRef.current),
          canSkipPrevious: Boolean(prevEpisodeRef.current),
        },
        { force: true },
      );
    },
    [mediaSessionController, resetOsdTimer, resetSkipFlagsForTargetTime, setManualReloadVisible],
  );

  const handleUserPointerActivity = useCallback(() => {
    if (hasErrorRef.current || activeOverlayRef.current !== 'none' || isScrubbingRef.current) {
      return;
    }
    const now = Date.now();
    if (osdVisibleRef.current && now - lastPointerMoveAtRef.current < 150) {
      return;
    }
    lastPointerMoveAtRef.current = now;
    if (!osdVisibleRef.current) {
      setOsdVisible(true);
    }
    resetOsdTimer();
  }, [resetOsdTimer]);

  // Restart Episode Handler (restarts currently playing episode from 0:00)
  const handleRestartEpisode = useCallback(() => {
    cancelScrubbing();
    if (seekCommitTimerRef.current) {
      clearTimeout(seekCommitTimerRef.current);
    }
    clearPendingPauseConfirm();
    resumeSeekGuardRef.current = null;
    seekAccumulatorRef.current = 0;
    setSeekAccumulator(0);
    currentTimeRef.current = 0;
    lastAdvanceTimeRef.current = 0;
    stallReloadAttemptsRef.current = 0;
    pendingResumePositionRef.current = null;
    hasEndedRef.current = false;
    setHasEnded(false);
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
    }
    setAutoCountdown(null);
    hasResumedRef.current = true;
    skippedIntervalIdsRef.current.clear();
    setSkippedIntervalIds(new Set());
    autoSkippedIntervalIdsRef.current.clear();
    videoRef.current?.seek(0);
    setCurrentTime(0);
    applyPausedState(false);
    showNotice('Riavvio dall’inizio');
    if (animeSlug) {
      saveWatchProgressAndSync(
        {
          animeId: animeSlug,
          animeTitle: animeDetail?.title || displayAnimeTitle,
          thumbnail: currentEpisode?.thumbnail || animeDetail?.thumbnail || '',
          episodeId: currentEpisode?.id || '',
          episodeNumber: currentEpisodeNumber,
          totalEpisodes: animeDetail?.totalEpisodes ?? (detailEpisodes.length > 0 ? detailEpisodes.length : undefined),
          isOngoing: isSeriesOngoing,
          currentTime: 0,
          duration: durationRef.current,
          dataId: currentEpisode?.dataId,
          serverId: activeServerId,
        },
        true,
      );
    }
    resetOsdTimer();
    mediaSessionController.syncPlaybackState(
      {
        state: 'playing',
        positionMs: 0,
        bufferedPositionMs: 0,
        playbackSpeed: playbackRateRef.current,
        canSkipNext: Boolean(nextEpisodeRef.current),
        canSkipPrevious: Boolean(prevEpisodeRef.current),
      },
      { force: true },
    );
  }, [
    cancelScrubbing,
    clearPendingPauseConfirm,
    applyPausedState,
    animeSlug,
    animeDetail?.title,
    animeDetail?.thumbnail,
    currentEpisode?.thumbnail,
    currentEpisode?.id,
    currentEpisode?.dataId,
    activeServerId,
    currentEpisodeNumber,
    animeDetail?.totalEpisodes,
    detailEpisodes.length,
    isSeriesOngoing,
    displayAnimeTitle,
    mediaSessionController,
    resetOsdTimer,
    showNotice,
  ]);

  // Switch Episode In-Player
  const handleSwitchEpisode = useCallback(
    (targetEpisode: Episode, options?: { markCurrentCompleted?: boolean }) => {
      cancelScrubbing();
      clearPendingPauseConfirm();
      resumeSeekGuardRef.current = null;
      // Save current progress before switching
      flushRefProgressToStorageAndSync(Boolean(options?.markCurrentCompleted));

      // Reset playback state for new episode
      skippedIntervalIdsRef.current.clear();
      setSkippedIntervalIds(new Set());
      autoSkippedIntervalIdsRef.current.clear();
      aniSkipResultsRef.current = [];
      currentEpisodeNumberRef.current = targetEpisode.number;
      setCurrentEpisodeNumber(targetEpisode.number);
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setDuration(0);
      durationRef.current = 0;
      bufferedTimeRef.current = 0;
      hasEndedRef.current = false;
      setHasEnded(false);
      applyPausedState(false);
      setBufferingState(true);
      playerStatusRef.current = 'loading';
      playerPlayingRef.current = false;
      lastAdvanceTimeRef.current = 0;
      lastAdvanceTimestampRef.current = Date.now();
      stallReloadAttemptsRef.current = 0;
      pendingResumePositionRef.current = null;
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
    [
      applyPausedState,
      cancelScrubbing,
      clearPendingPauseConfirm,
      flushRefProgressToStorageAndSync,
      resetOsdTimer,
      setBufferingState,
    ],
  );

  const handleSwitchEpisodeRef = useRef(handleSwitchEpisode);
  useEffect(() => {
    handleSwitchEpisodeRef.current = handleSwitchEpisode;
  }, [handleSwitchEpisode]);

  // Close Episodes Drawer
  const handleCloseDrawer = useCallback(() => {
    setActiveOverlay('none');
    setDrawerFocusedEpisode(null);
    resetOsdTimer();
  }, [resetOsdTimer]);

  // Switch Video Server
  const handleSelectServer = (server: VideoServer) => {
    clearPendingPauseConfirm();
    resumeSeekGuardRef.current = null;
    if (currentTimeRef.current > 1) {
      pendingResumePositionRef.current = currentTimeRef.current;
    }
    hasResumedRef.current = false;
    playerPlayingRef.current = false;
    playerStatusRef.current = 'loading';
    hasEndedRef.current = false;
    setHasEnded(false);
    softKickAttemptedRef.current = false;
    stallReloadAttemptsRef.current = 0;
    lastAdvanceTimestampRef.current = Date.now();
    setManualReloadVisible(false);
    setActiveServerId(server.id);
    setSelectedAudioTrackIndex(null);
    setBufferingState(true);
    setVideoError(null);
    setPlayerRetryKey((k) => k + 1);
    showNotice(`Server selezionato: ${server.name}`);
    setActiveOverlay('none');
    resetOsdTimer();
  };

  // Switch Playback Speed
  const handleSelectPlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    showNotice(`Velocità: ${rate.toFixed(2)}x`);
    setActiveOverlay('none');
    setOsdVisible(false);
    if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
  };

  // Video Events
  const handleLoadStart = () => {
    clearPendingPauseConfirm();
    playerStatusRef.current = 'loading';
    hasEndedRef.current = false;
    setHasEnded(false);
    softKickAttemptedRef.current = false;
    lastAdvanceTimestampRef.current = Date.now();
    setManualReloadVisible(false);
    const statusState = resolveStatusChangeState({
      status: 'loading',
      hasError: false,
      playerPlaying: playerPlayingRef.current,
      userWantsPlayback: userWantsPlaybackRef.current,
      hasEnded: false,
      isScrubbing: isScrubbingRef.current || seekAccumulatorRef.current !== 0,
    });
    setBufferingState(statusState.isBuffering);
  };

  const handleLoad = (data: OnLoadData) => {
    clearPendingPauseConfirm();
    const videoDuration = data.duration;
    setDuration(videoDuration);
    durationRef.current = videoDuration;
    playerStatusRef.current = 'readyToPlay';
    hasEndedRef.current = false;
    setHasEnded(false);
    softKickAttemptedRef.current = false;
    setManualReloadVisible(false);
    setVideoError(null);

    const statusState = resolveStatusChangeState({
      status: 'readyToPlay',
      hasError: false,
      playerPlaying: playerPlayingRef.current,
      userWantsPlayback: userWantsPlaybackRef.current,
      hasEnded: false,
      isScrubbing: isScrubbingRef.current || seekAccumulatorRef.current !== 0,
    });
    setBufferingState(statusState.isBuffering);

    // Populate available audio tracks if present
    if (data.audioTracks && data.audioTracks.length > 0) {
      const selected = data.audioTracks.find((t) => t.selected);
      if (selected) {
        setSelectedAudioTrackIndex(selected.index);
      }
    }

    // Auto-Resume transparently from stall reload or MMKV progress
    if (!hasResumedRef.current) {
      const pendingResume = pendingResumePositionRef.current;
      if (
        pendingResume !== null &&
        pendingResume > 1 &&
        (videoDuration <= 0 || pendingResume < videoDuration - 2)
      ) {
        hasResumedRef.current = true;
        pendingResumePositionRef.current = null;
        resumeSeekGuardRef.current = { target: pendingResume, expiresAt: Date.now() + 2000 };
        videoRef.current?.seek(pendingResume);
        setCurrentTime(pendingResume);
        currentTimeRef.current = pendingResume;
        lastAdvanceTimeRef.current = pendingResume;
      } else if (animeSlug) {
        hasResumedRef.current = true;
        pendingResumePositionRef.current = null;
        if (params.restart === 'true') {
          resumeSeekGuardRef.current = null;
          videoRef.current?.seek(0);
          setCurrentTime(0);
          currentTimeRef.current = 0;
          lastAdvanceTimeRef.current = 0;
          showNotice('Riavvio dall’inizio');
        } else {
          const saved = AppStorage.getWatchProgress(animeSlug, currentEpisodeNumber);
          if (saved && saved.currentTime > 5 && !saved.isCompleted && saved.currentTime < videoDuration - 15) {
            resumeSeekGuardRef.current = { target: saved.currentTime, expiresAt: Date.now() + 2000 };
            videoRef.current?.seek(saved.currentTime);
            setCurrentTime(saved.currentTime);
            currentTimeRef.current = saved.currentTime;
            lastAdvanceTimeRef.current = saved.currentTime;
            showNotice(`Ripreso da ${formatTime(saved.currentTime)}`);
          }
        }
      }
    }
    lastAdvanceTimestampRef.current = Date.now();
    mediaSessionController.syncPlaybackState(
      {
        state: resolveMediaSessionPlaybackStatus({
          hasError: hasErrorRef.current,
          hasEnded: false,
          paused: pausedRef.current,
          isScrubbing: isScrubbingRef.current,
          isBuffering: statusState.isBuffering,
          isResolvingVideo: false,
        }),
        positionMs: Math.round(currentTimeRef.current * 1000),
        bufferedPositionMs: Math.round(
          Math.max(currentTimeRef.current, bufferedTimeRef.current) * 1000,
        ),
        playbackSpeed: playbackRateRef.current,
        canSkipNext: Boolean(nextEpisodeRef.current),
        canSkipPrevious: Boolean(prevEpisodeRef.current),
      },
      { force: true },
    );

    // Pre-warm episodes drawer in background once video is loaded and stable
    if (prewarmTimerRef.current) clearTimeout(prewarmTimerRef.current);
    prewarmTimerRef.current = setTimeout(() => {
      setIsDrawerPrewarmed(true);
    }, 1500);
  };

  const handleBuffer = ({ isBuffering: buff }: OnBufferData) => {
    if (buff) {
      clearPendingPauseConfirm();
    }
    playerStatusRef.current = buff ? 'loading' : 'readyToPlay';
    const statusState = resolveStatusChangeState({
      status: playerStatusRef.current,
      hasError: Boolean(videoError),
      playerPlaying: playerPlayingRef.current,
      userWantsPlayback: userWantsPlaybackRef.current,
      hasEnded: hasEndedRef.current,
      isScrubbing: isScrubbingRef.current || seekAccumulatorRef.current !== 0,
    });
    setBufferingState(statusState.isBuffering);
    if (!buff) {
      softKickAttemptedRef.current = false;
      setManualReloadVisible(false);
    }
  };

  const handlePlaybackStateChanged = ({ isPlaying: nativePlaying, isSeeking }: OnPlaybackStateChangedData) => {
    const prevWantsPlayback = userWantsPlaybackRef.current;
    playerPlayingRef.current = nativePlaying;
    const scrubbingActive = Boolean(
      isSeeking || isScrubbingRef.current || seekAccumulatorRef.current !== 0,
    );

    if (nativePlaying) {
      clearPendingPauseConfirm();
      const result = resolvePlayingChangeState({
        playing: true,
        status: playerStatusRef.current,
        userWantsPlayback: prevWantsPlayback,
        hasEnded: hasEndedRef.current,
        isScrubbing: scrubbingActive,
      });
      userWantsPlaybackRef.current = result.userWantsPlayback;
      setBufferingState(result.isBuffering);
      if (pausedRef.current && !isScrubbingRef.current) {
        pausedRef.current = false;
        setPaused(false);
      }
      if (result.shouldResetAdvanceTimestamp) {
        lastAdvanceTimestampRef.current = Date.now();
        lastAdvanceTimeRef.current = currentTimeRef.current;
        softKickAttemptedRef.current = false;
        stallReloadAttemptsRef.current = 0;
        setManualReloadVisible(false);
      }
      return;
    }

    if (scrubbingActive || hasEndedRef.current || pausedRef.current || playerStatusRef.current !== 'readyToPlay') {
      clearPendingPauseConfirm();
      const result = resolvePlayingChangeState({
        playing: false,
        status: playerStatusRef.current,
        userWantsPlayback: prevWantsPlayback,
        hasEnded: hasEndedRef.current,
        isScrubbing: scrubbingActive,
      });
      userWantsPlaybackRef.current = result.userWantsPlayback;
      setBufferingState(result.isBuffering);
      if (!result.userWantsPlayback && prevWantsPlayback && !hasEndedRef.current && !scrubbingActive && !pausedRef.current) {
        applyPausedState(true);
      }
      return;
    }

    // In react-native-video (ExoPlayer), onIsPlayingChanged(false) fires right before onEvents->onBuffer(true).
    // Defer external-pause confirmation briefly so a real buffering transition is never mistaken for a user/system pause.
    if (!pendingPauseConfirmTimerRef.current) {
      pendingPauseConfirmTimerRef.current = setTimeout(() => {
        pendingPauseConfirmTimerRef.current = null;
        if (
          playerPlayingRef.current ||
          pausedRef.current ||
          hasEndedRef.current ||
          isScrubbingRef.current ||
          seekAccumulatorRef.current !== 0 ||
          playerStatusRef.current !== 'readyToPlay' ||
          !userWantsPlaybackRef.current
        ) {
          return;
        }
        const confirmed = resolvePlayingChangeState({
          playing: false,
          status: playerStatusRef.current,
          userWantsPlayback: userWantsPlaybackRef.current,
          hasEnded: hasEndedRef.current,
          isScrubbing: false,
        });
        userWantsPlaybackRef.current = confirmed.userWantsPlayback;
        setBufferingState(confirmed.isBuffering);
        if (!confirmed.userWantsPlayback) {
          applyPausedState(true);
        }
      }, 80);
    }
  };

  const handleAudioBecomingNoisy = () => {
    applyPausedState(true);
  };

  const handleProgress = (data: OnProgressData) => {
    if (isScrubbingRef.current) return;
    const time = data.currentTime;

    if (!hasResumedRef.current && pendingResumePositionRef.current !== null) {
      lastAdvanceTimestampRef.current = Date.now();
      return;
    }

    const seekGuard = resumeSeekGuardRef.current;
    if (seekGuard) {
      if (Date.now() > seekGuard.expiresAt || Math.abs(time - seekGuard.target) <= 2) {
        resumeSeekGuardRef.current = null;
      } else {
        lastAdvanceTimestampRef.current = Date.now();
        return;
      }
    }

    setCurrentTime(time);
    currentTimeRef.current = time;
    bufferedTimeRef.current =
      typeof data.playableDuration === 'number' && Number.isFinite(data.playableDuration)
        ? Math.max(time, data.playableDuration)
        : time;

    mediaSessionController.syncPlaybackState({
      state: resolveMediaSessionPlaybackStatus({
        hasError: hasErrorRef.current,
        hasEnded: hasEndedRef.current,
        paused: pausedRef.current,
        isScrubbing: isScrubbingRef.current,
        isBuffering: isBufferingRef.current,
        isResolvingVideo: isResolvingVideoRef.current,
      }),
      positionMs: Math.round(time * 1000),
      bufferedPositionMs: Math.round(bufferedTimeRef.current * 1000),
      playbackSpeed: playbackRateRef.current,
      canSkipNext: Boolean(nextEpisodeRef.current),
      canSkipPrevious: Boolean(prevEpisodeRef.current),
    });

    if (Math.abs(time - lastAdvanceTimeRef.current) > 0.05) {
      lastAdvanceTimeRef.current = time;
      lastAdvanceTimestampRef.current = Date.now();
      softKickAttemptedRef.current = false;
      stallReloadAttemptsRef.current = 0;
      if (showManualReloadRef.current) setManualReloadVisible(false);
      if (isBufferingRef.current) setBufferingState(false);
    }

    const currentAniSkipSettings = aniSkipSettingsRef.current;
    const currentAniSkipResults = aniSkipResultsRef.current;

    // AniSkip Automatic Skip Mode
    if (
      currentAniSkipSettings.mode === 'auto' &&
      hasResumedRef.current &&
      currentAniSkipResults.length > 0
    ) {
      const overlayState = computeAniSkipOverlayState({
        currentTime: time,
        episodeDuration: durationRef.current,
        skips: currentAniSkipResults,
        settings: currentAniSkipSettings,
        hasNextEpisode: Boolean(nextEpisodeRef.current),
        autoSkippedIds: autoSkippedIntervalIdsRef.current,
      });
      if (overlayState.autoAction) {
        const autoCandidate = overlayState.autoAction.skip;
        autoSkippedIntervalIdsRef.current.add(autoCandidate.skipId);
        skippedIntervalIdsRef.current.add(autoCandidate.skipId);
        setSkippedIntervalIds((prev) => new Set(prev).add(autoCandidate.skipId));
        if (overlayState.autoAction.action === 'next' && nextEpisodeRef.current) {
          handleSwitchEpisodeRef.current(nextEpisodeRef.current, { markCurrentCompleted: true });
          return;
        }
        const seekTarget =
          durationRef.current > 0
            ? Math.min(durationRef.current, autoCandidate.interval.endTime)
            : autoCandidate.interval.endTime;
        videoRef.current?.seek(seekTarget);
        setCurrentTime(seekTarget);
        currentTimeRef.current = seekTarget;
        lastAdvanceTimeRef.current = seekTarget;
        lastAdvanceTimestampRef.current = Date.now();
        showNotice(getAutoSkipToast(autoCandidate.skipType));
        return;
      }
    }

    // Rewind detection: reset skipped flags if user rewinds before interval start
    for (const item of eligibleSkipTimes) {
      if (time <= 0.5 || time < item.interval.startTime - 2) {
        if (skippedIntervalIdsRef.current.has(item.skipId)) {
          skippedIntervalIdsRef.current.delete(item.skipId);
          setSkippedIntervalIds((prev) => {
            if (!prev.has(item.skipId)) return prev;
            const next = new Set(prev);
            next.delete(item.skipId);
            return next;
          });
        }
        autoSkippedIntervalIdsRef.current.delete(item.skipId);
      }
      if (isEndingSkipType(item.skipType) && (time <= 0.5 || time < item.interval.endTime - 2)) {
        const postPromptId = `${item.skipId}-post-next`;
        if (skippedIntervalIdsRef.current.has(postPromptId)) {
          skippedIntervalIdsRef.current.delete(postPromptId);
          setSkippedIntervalIds((prev) => {
            if (!prev.has(postPromptId)) return prev;
            const next = new Set(prev);
            next.delete(postPromptId);
            return next;
          });
        }
      }
    }

    // Throttle progress save to MMKV every 5s (KuroSync remote push debounced 45s)
    if (duration > 0 && Date.now() - lastSavedTimeRef.current >= 5000 && animeSlug) {
      lastSavedTimeRef.current = Date.now();
      saveWatchProgressAndSync(
        {
          animeId: animeSlug,
          animeTitle: animeDetail?.title || displayAnimeTitle || 'Anime',
          thumbnail: currentEpisode?.thumbnail || animeDetail?.thumbnail || '',
          episodeId: currentEpisode?.id || '',
          episodeNumber: currentEpisodeNumber,
          totalEpisodes: animeDetail?.totalEpisodes ?? (detailEpisodes.length > 0 ? detailEpisodes.length : undefined),
          isOngoing: isSeriesOngoing,
          nextEpisode: nextEpisode
            ? {
                id: nextEpisode.id,
                number: nextEpisode.number,
                dataId: nextEpisode.dataId,
              }
            : undefined,
          currentTime: time,
          duration,
          dataId: currentEpisode?.dataId,
          serverId: activeServerId,
        },
        false,
        pureMalIdRef.current,
      );
    }
  };

  const handleVideoSeek = useCallback((_data: OnSeekData) => {
    if (scrubSeekSettledTimerRef.current) {
      clearTimeout(scrubSeekSettledTimerRef.current);
      scrubSeekSettledTimerRef.current = null;
    }
    setIsPreviewSeeking(false);
  }, []);

  const handleVideoError = (err: OnVideoErrorData) => {
    cancelScrubbing();
    clearPendingPauseConfirm();
    resumeSeekGuardRef.current = null;
    console.warn('[PlayerScreen] Video player error:', err);
    playerStatusRef.current = 'error';
    playerPlayingRef.current = false;
    userWantsPlaybackRef.current = false;
    setManualReloadVisible(false);
    const statusState = resolveStatusChangeState({
      status: 'error',
      hasError: true,
      playerPlaying: false,
      userWantsPlayback: false,
      hasEnded: hasEndedRef.current,
      isScrubbing: false,
    });
    setBufferingState(statusState.isBuffering);
    setVideoError(
      err?.error?.errorString ||
        'Impossibile caricare il flusso video. Prova a selezionare un altro server.',
    );
  };

  const handleEnd = () => {
    clearPendingPauseConfirm();
    resumeSeekGuardRef.current = null;
    hasEndedRef.current = true;
    setHasEnded(true);
    playerPlayingRef.current = false;
    userWantsPlaybackRef.current = false;
    setBufferingState(false);
    setManualReloadVisible(false);

    const finalDuration = durationRef.current || duration;
    // Save as 100% completed and flush immediately to KuroSync
    if (animeSlug && finalDuration > 0) {
      saveWatchProgressAndSync(
        {
          animeId: animeSlug,
          animeTitle: animeDetail?.title || displayAnimeTitle || 'Anime',
          thumbnail: currentEpisode?.thumbnail || animeDetail?.thumbnail || '',
          episodeId: currentEpisode?.id || '',
          episodeNumber: currentEpisodeNumber,
          totalEpisodes: animeDetail?.totalEpisodes ?? (detailEpisodes.length > 0 ? detailEpisodes.length : undefined),
          isOngoing: isSeriesOngoing,
          nextEpisode: nextEpisode
            ? {
                id: nextEpisode.id,
                number: nextEpisode.number,
                dataId: nextEpisode.dataId,
              }
            : undefined,
          currentTime: finalDuration,
          duration: finalDuration,
          dataId: currentEpisode?.dataId,
          serverId: activeServerId,
        },
        true,
        pureMalIdRef.current,
      );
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
  const isDetailBlocking = !currentEpisode?.dataId && (isDetailLoading || isDetailFetching);

  const isSourceNotFound =
    !isDetailBlocking &&
    !isResolvingVideo &&
    !videoSource;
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

  useEffect(() => {
    hasErrorRef.current = hasError;
    isResolvingVideoRef.current = isResolvingVideo;
  }, [hasError, isResolvingVideo]);

  const animeAnilistId = animeDetail?.anilistId;
  const cachedEpisodeMetadata = useMemo(() => {
    const fromDrawer = mergedDrawerMetadata[currentEpisodeNumber];
    if (fromDrawer) return fromDrawer;

    const cleanTitle = displayAnimeTitle ? sanitizeTitleForSearch(displayAnimeTitle) : '';
    const titleKey = cleanTitle ? cleanTitle.toLowerCase() : '';
    const kitsuId =
      (effectiveMalId && effectiveMalId > 0
        ? AppStorage.getKitsuAnimeId(`mal:${effectiveMalId}`)
        : null) ||
      (animeAnilistId && animeAnilistId > 0
        ? AppStorage.getKitsuAnimeId(`anilist:${animeAnilistId}`)
        : null) ||
      (titleKey ? AppStorage.getKitsuAnimeId(`title:${titleKey}`) : null);

    if (!kitsuId) return null;
    const cachedEpisodes = AppStorage.getKitsuEpisodes(kitsuId);
    return cachedEpisodes[currentEpisodeNumber] ?? null;
  }, [
    mergedDrawerMetadata,
    currentEpisodeNumber,
    displayAnimeTitle,
    effectiveMalId,
    animeAnilistId,
  ]);

  const mediaSessionEpisodeTitle = useMemo(() => {
    const candidate =
      cachedEpisodeMetadata?.title?.trim() ||
      currentEpisode?.title?.trim() ||
      '';
    return candidate || `Episodio ${currentEpisodeNumber}`;
  }, [cachedEpisodeMetadata?.title, currentEpisode?.title, currentEpisodeNumber]);

  const mediaSessionDisplayTitle = useMemo(() => {
    return `${displayAnimeTitle} • Ep. ${currentEpisodeNumber}`;
  }, [displayAnimeTitle, currentEpisodeNumber]);

  const mediaSessionArtworkUrl = useMemo(() => {
    return (
      cachedEpisodeMetadata?.thumbnail ||
      currentEpisode?.thumbnail ||
      animeDetail?.banner ||
      aniListMedia?.bannerImage ||
      animeDetail?.thumbnail ||
      aniListMedia?.coverImage?.extraLarge ||
      aniListMedia?.coverImage?.large ||
      storedProgress?.thumbnail ||
      ''
    );
  }, [
    cachedEpisodeMetadata?.thumbnail,
    currentEpisode?.thumbnail,
    animeDetail?.banner,
    aniListMedia?.bannerImage,
    animeDetail?.thumbnail,
    aniListMedia?.coverImage?.extraLarge,
    aniListMedia?.coverImage?.large,
    storedProgress?.thumbnail,
  ]);

  const mediaSessionTotalEpisodes = useMemo(() => {
    const parsed = Number(animeDetail?.totalEpisodes);
    if (Number.isFinite(parsed) && parsed > 0) return Math.floor(parsed);
    return detailEpisodes.length > 0 ? detailEpisodes.length : 0;
  }, [animeDetail?.totalEpisodes, detailEpisodes.length]);

  useEffect(() => {
    mediaSessionController.syncMetadata({
      title: mediaSessionDisplayTitle,
      episodeTitle: mediaSessionEpisodeTitle,
      animeTitle: displayAnimeTitle,
      episodeNumber: currentEpisodeNumber,
      totalEpisodes: mediaSessionTotalEpisodes,
      durationMs: duration > 0 ? Math.round(duration * 1000) : 0,
      artworkUrl: mediaSessionArtworkUrl,
      canSkipNext: Boolean(nextEpisode),
      canSkipPrevious: Boolean(prevEpisode),
    });
  }, [
    mediaSessionController,
    mediaSessionDisplayTitle,
    mediaSessionEpisodeTitle,
    displayAnimeTitle,
    currentEpisodeNumber,
    mediaSessionTotalEpisodes,
    duration,
    mediaSessionArtworkUrl,
    nextEpisode,
    prevEpisode,
  ]);

  const mediaSessionStatus = resolveMediaSessionPlaybackStatus({
    hasError,
    hasEnded,
    paused,
    isScrubbing,
    isBuffering,
    isResolvingVideo,
  });

  useEffect(() => {
    mediaSessionController.syncPlaybackState({
      state: mediaSessionStatus,
      positionMs: Math.round(currentTimeRef.current * 1000),
      bufferedPositionMs: Math.round(bufferedTimeRef.current * 1000),
      playbackSpeed: playbackRate,
      canSkipNext: Boolean(nextEpisode),
      canSkipPrevious: Boolean(prevEpisode),
    });
  }, [
    mediaSessionController,
    mediaSessionStatus,
    playbackRate,
    nextEpisode,
    prevEpisode,
  ]);

  // Hardware Back Handler
  const handleBackAction = useCallback((options?: { forceExit?: boolean }): boolean => {
    if (options?.forceExit) {
      cancelScrubbing({ restorePosition: false });
      clearPendingPauseConfirm();
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      if (osdTimerRef.current) {
        clearTimeout(osdTimerRef.current);
        osdTimerRef.current = null;
      }
      setActiveOverlay('none');
      setDrawerFocusedEpisode(null);
      setAutoCountdown(null);
      setOsdVisible(false);
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
      return true;
    }
    if (isScrubbingRef.current) {
      cancelScrubbing({ restorePosition: true });
      return true;
    }
    if (activeOverlay !== 'none') {
      const wasQuick = activeOverlay === 'quickControls';
      setActiveOverlay('none');
      setDrawerFocusedEpisode(null);
      if (wasQuick) {
        setOsdVisible(false);
        if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
      } else {
        resetOsdTimer();
      }
      return true;
    }
    if (autoCountdown !== null) {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      setAutoCountdown(null);
      applyPausedState(true);
      return true;
    }
    if (showSmartEndingBanner && !endingBannerDismissed) {
      setEndingBannerDismissed(true);
      return true;
    }
    if (osdVisible && !hasError) {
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
    cancelScrubbing,
    clearPendingPauseConfirm,
    activeOverlay,
    autoCountdown,
    applyPausedState,
    showSmartEndingBanner,
    endingBannerDismissed,
    osdVisible,
    hasError,
    resetOsdTimer,
    router,
  ]);

  const handleBackActionRef = useRef(handleBackAction);
  useEffect(() => {
    handleBackActionRef.current = handleBackAction;
  }, [handleBackAction]);

  // Keep a ref-backed stable entrypoint for native MediaSessionCompat / Google Assistant actions
  const processMediaSessionAction = useCallback(
    (evt: MediaSessionActionEvent) => {
      switch (evt.action) {
        case 'play': {
          if (hasErrorRef.current) return;
          if (isScrubbingRef.current) {
            commitScrubbing();
          }
          if (hasEndedRef.current) {
            handleRestartEpisode();
            return;
          }
          if (pausedRef.current) {
            applyPausedState(false);
            triggerPlayPauseAnimation();
          }
          if (osdVisibleRef.current) resetOsdTimer();
          return;
        }
        case 'pause': {
          if (hasErrorRef.current) return;
          if (isScrubbingRef.current) {
            commitScrubbing();
          }
          if (!pausedRef.current) {
            applyPausedState(true);
            triggerPlayPauseAnimation();
          }
          if (osdVisibleRef.current) resetOsdTimer();
          return;
        }
        case 'togglePlayPause': {
          if (hasErrorRef.current) return;
          if (isScrubbingRef.current) {
            commitScrubbing();
            return;
          }
          if (hasEndedRef.current) {
            handleRestartEpisode();
            return;
          }
          togglePaused();
          triggerPlayPauseAnimation();
          if (osdVisibleRef.current) resetOsdTimer();
          return;
        }
        case 'seekTo': {
          if (hasErrorRef.current) return;
          if (isScrubbingRef.current) {
            cancelScrubbing({ restorePosition: false });
          }
          if (seekCommitTimerRef.current) {
            clearTimeout(seekCommitTimerRef.current);
            seekCommitTimerRef.current = null;
          }
          if (seekAccumulatorRef.current !== 0) {
            seekAccumulatorRef.current = 0;
            setSeekAccumulator(0);
          }
          if (countdownIntervalRef.current) {
            clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
          setAutoCountdown(null);
          hasEndedRef.current = false;
          setHasEnded(false);

          const dur = durationRef.current;
          const target =
            dur > 0
              ? Math.max(0, Math.min(dur, evt.positionSeconds))
              : Math.max(0, evt.positionSeconds);

          resumeSeekGuardRef.current = { target, expiresAt: Date.now() + 2000 };
          videoRef.current?.seek(target);
          setCurrentTime(target);
          currentTimeRef.current = target;
          lastAdvanceTimeRef.current = target;
          lastAdvanceTimestampRef.current = Date.now();
          softKickAttemptedRef.current = false;
          setManualReloadVisible(false);
          resetSkipFlagsForTargetTime(target);
          if (osdVisibleRef.current) resetOsdTimer();
          mediaSessionController.syncPlaybackState(
            {
              state: resolveMediaSessionPlaybackStatus({
                hasError: false,
                hasEnded: false,
                paused: pausedRef.current,
                isScrubbing: false,
                isBuffering: isBufferingRef.current,
                isResolvingVideo: isResolvingVideoRef.current,
              }),
              positionMs: Math.round(target * 1000),
              bufferedPositionMs: Math.round(Math.max(target, bufferedTimeRef.current) * 1000),
              playbackSpeed: playbackRateRef.current,
              canSkipNext: Boolean(nextEpisodeRef.current),
              canSkipPrevious: Boolean(prevEpisodeRef.current),
            },
            { force: true },
          );
          return;
        }
        case 'fastForward': {
          if (hasErrorRef.current) return;
          const step = evt.stepSeconds > 0 ? evt.stepSeconds : 10;
          if (isScrubbingRef.current) {
            const next = applyFineScrubStep(
              readCurrentScrubTimeOnJS(),
              1,
              durationRef.current,
              step,
            );
            scrubDirectionRef.current = 1;
            scrubDirection.set(1);
            writeScrubCurrentTimeFromJS(next);
            scheduleLivePreviewSeek(next, { immediate: true });
            return;
          }
          handleSeekDelta(step);
          if (osdVisibleRef.current) resetOsdTimer();
          return;
        }
        case 'rewind': {
          if (hasErrorRef.current) return;
          const step = evt.stepSeconds > 0 ? evt.stepSeconds : 10;
          if (isScrubbingRef.current) {
            const next = applyFineScrubStep(
              readCurrentScrubTimeOnJS(),
              -1,
              durationRef.current,
              step,
            );
            scrubDirectionRef.current = -1;
            scrubDirection.set(-1);
            writeScrubCurrentTimeFromJS(next);
            scheduleLivePreviewSeek(next, { immediate: true });
            return;
          }
          handleSeekDelta(-step);
          if (osdVisibleRef.current) resetOsdTimer();
          return;
        }
        case 'skipToNext': {
          const nextEp = nextEpisodeRef.current;
          if (nextEp) {
            handleSwitchEpisodeRef.current(nextEp);
          }
          return;
        }
        case 'skipToPrevious': {
          const prevEp = prevEpisodeRef.current;
          if (prevEp) {
            handleSwitchEpisodeRef.current(prevEp);
          }
          return;
        }
        case 'stop': {
          cancelScrubbing({ restorePosition: false });
          flushRefProgressToStorageAndSync();
          applyPausedState(true);
          mediaSessionController.release();
          handleBackActionRef.current({ forceExit: true });
          return;
        }
      }
    },
    [
      applyPausedState,
      cancelScrubbing,
      commitScrubbing,
      flushRefProgressToStorageAndSync,
      handleRestartEpisode,
      handleSeekDelta,
      mediaSessionController,
      readCurrentScrubTimeOnJS,
      resetOsdTimer,
      resetSkipFlagsForTargetTime,
      scheduleLivePreviewSeek,
      scrubDirection,
      setManualReloadVisible,
      togglePaused,
      triggerPlayPauseAnimation,
      writeScrubCurrentTimeFromJS,
    ],
  );

  const mediaSessionActionHandlerRef = useRef<(evt: MediaSessionActionEvent) => void>(() => {});
  useEffect(() => {
    mediaSessionActionHandlerRef.current = processMediaSessionAction;
  }, [processMediaSessionAction]);

  const handleMediaSessionAction = useCallback((evt: MediaSessionActionEvent) => {
    mediaSessionActionHandlerRef.current(evt);
  }, []);

  useEffect(() => {
    const unsubActions = subscribeMediaSessionActions(handleMediaSessionAction);
    const unsubDuck = subscribeMediaSessionAudioDuck((evt) => {
      setIsAudioDucked(evt.ducked);
    });
    return () => {
      unsubActions();
      unsubDuck();
    };
  }, [handleMediaSessionAction]);

  // D-Pad Remote Hardware Key Event Handler (supports short-tap ±10s and press-and-hold timeline scrub)
  const processRemoteKeyEvent = useCallback(
    (evt: {
      eventType?: string;
      eventKeyAction?: number;
      isRepeat?: boolean;
      hadDown?: boolean;
      isLongPress?: boolean;
    }) => {
      if (!evt) return;

      const eventType = evt.eventType;
      const action = evt.eventKeyAction;
      const isLongPress =
        Boolean(evt.isLongPress) ||
        eventType === 'longLeft' ||
        eventType === 'longRight';
      const isLeftKey =
        eventType === 'left' || eventType === 'dpadLeft' || eventType === 'longLeft';
      const isRightKey =
        eventType === 'right' || eventType === 'dpadRight' || eventType === 'longRight';

      if (isLeftKey || isRightKey) {
        const dir: -1 | 1 = isRightKey ? 1 : -1;
        const now = Date.now();

        if (isModalActive || osdVisible || hasError) {
          if (
            isScrubbingRef.current ||
            heldDirectionRef.current !== null ||
            reholdDetectTimerRef.current !== null ||
            tapDisambiguationTimerRef.current !== null ||
            advancingStopTimerRef.current !== null
          ) {
            cancelScrubbing({ restorePosition: !hasError });
          }
          if (osdVisible && !isModalActive && !hasError && action !== 1) {
            resetOsdTimer();
          }
          return;
        }

        // Case A: Already inside Sticky Timeline Scrub Mode (waiting for OK confirm or Back cancel)
        if (isScrubbingRef.current) {
          if (action === 0) {
            clearAdvancingStopTimer();

            if (isLongPress) {
              clearTapDisambiguationTimer();
              clearReholdDetectTimer();
              isSyntheticBurstScrubRef.current = false;
              heldDirectionRef.current = dir;
              if (isScrubAdvancingRef.current) {
                if (scrubDirectionRef.current !== dir) {
                  scrubDirectionRef.current = dir;
                  scrubDirection.set(dir);
                  scrubElapsedMs.set(0);
                }
                return;
              }
              beginAdvancing(dir);
              return;
            }

            if (isScrubAdvancingRef.current) {
              if (scrubDirectionRef.current !== dir) {
                scrubDirectionRef.current = dir;
                scrubDirection.set(dir);
                scrubElapsedMs.set(0);
              }
              heldDirectionRef.current = dir;
              return;
            }

            if (heldDirectionRef.current === dir) {
              if (evt.isRepeat) {
                clearReholdDetectTimer();
                beginAdvancing(dir);
              }
              return;
            }

            if (
              isSyntheticRepeatPress({
                direction: dir,
                lastUpDirection: lastTapUpRef.current?.dir ?? null,
                lastUpTimestamp: lastTapUpRef.current?.timestamp ?? 0,
                now,
                hasPendingTap: tapDisambiguationTimerRef.current !== null,
              })
            ) {
              clearTapDisambiguationTimer();
              clearReholdDetectTimer();
              isSyntheticBurstScrubRef.current = true;
              heldDirectionRef.current = dir;
              beginAdvancing(dir);
              return;
            }

            heldDirectionRef.current = dir;
            clearReholdDetectTimer();
            reholdDetectTimerRef.current = setTimeout(() => {
              reholdDetectTimerRef.current = null;
              if (heldDirectionRef.current === dir && isScrubbingRef.current) {
                beginAdvancing(dir);
              }
            }, SCRUB_REHOLD_TRIGGER_MS);
            return;
          }

          if (action === 1) {
            clearReholdDetectTimer();
            heldDirectionRef.current = null;

            if (isLongPress) {
              if (isScrubAdvancingRef.current) {
                stopAdvancing();
              }
              return;
            }

            if (isScrubAdvancingRef.current) {
              if (isSyntheticBurstScrubRef.current) {
                clearAdvancingStopTimer();
                advancingStopTimerRef.current = setTimeout(() => {
                  advancingStopTimerRef.current = null;
                  stopAdvancing();
                }, SCRUB_ADVANCE_STOP_MS);
                return;
              }
              stopAdvancing();
              return;
            }

            if (evt.hadDown === false) {
              const next = applyFineScrubStep(
                readCurrentScrubTimeOnJS(),
                dir,
                durationRef.current,
                SCRUB_FINE_STEP_SECONDS,
              );
              scrubDirectionRef.current = dir;
              scrubDirection.set(dir);
              writeScrubCurrentTimeFromJS(next);
              scheduleLivePreviewSeek(next, { immediate: true });
              return;
            }

            lastTapUpRef.current = { dir, timestamp: now };
            clearTapDisambiguationTimer();
            tapDisambiguationTimerRef.current = setTimeout(() => {
              tapDisambiguationTimerRef.current = null;
              if (!isScrubbingRef.current) return;
              const next = applyFineScrubStep(
                readCurrentScrubTimeOnJS(),
                dir,
                durationRef.current,
                SCRUB_FINE_STEP_SECONDS,
              );
              scrubDirectionRef.current = dir;
              scrubDirection.set(dir);
              writeScrubCurrentTimeFromJS(next);
              scheduleLivePreviewSeek(next, { immediate: true });
            }, SCRUB_TAP_DISAMBIGUATION_MS);
            return;
          }

          // Legacy undefined action inside sticky scrub mode nudges by ±5s
          const next = applyFineScrubStep(
            readCurrentScrubTimeOnJS(),
            dir,
            durationRef.current,
            SCRUB_FINE_STEP_SECONDS,
          );
          scrubDirectionRef.current = dir;
          scrubDirection.set(dir);
          writeScrubCurrentTimeFromJS(next);
          scheduleLivePreviewSeek(next, { immediate: true });
          return;
        }

        // Case B: Normal playback (!isScrubbing) — short tap ±10s vs hold -> Sticky Scrub Mode
        if (action === 0) {
          if (isLongPress) {
            if (durationRef.current <= 0) {
              heldDirectionRef.current = dir;
              return;
            }
            clearHoldDetectTimer();
            clearTapDisambiguationTimer();
            heldDirectionRef.current = dir;
            tapStreakRef.current = { dir: null, count: 0, lastTimestamp: 0 };
            startScrubbing(dir, { syntheticBurst: false });
            return;
          }

          // Native key-repeat while ACTION_DOWN was already held
          if (heldDirectionRef.current === dir) {
            if (evt.isRepeat && durationRef.current > 0) {
              clearHoldDetectTimer();
              startScrubbing(dir, { syntheticBurst: false });
            }
            return;
          }

          if (heldDirectionRef.current !== null) {
            cancelScrubbing();
          }

          if (durationRef.current <= 0) {
            heldDirectionRef.current = dir;
            return;
          }

          // 1. X11 / Emulator synthetic repeat: ACTION_DOWN arrives immediately after ACTION_UP
          if (
            isSyntheticRepeatPress({
              direction: dir,
              lastUpDirection: lastTapUpRef.current?.dir ?? null,
              lastUpTimestamp: lastTapUpRef.current?.timestamp ?? 0,
              now,
              hasPendingTap: tapDisambiguationTimerRef.current !== null,
            })
          ) {
            clearTapDisambiguationTimer();
            heldDirectionRef.current = dir;
            tapStreakRef.current = { dir: null, count: 0, lastTimestamp: 0 };
            startScrubbing(dir, { syntheticBurst: true });
            return;
          }

          // 2. Slower IR / HDMI-CEC burst repeat promotion on 3rd rapid press
          if (shouldPromoteBurstOnPressDown(tapStreakRef.current, dir, now)) {
            clearTapDisambiguationTimer();
            heldDirectionRef.current = dir;
            tapStreakRef.current = { dir: null, count: 0, lastTimestamp: 0 };
            startScrubbing(dir, { syntheticBurst: true });
            return;
          }

          // 3. Fresh press: wait SCRUB_HOLD_TRIGGER_MS for continuous hold
          heldDirectionRef.current = dir;
          clearHoldDetectTimer();
          holdDetectTimerRef.current = setTimeout(() => {
            holdDetectTimerRef.current = null;
            if (heldDirectionRef.current === dir && !isScrubbingRef.current) {
              startScrubbing(dir, { syntheticBurst: false });
            }
          }, SCRUB_HOLD_TRIGGER_MS);
          return;
        }

        if (action === 1) {
          clearHoldDetectTimer();

          if (isLongPress) {
            heldDirectionRef.current = null;
            return;
          }

          if (heldDirectionRef.current === dir) {
            heldDirectionRef.current = null;
            lastTapUpRef.current = { dir, timestamp: now };
            clearTapDisambiguationTimer();
            tapDisambiguationTimerRef.current = setTimeout(() => {
              tapDisambiguationTimerRef.current = null;
              const { nextStreak } = evaluateBurstTapStreak(
                tapStreakRef.current,
                dir,
                now,
              );
              tapStreakRef.current = nextStreak;
              handleSeekDelta(dir * 10);
            }, SCRUB_TAP_DISAMBIGUATION_MS);
            return;
          }

          if (evt.hadDown === false) {
            const { nextStreak, shouldStartBurstScrub } = evaluateBurstTapStreak(
              tapStreakRef.current,
              dir,
              now,
            );
            tapStreakRef.current = nextStreak;
            if (shouldStartBurstScrub && durationRef.current > 0) {
              startScrubbing(dir, { syntheticBurst: true, startAdvancing: false });
              return;
            }
            handleSeekDelta(dir * 10);
            return;
          }

          heldDirectionRef.current = null;
          return;
        }

        if (isLongPress && durationRef.current > 0) {
          startScrubbing(dir, { syntheticBurst: false, startAdvancing: false });
          return;
        }

        // Legacy fallback when eventKeyAction is undefined
        handleSeekDelta(dir * 10);
        return;
      }

      if (action !== undefined && Number(action) !== 1) return;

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
          handleCloseDrawer();
          return;
        }
        if (activeOverlay === 'quickControls' && (eventType === 'down' || eventType === 'dpadDown')) {
          setActiveOverlay('none');
          setOsdVisible(false);
          if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
          return;
        }
        if (eventType === 'playPause' && !hasError) {
          togglePaused();
          triggerPlayPauseAnimation();
        }
        return;
      }

      // Dedicated hardware media keys (always handled directly)
      if (eventType === 'playPause') {
        if (isScrubbingRef.current) {
          commitScrubbing();
          return;
        }
        togglePaused();
        triggerPlayPauseAnimation();
        if (osdVisible) resetOsdTimer();
        return;
      }
      if (eventType === 'rewind') {
        if (isScrubbingRef.current) {
          const next = applyFineScrubStep(
            readCurrentScrubTimeOnJS(),
            -1,
            durationRef.current,
            10,
          );
          scrubDirectionRef.current = -1;
          scrubDirection.set(-1);
          writeScrubCurrentTimeFromJS(next);
          scheduleLivePreviewSeek(next, { immediate: true });
          return;
        }
        handleSeekDelta(-10);
        if (osdVisible) resetOsdTimer();
        return;
      }
      if (eventType === 'fastForward') {
        if (isScrubbingRef.current) {
          const next = applyFineScrubStep(
            readCurrentScrubTimeOnJS(),
            1,
            durationRef.current,
            10,
          );
          scrubDirectionRef.current = 1;
          scrubDirection.set(1);
          writeScrubCurrentTimeFromJS(next);
          scheduleLivePreviewSeek(next, { immediate: true });
          return;
        }
        handleSeekDelta(10);
        if (osdVisible) resetOsdTimer();
        return;
      }
      if (eventType === 'play' || eventType === 'pause' || eventType === 'stop') {
        handleMediaSessionAction({ action: eventType });
        return;
      }
      if (eventType === 'next') {
        handleMediaSessionAction({ action: 'skipToNext' });
        return;
      }
      if (eventType === 'previous') {
        handleMediaSessionAction({ action: 'skipToPrevious' });
        return;
      }

      // Direct Video Playback Mode (OSD is hidden)
      if (!osdVisible) {
        // Sticky Scrub Mode traps Up/Down and confirms on OK/Select/Enter
        if (isScrubbingRef.current) {
          if (eventType === 'select' || eventType === 'enter' || eventType === 'dpadCenter') {
            commitScrubbing();
          }
          return;
        }

        // D-Pad Down: first press shows timeline & transport controls
        if (eventType === 'down' || eventType === 'dpadDown') {
          setOsdVisible(true);
          resetOsdTimer();
          return;
        }

        // D-Pad Up: open quick controls & settings
        if (eventType === 'up' || eventType === 'dpadUp') {
          setActiveOverlay('quickControls');
          setOsdVisible(false);
          if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
          return;
        }

        if (eventType === 'select' || eventType === 'enter' || eventType === 'dpadCenter') {
          const swallowSelect = shouldSwallowSelectForManualReload({
            showManualReload: showManualReloadRef.current,
            paused: pausedRef.current,
            hasError,
            suppressNextSelectPause: suppressNextSelectPauseRef.current,
          });
          if (suppressNextSelectPauseRef.current) {
            suppressNextSelectPauseRef.current = false;
          }
          if (swallowSelect) {
            return;
          }
          if (activeSkipInterval && isSkipPromptVisible) {
            if (aniSkipOverlayState.primarySkip?.action === 'next' && nextEpisode) {
              skippedIntervalIdsRef.current.add(activeSkipInterval.skipId);
              setSkippedIntervalIds((prev) => new Set(prev).add(activeSkipInterval.skipId));
              handleSwitchEpisode(nextEpisode, { markCurrentCompleted: true });
              return;
            }
            handleExecuteSkip(activeSkipInterval);
            return;
          }
          if (activeSkipPrompt?.action === 'next' && isSkipPromptVisible && nextEpisode) {
            skippedIntervalIdsRef.current.add(activeSkipPrompt.promptId);
            setSkippedIntervalIds((prev) => new Set(prev).add(activeSkipPrompt.promptId));
            handleSwitchEpisode(nextEpisode, { markCurrentCompleted: true });
            return;
          }
          togglePaused();
          triggerPlayPauseAnimation();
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
      activeSkipInterval,
      activeSkipPrompt,
      aniSkipOverlayState.primarySkip?.action,
      isSkipPromptVisible,
      nextEpisode,
      handleExecuteSkip,
      handleSwitchEpisode,
      handleBackAction,
      togglePaused,
      triggerPlayPauseAnimation,
      resetOsdTimer,
      handleSeekDelta,
      handleCloseDrawer,
      clearHoldDetectTimer,
      clearReholdDetectTimer,
      clearTapDisambiguationTimer,
      clearAdvancingStopTimer,
      beginAdvancing,
      stopAdvancing,
      readCurrentScrubTimeOnJS,
      writeScrubCurrentTimeFromJS,
      scheduleLivePreviewSeek,
      scrubDirection,
      scrubElapsedMs,
      startScrubbing,
      commitScrubbing,
      cancelScrubbing,
      handleMediaSessionAction,
    ],
  );

  // Keep a ref-backed stable entrypoint so DeviceEventEmitter and web keydown
  // subscriptions never churn during 500ms playback / AniSkip state transitions.
  const remoteKeyHandlerRef = useRef<
    (evt: {
      eventType?: string;
      eventKeyAction?: number;
      isRepeat?: boolean;
      hadDown?: boolean;
      isLongPress?: boolean;
    }) => void
  >(() => {});
  useEffect(() => {
    remoteKeyHandlerRef.current = processRemoteKeyEvent;
  }, [processRemoteKeyEvent]);

  const handleRemoteKeyEvent = useCallback(
    (evt: {
      eventType?: string;
      eventKeyAction?: number;
      isRepeat?: boolean;
      hadDown?: boolean;
      isLongPress?: boolean;
    }) => {
      remoteKeyHandlerRef.current(evt);
    },
    [],
  );

  // Physical Keyboard Shortcuts Handler (Space/K = Play/Pause, J/L = ±10s/±5s, M = Mute, S = AniSkip)
  const processHardwareKeyboardEvent = useCallback(
    (evt: HardwareKeyboardEventPayload) => {
      if (!evt || evt.eventKeyAction !== 0 || evt.isEditingText) return;
      if (evt.ctrlKey || evt.altKey || evt.metaKey) return;

      const key = normalizeHardwareKeyName(evt);
      if (key === ' ' || evt.code === 'Space' || key === 'k') {
        if (evt.isRepeat) return;
        if (isScrubbingRef.current) {
          commitScrubbing();
          return;
        }
        if (!hasError) {
          togglePaused();
          triggerPlayPauseAnimation();
          if (osdVisible) resetOsdTimer();
        }
        return;
      }

      if (key === 'j' || key === 'l') {
        if (isModalActive || hasError) return;
        const dir: -1 | 1 = key === 'l' ? 1 : -1;
        if (isScrubbingRef.current) {
          const next = applyFineScrubStep(
            readCurrentScrubTimeOnJS(),
            dir,
            durationRef.current,
            SCRUB_FINE_STEP_SECONDS,
          );
          scrubDirectionRef.current = dir;
          scrubDirection.set(dir);
          writeScrubCurrentTimeFromJS(next);
          scheduleLivePreviewSeek(next, { immediate: true });
          return;
        }
        handleSeekDelta(dir * 10);
        if (osdVisible) resetOsdTimer();
        return;
      }

      if (key === 'm') {
        if (evt.isRepeat || isModalActive || hasError) return;
        setIsMuted((prev) => {
          const next = !prev;
          showNotice(next ? 'AUDIO DISATTIVATO' : 'AUDIO RIATTIVATO');
          return next;
        });
        if (osdVisible) resetOsdTimer();
        return;
      }

      if (key === 's') {
        if (evt.isRepeat || isModalActive || hasError || isScrubbingRef.current) return;
        if (isSkipPromptVisible && activeSkipPrompt) {
          if (activeSkipPrompt.action === 'next' && nextEpisode) {
            skippedIntervalIdsRef.current.add(activeSkipPrompt.promptId);
            setSkippedIntervalIds((prev) => new Set(prev).add(activeSkipPrompt.promptId));
            handleSwitchEpisode(nextEpisode, { markCurrentCompleted: true });
            return;
          }
          if (activeSkipPrompt.skip) {
            handleExecuteSkip(activeSkipPrompt.skip);
          }
        }
      }
    },
    [
      activeSkipPrompt,
      commitScrubbing,
      handleExecuteSkip,
      handleSeekDelta,
      handleSwitchEpisode,
      hasError,
      isModalActive,
      isSkipPromptVisible,
      nextEpisode,
      osdVisible,
      readCurrentScrubTimeOnJS,
      resetOsdTimer,
      scheduleLivePreviewSeek,
      scrubDirection,
      showNotice,
      togglePaused,
      triggerPlayPauseAnimation,
      writeScrubCurrentTimeFromJS,
    ],
  );

  const hardwareKeyboardHandlerRef = useRef<(evt: HardwareKeyboardEventPayload) => void>(() => {});
  useEffect(() => {
    hardwareKeyboardHandlerRef.current = processHardwareKeyboardEvent;
  }, [processHardwareKeyboardEvent]);

  const handleHardwareKeyboardEvent = useCallback((evt: HardwareKeyboardEventPayload) => {
    hardwareKeyboardHandlerRef.current(evt);
  }, []);

  // Native Hardware Key Event Listener (unified via DeviceEventEmitter 'onHWKeyEvent')
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const activeDownKeys = activeDownKeysRef.current;
    const rawHorizontalState = rawHorizontalKeyStateRef.current;
    const subscription = DeviceEventEmitter.addListener('onHWKeyEvent', (evt: any) => {
      if (!evt || !evt.eventType) return;
      const action = evt.eventKeyAction !== undefined ? Number(evt.eventKeyAction) : undefined;
      const eventType = evt.eventType;
      const horizontalResult = classifyAndNormalizeHorizontalHWKey(
        evt,
        activeDownKeys,
        rawHorizontalState,
        Date.now(),
      );
      const isHorizontalKey = horizontalResult.isHorizontalKey;

      if (isHorizontalKey) {
        if (horizontalResult.forwardEvent) {
          handleRemoteKeyEvent(horizontalResult.forwardEvent);
        }
        return;
      }

      if (action === 0) {
        activeDownKeys.add(eventType);
      } else if (action === 1) {
        if (activeDownKeys.has(eventType)) {
          activeDownKeys.delete(eventType);
          return;
        }
      }

      handleRemoteKeyEvent({ ...evt, eventKeyAction: undefined });
    });

    const hwKeyboardSubscription = DeviceEventEmitter.addListener(
      HARDWARE_KEYBOARD_EVENT,
      handleHardwareKeyboardEvent,
    );

    return () => {
      activeDownKeys.clear();
      resetRawHorizontalKeyState(rawHorizontalState);
      subscription.remove();
      hwKeyboardSubscription.remove();
    };
  }, [handleRemoteKeyEvent, handleHardwareKeyboardEvent]);

  // Playback Stall Watchdog (evaluates every 500ms while stream playback is intended)
  useEffect(() => {
    if (!activeStreamUrl || isRetrying || hasError) return;

    const watchdogTimer = setInterval(() => {
      if (!userWantsPlaybackRef.current || hasEndedRef.current) {
        if (showManualReloadRef.current) setManualReloadVisible(false);
        if (isBufferingRef.current && !hasEndedRef.current) setBufferingState(false);
        return;
      }

      const stall = evaluatePlaybackStall({
        time: currentTimeRef.current,
        duration: durationRef.current,
        lastAdvanceTime: lastAdvanceTimeRef.current,
        lastAdvanceTimestamp: lastAdvanceTimestampRef.current,
        now: Date.now(),
        userWantsPlayback: userWantsPlaybackRef.current,
        hasEnded: hasEndedRef.current,
        isScrubbing: isScrubbingRef.current || seekAccumulatorRef.current !== 0,
        playerPlaying: playerPlayingRef.current,
        playerStatus: playerStatusRef.current,
        isBuffering: isBufferingRef.current,
        softKickAttempted: softKickAttemptedRef.current,
        reloadAttempts: stallReloadAttemptsRef.current,
      });

      if (stall.advanced) {
        lastAdvanceTimeRef.current = currentTimeRef.current;
        lastAdvanceTimestampRef.current = Date.now();
        softKickAttemptedRef.current = false;
        stallReloadAttemptsRef.current = 0;
        if (showManualReloadRef.current) setManualReloadVisible(false);
        if (isBufferingRef.current) setBufferingState(false);
        return;
      }

      if (stall.nextIsBuffering !== isBufferingRef.current) {
        setBufferingState(stall.nextIsBuffering);
      }
      if (stall.showManualReload !== showManualReloadRef.current) {
        setManualReloadVisible(stall.showManualReload);
      }

      if (stall.recoveryAction === 'soft_kick') {
        softKickAttemptedRef.current = true;
        const resumeAt = currentTimeRef.current;
        if (resumeAt > 0) {
          videoRef.current?.seek(resumeAt);
        }
        videoRef.current?.resume?.();
      } else if (stall.recoveryAction === 'reload_stream') {
        stallReloadAttemptsRef.current += 1;
        softKickAttemptedRef.current = false;
        setManualReloadVisible(false);
        if (currentTimeRef.current > 1) {
          pendingResumePositionRef.current = currentTimeRef.current;
        }
        hasResumedRef.current = false;
        lastAdvanceTimestampRef.current = Date.now();
        void handleRetry();
      }
    }, 500);

    return () => clearInterval(watchdogTimer);
  }, [activeStreamUrl, isRetrying, hasError, handleRetry, setBufferingState, setManualReloadVisible]);

  // Web / Desktop / PC Emulator keyboard navigation listener
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.code === 'ArrowLeft') {
          if (!e.repeat) {
            handleRemoteKeyEvent({ eventType: 'left', eventKeyAction: 0, isRepeat: false });
          }
          return;
        }
        if (e.code === 'ArrowRight') {
          if (!e.repeat) {
            handleRemoteKeyEvent({ eventType: 'right', eventKeyAction: 0, isRepeat: false });
          }
          return;
        }
        let eventType: string | undefined;
        if (e.code === 'ArrowDown') eventType = 'down';
        else if (e.code === 'ArrowUp') eventType = 'up';
        else if (e.code === 'Enter') eventType = 'select';
        else if (e.code === 'Space') {
          e.preventDefault();
          eventType = 'playPause';
        }
        if (eventType) {
          handleRemoteKeyEvent({ eventType });
          return;
        }
        handleHardwareKeyboardEvent({
          key: e.key,
          code: e.code,
          eventKeyAction: 0,
          isRepeat: e.repeat,
          shiftKey: e.shiftKey,
          ctrlKey: e.ctrlKey,
          altKey: e.altKey,
          metaKey: e.metaKey,
        });
      };
      const handleKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'ArrowLeft') {
          handleRemoteKeyEvent({ eventType: 'left', eventKeyAction: 1, hadDown: true });
        } else if (e.code === 'ArrowRight') {
          handleRemoteKeyEvent({ eventType: 'right', eventKeyAction: 1, hadDown: true });
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
      };
    }
  }, [handleRemoteKeyEvent, handleHardwareKeyboardEvent]);

  // AppState foreground/background lifecycle sync
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        activeDownKeysRef.current.clear();
        resetRawHorizontalKeyState(rawHorizontalKeyStateRef.current);
        cancelScrubbing({ restorePosition: true });
        clearPendingPauseConfirm();
        flushRefProgressToStorageAndSync();
      } else if (nextState === 'active') {
        const snapshot = syncPlayerSnapshot({
          playerPlaying: playerPlayingRef.current,
          playerStatus: playerStatusRef.current,
          userWantsPlayback: !pausedRef.current && !hasEndedRef.current,
          hasEnded: hasEndedRef.current,
          isScrubbing: isScrubbingRef.current || seekAccumulatorRef.current !== 0,
        });
        userWantsPlaybackRef.current = snapshot.userWantsPlayback;
        setBufferingState(snapshot.isBuffering);
        softKickAttemptedRef.current = false;
        stallReloadAttemptsRef.current = 0;
        lastAdvanceTimestampRef.current = Date.now();
        if (!snapshot.isBuffering) {
          setManualReloadVisible(false);
        }
      }
    });

    return () => subscription.remove();
  }, [cancelScrubbing, clearPendingPauseConfirm, flushRefProgressToStorageAndSync, setBufferingState, setManualReloadVisible]);

  // Save on component unmount
  useEffect(() => {
    return () => {
      if (holdDetectTimerRef.current) clearTimeout(holdDetectTimerRef.current);
      if (reholdDetectTimerRef.current) clearTimeout(reholdDetectTimerRef.current);
      if (tapDisambiguationTimerRef.current) clearTimeout(tapDisambiguationTimerRef.current);
      if (advancingStopTimerRef.current) clearTimeout(advancingStopTimerRef.current);
      if (scrubLiveSeekTimerRef.current) clearTimeout(scrubLiveSeekTimerRef.current);
      if (scrubSeekSettledTimerRef.current) clearTimeout(scrubSeekSettledTimerRef.current);
      if (seekCommitTimerRef.current) clearTimeout(seekCommitTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      if (playPauseTimerRef.current) clearTimeout(playPauseTimerRef.current);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
      if (prewarmTimerRef.current) clearTimeout(prewarmTimerRef.current);
      scrubActive.set(false);
      scrubAdvancing.set(false);
      scrubFrameCallback.setActive(false);
      clearPendingPauseConfirm();

      flushRefProgressToStorageAndSync();
      mediaSessionController.release();
    };
  }, [
    clearPendingPauseConfirm,
    flushRefProgressToStorageAndSync,
    mediaSessionController,
    scrubActive,
    scrubAdvancing,
    scrubFrameCallback,
  ]);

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
          paused={paused || isScrubbing}
          rate={playbackRate}
          volume={isAudioDucked ? 0.25 : 1}
          muted={isMuted}
          disableFocus={isNativeMediaSessionSupported}
          showNotificationControls={false}
          selectedAudioTrack={
            selectedAudioTrackIndex !== null
              ? { type: SelectedTrackType.INDEX, value: selectedAudioTrackIndex }
              : undefined
          }
          resizeMode="contain"
          onLoadStart={handleLoadStart}
          onLoad={handleLoad}
          onProgress={handleProgress}
          onSeek={handleVideoSeek}
          onEnd={handleEnd}
          onError={handleVideoError}
          onBuffer={handleBuffer}
          onPlaybackStateChanged={handlePlaybackStateChanged}
          onAudioBecomingNoisy={handleAudioBecomingNoisy}
          progressUpdateInterval={500}
          style={StyleSheet.absoluteFillObject}
        />
      ) : null}

      {/* 1b. Free Video Surface Mouse Controls (Hover shows OSD; Primary click toggles Play/Pause) */}
      <View
        style={StyleSheet.absoluteFillObject}
        onPointerMove={(event: any) => {
          if (!isMousePointerEvent(event)) return;
          if (deviceTypeRef.current !== 'remotePointer') {
            setDeviceType('remotePointer');
          }
          handleUserPointerActivity();
        }}
        onPointerDown={(event: any) => {
          if (!isMousePointerEvent(event)) return;
          if (deviceTypeRef.current !== 'remotePointer') {
            setDeviceType('remotePointer');
          }
          videoPointerDownRef.current = {
            x: Number(event?.nativeEvent?.pageX ?? event?.nativeEvent?.locationX ?? 0),
            y: Number(event?.nativeEvent?.pageY ?? event?.nativeEvent?.locationY ?? 0),
          };
        }}
        onPointerCancel={() => {
          videoPointerDownRef.current = null;
        }}
        onClick={(event: any) => {
          const down = videoPointerDownRef.current;
          videoPointerDownRef.current = null;
          const endX = Number(event?.nativeEvent?.pageX ?? event?.nativeEvent?.locationX ?? 0);
          const endY = Number(event?.nativeEvent?.pageY ?? event?.nativeEvent?.locationY ?? 0);
          if (down && hasExceededDragThreshold(down.x, down.y, endX, endY)) {
            return;
          }
          if (!isPrimaryMouseClick(event)) return;
          if (hasErrorRef.current || activeOverlayRef.current !== 'none' || isScrubbingRef.current) {
            return;
          }
          event?.stopPropagation?.();
          togglePaused();
          triggerPlayPauseAnimation();
          setOsdVisible(true);
          resetOsdTimer();
        }}
      />

      {/* 2. Buffering / Loading Indicator */}
      {(isDetailBlocking || isResolvingVideo || ((isBuffering || showManualReload) && !paused)) && !hasError && (
        <View
          style={styles.bufferingOverlay}
          pointerEvents={
            showManualReload && !paused && activeOverlay === 'none' && !osdVisible ? 'auto' : 'none'
          }
        >
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.bufferingText}>
            {isDetailBlocking
              ? 'Caricamento dettagli...'
              : isResolvingVideo
              ? 'Risoluzione stream video...'
              : 'Caricamento buffer...'}
          </Text>
          {showManualReload && !paused && activeOverlay === 'none' && !osdVisible && (
            <View style={styles.bufferingReloadWrapper}>
              <TVButton
                autoFocus
                variant="primary"
                size="md"
                label="RICARICA STREAM"
                onSelect={handleManualReload}
              />
            </View>
          )}
        </View>
      )}

      {/* 3. Error Overlay */}
      <PlayerErrorOverlay
        hasError={hasError}
        videoError={videoError}
        isSourceNotFound={isSourceNotFound}
        detailServers={detailServers}
        activeServerId={activeServerId}
        onRetry={handleErrorRetry}
        onSelectServer={handleSelectServer}
        onBack={() => handleBackAction()}
      />

      {/* 4. On-Screen Display Controls (Header, Timeline, Transport, Pop, SeekBadge, Toast) */}
      <PlayerOSDControls
        visible={osdVisible && activeOverlay === 'none' && !hasError && !isScrubbing}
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
        aniSkipResults={aniSkipSettings.mode === 'disabled' ? [] : aniSkipResults}
        playPauseScale={playPauseScale}
        playPauseOpacity={playPauseOpacity}
        onBack={() => handleBackAction()}
        onPlayPause={() => {
          togglePaused();
          triggerPlayPauseAnimation();
          resetOsdTimer();
        }}
        onSwitchEpisode={handleSwitchEpisode}
        onRestart={handleRestartEpisode}
        onSeekToTime={handleDirectSeekToTime}
        onUserPointerActivity={handleUserPointerActivity}
        onOpenEpisodesDrawer={() => {
          setActiveOverlay('episodesDrawer');
          if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
        }}
      />

      {/* 4b. 60fps UI-Thread Continuous Timeline Scrubber (Sticky Fullscreen Live Preview) */}
      <PlayerTimelineScrubber
        visible={isScrubbing && !hasError && activeOverlay === 'none'}
        isPreviewSeeking={isPreviewSeeking}
        duration={duration}
        aniSkipResults={aniSkipSettings.mode === 'disabled' ? [] : aniSkipResults}
        scrubActive={scrubActive}
        scrubAdvancing={scrubAdvancing}
        scrubCurrentTime={scrubCurrentTime}
        scrubStartTime={scrubStartTime}
        scrubElapsedMs={scrubElapsedMs}
        scrubDuration={scrubDuration}
        scrubDirection={scrubDirection}
        scrubTimeEpoch={scrubTimeEpochSV}
        scrubUiAdvanced={scrubUiAdvancedSV}
        initialTargetTime={scrubInitialState.targetTime}
        initialDeltaSeconds={scrubInitialState.deltaSeconds}
        initialDirection={scrubInitialState.direction}
        onScrubUiSync={handleScrubUiSync}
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
          applyPausedState(true);
        }}
      />

      {/* 6. Episodes Drawer Overlay (D-Pad Giù) */}
      <PlayerEpisodesDrawer
        visible={activeOverlay === 'episodesDrawer'}
        isPrewarmed={isDrawerPrewarmed}
        displayAnimeTitle={displayAnimeTitle}
        detailEpisodes={detailEpisodes}
        currentEpisodeNumber={currentEpisodeNumber}
        activeDrawerEpisode={activeDrawerEpisode}
        activeDrawerThumbnail={activeDrawerThumbnail}
        activeDrawerTitle={activeDrawerTitle}
        activeDrawerSynopsis={activeDrawerSynopsis}
        activeDrawerDuration={activeDrawerDuration}
        activeDrawerAirdate={activeDrawerAirdate}
        watchProgressMap={watchProgressMap}
        drawerMetadataMap={mergedDrawerMetadata}
        seriesFallbackThumbnail={animeDetail?.banner || animeDetail?.thumbnail || ''}
        onClose={handleCloseDrawer}
        onFocusEpisode={handleFocusEpisode}
        onSelectEpisode={handleSwitchEpisode}
      />

      {/* 7. Quick Controls & Settings Overlay (D-Pad Su) */}
      <PlayerQuickControls
        visible={activeOverlay === 'quickControls'}
        playbackRate={playbackRate}
        onClose={() => {
          setActiveOverlay('none');
          setOsdVisible(false);
          if (osdTimerRef.current) clearTimeout(osdTimerRef.current);
        }}
        onSelectPlaybackRate={handleSelectPlaybackRate}
      />

      {/* 8. AniSkip Floating Skip Prompt (Manuale / Post-Credits) */}
      <PlayerSkipPrompt
        visible={isSkipPromptVisible && !hasError && activeOverlay === 'none' && !isScrubbing}
        skipType={activeSkipPrompt?.skip?.skipType}
        variant={activeSkipPrompt?.action}
        osdVisible={osdVisible}
        onPress={() => {
          if (!activeSkipPrompt) return;
          if (activeSkipPrompt.action === 'next' && nextEpisode) {
            skippedIntervalIdsRef.current.add(activeSkipPrompt.promptId);
            setSkippedIntervalIds((prev) => new Set(prev).add(activeSkipPrompt.promptId));
            handleSwitchEpisode(nextEpisode, { markCurrentCompleted: true });
            return;
          }
          if (activeSkipPrompt.skip) {
            handleExecuteSkip(activeSkipPrompt.skip);
          }
        }}
      />
    </TVScreen>
  );
};

