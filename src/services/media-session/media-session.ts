import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';

export const MEDIA_SESSION_ACTION_EVENT = 'onMediaSessionAction';
export const MEDIA_SESSION_AUDIO_DUCK_EVENT = 'onMediaSessionAudioDuck';
export const MEDIA_SESSION_DEFAULT_SEEK_STEP_SECONDS = 10;
export const MEDIA_SESSION_PROGRESS_SYNC_THROTTLE_MS = 1000;

export type MediaSessionPlaybackStatus =
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'stopped'
  | 'error';

export interface MediaSessionMetadataInput {
  title: string;
  episodeTitle?: string;
  animeTitle: string;
  episodeNumber: number;
  totalEpisodes?: number | string | null;
  durationMs: number;
  artworkUrl?: string;
  canSkipNext: boolean;
  canSkipPrevious: boolean;
}

export interface NormalizedMediaSessionMetadata {
  title: string;
  episodeTitle: string;
  animeTitle: string;
  episodeNumber: number;
  totalEpisodes: number;
  durationMs: number;
  artworkUrl: string;
  canSkipNext: boolean;
  canSkipPrevious: boolean;
}

export interface MediaSessionPlaybackStateInput {
  state: MediaSessionPlaybackStatus;
  positionMs: number;
  bufferedPositionMs?: number;
  playbackSpeed: number;
  canSkipNext: boolean;
  canSkipPrevious: boolean;
}

export interface NormalizedMediaSessionPlaybackState {
  state: MediaSessionPlaybackStatus;
  positionMs: number;
  bufferedPositionMs: number;
  playbackSpeed: number;
  canSkipNext: boolean;
  canSkipPrevious: boolean;
}

export type MediaSessionActionEvent =
  | { action: 'play' }
  | { action: 'pause' }
  | { action: 'togglePlayPause' }
  | { action: 'stop' }
  | { action: 'seekTo'; positionSeconds: number }
  | { action: 'fastForward'; stepSeconds: number }
  | { action: 'rewind'; stepSeconds: number }
  | { action: 'skipToNext' }
  | { action: 'skipToPrevious' };

export interface MediaSessionAudioDuckEvent {
  ducked: boolean;
}

export interface KuroDeviceMediaSessionNative {
  startOrUpdateMediaSessionMetadata?: (metadata: Record<string, unknown>) => unknown;
  updateMediaSessionPlaybackState?: (state: Record<string, unknown>) => unknown;
  releaseMediaSession?: () => unknown;
}

export interface MediaSessionDeps {
  platformOs?: string;
  kuroDeviceModule?: KuroDeviceMediaSessionNative;
  now?: () => number;
  throttleMs?: number;
}

const VALID_PLAYBACK_STATUSES = new Set<MediaSessionPlaybackStatus>([
  'playing',
  'paused',
  'buffering',
  'stopped',
  'error',
]);

function resolveNativeModule(deps?: MediaSessionDeps): KuroDeviceMediaSessionNative | undefined {
  return (
    deps?.kuroDeviceModule ??
    (NativeModules?.KuroDeviceModule as KuroDeviceMediaSessionNative | undefined)
  );
}

/**
 * Returns true only on Android when KuroDeviceModule exposes MediaSessionCompat bindings.
 */
export function isMediaSessionSupported(deps?: MediaSessionDeps): boolean {
  const platformOs = deps?.platformOs ?? Platform.OS;
  if (platformOs !== 'android') return false;
  const kuroDevice = resolveNativeModule(deps);
  return Boolean(
    kuroDevice &&
      typeof kuroDevice.startOrUpdateMediaSessionMetadata === 'function' &&
      typeof kuroDevice.updateMediaSessionPlaybackState === 'function' &&
      typeof kuroDevice.releaseMediaSession === 'function',
  );
}

/**
 * Normalizes and clamps episode/anime metadata fields before crossing the native RN bridge.
 */
export function normalizeMediaSessionMetadata(
  input: MediaSessionMetadataInput,
): NormalizedMediaSessionMetadata {
  const animeTitle = typeof input.animeTitle === 'string' ? input.animeTitle.trim() : '';
  const episodeTitle = typeof input.episodeTitle === 'string' ? input.episodeTitle.trim() : '';
  const rawTitle = typeof input.title === 'string' ? input.title.trim() : '';
  const title = rawTitle || episodeTitle || animeTitle || 'KuroTV';
  const artworkUrl = typeof input.artworkUrl === 'string' ? input.artworkUrl.trim() : '';

  const episodeNumber =
    typeof input.episodeNumber === 'number' &&
    Number.isFinite(input.episodeNumber) &&
    input.episodeNumber >= 0
      ? Math.floor(input.episodeNumber)
      : 0;

  const parsedTotal = Number(input.totalEpisodes);
  const totalEpisodes =
    Number.isFinite(parsedTotal) && parsedTotal > 0 ? Math.floor(parsedTotal) : 0;

  const durationMs =
    typeof input.durationMs === 'number' && Number.isFinite(input.durationMs) && input.durationMs > 0
      ? Math.round(input.durationMs)
      : 0;

  return {
    title,
    episodeTitle,
    animeTitle: animeTitle || 'KuroTV',
    episodeNumber,
    totalEpisodes,
    durationMs,
    artworkUrl,
    canSkipNext: Boolean(input.canSkipNext),
    canSkipPrevious: Boolean(input.canSkipPrevious),
  };
}

/**
 * Normalizes playback status, clamped positions, speed, and transport availability flags.
 */
export function normalizeMediaSessionPlaybackState(
  input: MediaSessionPlaybackStateInput,
): NormalizedMediaSessionPlaybackState {
  const state: MediaSessionPlaybackStatus = VALID_PLAYBACK_STATUSES.has(input.state)
    ? input.state
    : 'paused';

  const positionMs =
    typeof input.positionMs === 'number' && Number.isFinite(input.positionMs) && input.positionMs > 0
      ? Math.round(input.positionMs)
      : 0;

  const bufferedPositionMs =
    typeof input.bufferedPositionMs === 'number' &&
    Number.isFinite(input.bufferedPositionMs) &&
    input.bufferedPositionMs > 0
      ? Math.round(input.bufferedPositionMs)
      : positionMs;

  const playbackSpeed =
    typeof input.playbackSpeed === 'number' &&
    Number.isFinite(input.playbackSpeed) &&
    input.playbackSpeed > 0
      ? Number(input.playbackSpeed.toFixed(2))
      : 1.0;

  return {
    state,
    positionMs,
    bufferedPositionMs,
    playbackSpeed,
    canSkipNext: Boolean(input.canSkipNext),
    canSkipPrevious: Boolean(input.canSkipPrevious),
  };
}

export function areMediaSessionMetadataEqual(
  prev: NormalizedMediaSessionMetadata | null,
  next: NormalizedMediaSessionMetadata,
): boolean {
  if (!prev) return false;
  return (
    prev.title === next.title &&
    prev.episodeTitle === next.episodeTitle &&
    prev.animeTitle === next.animeTitle &&
    prev.episodeNumber === next.episodeNumber &&
    prev.totalEpisodes === next.totalEpisodes &&
    prev.durationMs === next.durationMs &&
    prev.artworkUrl === next.artworkUrl &&
    prev.canSkipNext === next.canSkipNext &&
    prev.canSkipPrevious === next.canSkipPrevious
  );
}

export interface ShouldSyncPlaybackStateParams {
  prev: NormalizedMediaSessionPlaybackState | null;
  next: NormalizedMediaSessionPlaybackState;
  lastSyncedAt: number;
  now: number;
  force?: boolean;
  throttleMs?: number;
}

/**
 * Determines whether a PlaybackStateCompat update should cross the RN bridge, avoiding spam
 * during 500ms progress ticks while syncing immediately on transitions, speed changes, or seeks.
 */
export function shouldSyncMediaSessionPlaybackState(
  params: ShouldSyncPlaybackStateParams,
): boolean {
  const {
    prev,
    next,
    lastSyncedAt,
    now,
    force = false,
    throttleMs = MEDIA_SESSION_PROGRESS_SYNC_THROTTLE_MS,
  } = params;

  if (!prev || force) return true;
  if (
    prev.state !== next.state ||
    prev.playbackSpeed !== next.playbackSpeed ||
    prev.canSkipNext !== next.canSkipNext ||
    prev.canSkipPrevious !== next.canSkipPrevious
  ) {
    return true;
  }

  if (next.state === 'playing') {
    const elapsedMs = Math.max(0, now - lastSyncedAt);
    const expectedPosMs = prev.positionMs + elapsedMs * prev.playbackSpeed;
    if (Math.abs(next.positionMs - expectedPosMs) >= 1500) {
      return true;
    }
    return elapsedMs >= throttleMs;
  }

  return Math.abs(next.positionMs - prev.positionMs) >= 250;
}

function invokeNativeSafely(fn: (() => unknown) | undefined): boolean {
  if (typeof fn !== 'function') return false;
  try {
    const result = fn();
    if (result && typeof (result as Promise<unknown>).catch === 'function') {
      (result as Promise<unknown>).catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Starts or updates the Android MediaSessionCompat metadata (no-op on Web/unsupported platforms).
 */
export function startOrUpdateMediaSessionMetadata(
  metadata: MediaSessionMetadataInput,
  deps?: MediaSessionDeps,
): boolean {
  if (!isMediaSessionSupported(deps)) return false;
  const kuroDevice = resolveNativeModule(deps);
  if (!kuroDevice?.startOrUpdateMediaSessionMetadata) return false;
  const normalized = normalizeMediaSessionMetadata(metadata);
  return invokeNativeSafely(() =>
    kuroDevice.startOrUpdateMediaSessionMetadata?.(normalized as unknown as Record<string, unknown>),
  );
}

/**
 * Updates the Android MediaSessionCompat PlaybackStateCompat (no-op on Web/unsupported platforms).
 */
export function updateMediaSessionPlaybackState(
  state: MediaSessionPlaybackStateInput,
  deps?: MediaSessionDeps,
): boolean {
  if (!isMediaSessionSupported(deps)) return false;
  const kuroDevice = resolveNativeModule(deps);
  if (!kuroDevice?.updateMediaSessionPlaybackState) return false;
  const normalized = normalizeMediaSessionPlaybackState(state);
  return invokeNativeSafely(() =>
    kuroDevice.updateMediaSessionPlaybackState?.(normalized as unknown as Record<string, unknown>),
  );
}

/**
 * Releases MediaSessionCompat, abandons audio focus, and unregisters noisy receivers.
 */
export function releaseMediaSession(deps?: MediaSessionDeps): boolean {
  if (!isMediaSessionSupported(deps)) return false;
  const kuroDevice = resolveNativeModule(deps);
  if (!kuroDevice?.releaseMediaSession) return false;
  return invokeNativeSafely(() => kuroDevice.releaseMediaSession?.());
}

/**
 * Parses and validates raw native DeviceEventEmitter payloads for `onMediaSessionAction`.
 */
export function parseMediaSessionActionPayload(raw: unknown): MediaSessionActionEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.action !== 'string') return null;

  switch (obj.action) {
    case 'play':
      return { action: 'play' };
    case 'pause':
      return { action: 'pause' };
    case 'togglePlayPause':
      return { action: 'togglePlayPause' };
    case 'stop':
      return { action: 'stop' };
    case 'skipToNext':
      return { action: 'skipToNext' };
    case 'skipToPrevious':
      return { action: 'skipToPrevious' };
    case 'seekTo': {
      const rawSeconds =
        typeof obj.positionSeconds === 'number'
          ? obj.positionSeconds
          : typeof obj.positionMs === 'number'
            ? obj.positionMs / 1000
            : NaN;
      if (!Number.isFinite(rawSeconds)) return null;
      return {
        action: 'seekTo',
        positionSeconds: Math.max(0, rawSeconds),
      };
    }
    case 'fastForward': {
      const step =
        typeof obj.stepSeconds === 'number' &&
        Number.isFinite(obj.stepSeconds) &&
        obj.stepSeconds > 0
          ? obj.stepSeconds
          : MEDIA_SESSION_DEFAULT_SEEK_STEP_SECONDS;
      return { action: 'fastForward', stepSeconds: step };
    }
    case 'rewind': {
      const step =
        typeof obj.stepSeconds === 'number' &&
        Number.isFinite(obj.stepSeconds) &&
        obj.stepSeconds > 0
          ? obj.stepSeconds
          : MEDIA_SESSION_DEFAULT_SEEK_STEP_SECONDS;
      return { action: 'rewind', stepSeconds: step };
    }
    default:
      return null;
  }
}

/**
 * Subscribes to MediaSessionCompat transport & Google Assistant events emitted by KuroDeviceModule.
 */
export function subscribeMediaSessionActions(
  listener: (event: MediaSessionActionEvent) => void,
): () => void {
  if (Platform.OS !== 'android') {
    return () => {};
  }
  const sub = DeviceEventEmitter.addListener(MEDIA_SESSION_ACTION_EVENT, (raw: unknown) => {
    const parsed = parseMediaSessionActionPayload(raw);
    if (parsed) {
      listener(parsed);
    }
  });
  return () => sub.remove();
}

/**
 * Subscribes to transient audio focus ducking changes (`AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK`).
 */
export function subscribeMediaSessionAudioDuck(
  listener: (event: MediaSessionAudioDuckEvent) => void,
): () => void {
  if (Platform.OS !== 'android') {
    return () => {};
  }
  const sub = DeviceEventEmitter.addListener(MEDIA_SESSION_AUDIO_DUCK_EVENT, (raw: unknown) => {
    if (!raw || typeof raw !== 'object') return;
    const obj = raw as Record<string, unknown>;
    if (typeof obj.ducked === 'boolean') {
      listener({ ducked: obj.ducked });
    }
  });
  return () => sub.remove();
}

export interface MediaSessionController {
  syncMetadata: (metadata: MediaSessionMetadataInput) => boolean;
  syncPlaybackState: (
    state: MediaSessionPlaybackStateInput,
    options?: { force?: boolean },
  ) => boolean;
  release: () => boolean;
  reset: () => void;
}

/**
 * Creates a stateful per-player controller that diffs metadata and throttles playback state updates
 * before crossing the React Native bridge.
 */
export function createMediaSessionController(deps?: MediaSessionDeps): MediaSessionController {
  let lastMetadata: NormalizedMediaSessionMetadata | null = null;
  let lastPlaybackState: NormalizedMediaSessionPlaybackState | null = null;
  let lastStateSyncedAt = 0;

  const getNow = () => (deps?.now ? deps.now() : Date.now());

  return {
    syncMetadata(metadata: MediaSessionMetadataInput): boolean {
      const normalized = normalizeMediaSessionMetadata(metadata);
      if (areMediaSessionMetadataEqual(lastMetadata, normalized)) {
        return false;
      }
      const dispatched = startOrUpdateMediaSessionMetadata(normalized, deps);
      if (dispatched) {
        lastMetadata = normalized;
      }
      return dispatched;
    },

    syncPlaybackState(
      state: MediaSessionPlaybackStateInput,
      options?: { force?: boolean },
    ): boolean {
      const normalized = normalizeMediaSessionPlaybackState(state);
      const now = getNow();
      const shouldSync = shouldSyncMediaSessionPlaybackState({
        prev: lastPlaybackState,
        next: normalized,
        lastSyncedAt: lastStateSyncedAt,
        now,
        force: options?.force,
        throttleMs: deps?.throttleMs ?? MEDIA_SESSION_PROGRESS_SYNC_THROTTLE_MS,
      });
      if (!shouldSync) {
        return false;
      }
      const dispatched = updateMediaSessionPlaybackState(normalized, deps);
      if (dispatched) {
        lastPlaybackState = normalized;
        lastStateSyncedAt = now;
      }
      return dispatched;
    },

    release(): boolean {
      lastMetadata = null;
      lastPlaybackState = null;
      lastStateSyncedAt = 0;
      return releaseMediaSession(deps);
    },

    reset(): void {
      lastMetadata = null;
      lastPlaybackState = null;
      lastStateSyncedAt = 0;
    },
  };
}
