/**
 * KuroSync Client SDK - Type Definitions
 * Pure TypeScript, zero Node runtime dependencies.
 * 100% compatible with Hermes, React Native, Android TV, and Web browsers.
 */

import type { AnimeItem, AniSkipSettings } from '@/types';
import type {
  ContinueWatchingItem,
  WatchHistoryItem,
  WatchProgressItem,
  SearchHistoryItem,
} from '../storage';

export type { AnimeItem };

export type MalAutoSyncMode = 'off' | 'episodes' | 'completed_only';
export type MalAudioPreference = 'ask' | 'sub' | 'ita';

export const DEFAULT_MAL_WATCHING_THRESHOLD_EPISODES = 3;
export const MIN_MAL_WATCHING_THRESHOLD_EPISODES = 1;
export const MAX_MAL_WATCHING_THRESHOLD_EPISODES = 24;

export interface MalSettings {
  autoSyncMode: MalAutoSyncMode;
  autoSyncOnComplete: boolean;
  watchingThresholdEnabled: boolean;
  watchingThresholdEpisodes: number;
  audioPreference: MalAudioPreference;
}

export const DEFAULT_MAL_SETTINGS: MalSettings = {
  autoSyncMode: 'off',
  autoSyncOnComplete: false,
  watchingThresholdEnabled: false,
  watchingThresholdEpisodes: DEFAULT_MAL_WATCHING_THRESHOLD_EPISODES,
  audioPreference: 'ask',
};

/**
 * Normalizes untrusted MyAnimeList app settings so mode, completion fallback flag,
 * episode threshold (1..24), and audio preference remain consistent across clients.
 */
export function normalizeMalSettings(value: unknown): MalSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ...DEFAULT_MAL_SETTINGS };
  }

  const raw = value as Record<string, unknown>;

  const parseBooleanFlag = (input: unknown): boolean | undefined => {
    if (typeof input === 'boolean') return input;
    if (typeof input === 'number') {
      if (input === 1) return true;
      if (input === 0) return false;
      return undefined;
    }
    if (typeof input === 'string') {
      const normalized = input.trim().toLowerCase();
      if (normalized === 'true' || normalized === '1') return true;
      if (normalized === 'false' || normalized === '0') return false;
    }
    return undefined;
  };

  let autoSyncMode: MalAutoSyncMode = DEFAULT_MAL_SETTINGS.autoSyncMode;
  let inferredThresholdEnabled = false;
  if (
    raw.autoSyncMode === 'off' ||
    raw.autoSyncMode === 'episodes' ||
    raw.autoSyncMode === 'completed_only'
  ) {
    autoSyncMode = raw.autoSyncMode;
  } else if (
    raw.autoSyncMode === 'threshold' ||
    raw.autoSyncMode === 'watching_threshold'
  ) {
    autoSyncMode = 'episodes';
    inferredThresholdEnabled = true;
  } else if (typeof raw.autoSyncOnComplete === 'boolean') {
    autoSyncMode = raw.autoSyncOnComplete ? 'episodes' : 'off';
  }

  const rawThreshold = raw.watchingThresholdEpisodes;
  const numericThreshold =
    typeof rawThreshold === 'number'
      ? rawThreshold
      : typeof rawThreshold === 'string' && rawThreshold.trim().length > 0
        ? Number(rawThreshold.trim())
        : NaN;

  const watchingThresholdEpisodes = Number.isFinite(numericThreshold)
    ? Math.max(
        MIN_MAL_WATCHING_THRESHOLD_EPISODES,
        Math.min(MAX_MAL_WATCHING_THRESHOLD_EPISODES, Math.round(numericThreshold)),
      )
    : DEFAULT_MAL_SETTINGS.watchingThresholdEpisodes;

  const parsedThresholdEnabled = parseBooleanFlag(raw.watchingThresholdEnabled);
  const watchingThresholdEnabled =
    parsedThresholdEnabled !== undefined ? parsedThresholdEnabled : inferredThresholdEnabled;

  const audioPreference: MalAudioPreference =
    raw.audioPreference === 'sub' ||
    raw.audioPreference === 'ita' ||
    raw.audioPreference === 'ask'
      ? raw.audioPreference
      : DEFAULT_MAL_SETTINGS.audioPreference;

  return {
    autoSyncMode,
    autoSyncOnComplete: autoSyncMode !== 'off',
    watchingThresholdEnabled,
    watchingThresholdEpisodes,
    audioPreference,
  };
}

export interface SharedSettings {
  aniSkipSettings?: AniSkipSettings & { buttonDuration?: number };
  endingThresholdSeconds?: number;
  preferredQuality?: string;
  autoplayNext?: boolean;
  defaultServer?: string;
  tld?: string;
  customDomain?: string;
  historyRetentionDays?: number;
  searchHistoryRetentionDays?: number;
  malSettings?: MalSettings;
  search_history?: SearchHistoryItem[];
  [key: string]: any;
}

export interface ProfileItem {
  id: string;
  name: string;
  avatarColor: string;
  avatar_color?: string;
  created_at?: number;
  updated_at?: number;
}

// ============================================================================
// API DTOs (Request / Response Contracts)
// ============================================================================

export interface KuroSyncClientOptions {
  baseUrl: string;
  deviceToken?: string;
}

export interface ClientHealthResponse {
  ok: boolean;
  initialized: boolean;
  version: string;
  error?: string;
}

export interface DeviceLoginRequest {
  password: string;
  profileId: string;
  deviceName?: string;
  deviceType?: 'mobile' | 'tv' | 'web' | string;
  platform?: string;
}

export interface DeviceLoginResponse {
  ok: boolean;
  deviceToken: string;
  deviceId: string;
  profile: {
    id: string;
    name: string;
  };
}

export interface PairingStartRequest {
  deviceName: string;
  deviceType?: 'tv' | 'mobile' | string;
  platform?: string;
}

export interface PairingStartResponse {
  code: string;
  pairSecret: string;
  expiresIn: number;
  verifyUrl: string;
}

export interface PairingStatusResponse {
  status: 'pending' | 'approved' | 'expired' | 'consumed' | string;
  deviceToken?: string;
  deviceId?: string;
  profileId?: string;
  profileName?: string;
}

export interface PairingApproveRequest {
  code: string;
  profileId: string;
  deviceLabel?: string;
}

export interface PairingApproveResponse {
  ok: boolean;
  deviceId: string;
}

export interface TokenExchangeRequest {
  token: string;
  deviceName?: string;
  deviceType?: string;
  platform?: string;
}

export interface TokenExchangeResponse {
  ok: boolean;
  deviceToken: string;
  deviceId: string;
  profileId: string;
}

export interface LogoutResponse {
  ok: boolean;
  message: string;
}

export interface SwitchProfileResponse {
  ok: boolean;
  profileId: string;
  profile: ProfileItem;
}

export interface MalAuthSyncRecord {
  profileId?: string;
  clientId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  tokenType: string;
  username?: string;
  userId?: number;
  picture?: string;
  updatedAt: number;
}

export interface TombstoneItem {
  type:
    | 'favorite'
    | 'continue_watching'
    | 'watch_history'
    | 'watch_progress'
    | 'shared_settings'
    | 'search_history'
    | 'mal_auth'
    | string;
  key: string;
  deletedAt: number;
}

export interface DeltaPushDeletion {
  type:
    | 'favorite'
    | 'continue_watching'
    | 'watch_history'
    | 'watch_progress'
    | 'shared_settings'
    | 'search_history'
    | 'mal_auth'
    | string;
  key: string;
  deletedAt?: number;
}

export interface DeltaPushRequest {
  favorites?: AnimeItem[];
  continueWatching?: ContinueWatchingItem[];
  watchHistory?: WatchHistoryItem[];
  watchProgress?: WatchProgressItem[];
  sharedSettings?: Record<string, any>;
  searchHistory?: SearchHistoryItem[];
  malAuth?: MalAuthSyncRecord | null;
  deletions?: DeltaPushDeletion[];
}

export interface DeltaPushResponse {
  ok: boolean;
  serverTime: number;
  appliedCount: number;
}

export interface RemotePullResponse {
  serverTime: number;
  profile?: { id: string; name: string };
  deltas: {
    favorites: AnimeItem[];
    continueWatching: ContinueWatchingItem[];
    watchHistory: WatchHistoryItem[];
    watchProgress: WatchProgressItem[];
    sharedSettings: Record<string, any>;
    searchHistory: SearchHistoryItem[];
    malAuth?: MalAuthSyncRecord | null;
  };
  tombstones: TombstoneItem[];
}

export interface BackupExportData {
  version: number;
  exportedAt: number;
  profiles: any[];
  favorites: any[];
  continueWatching: any[];
  watchHistory: any[];
  watchProgress: any[];
  sharedSettings: any[];
  malAuth?: any[];
  tombstones: any[];
}

export interface BackupImportResponse {
  ok: boolean;
  restoredCount: number;
}

// ============================================================================
// Local Storage & Merge Engine State
// ============================================================================

export interface LocalStorageState {
  favorites: AnimeItem[];
  continueWatching: ContinueWatchingItem[];
  watchHistory: WatchHistoryItem[];
  watchProgress: WatchProgressItem[];
  sharedSettings: Record<string, any>;
  searchHistory: SearchHistoryItem[];
  malAuth?: MalAuthSyncRecord | null;
}

export interface MergeResult {
  state: LocalStorageState;
  appliedDeletions: number;
  appliedUpserts: number;
}
