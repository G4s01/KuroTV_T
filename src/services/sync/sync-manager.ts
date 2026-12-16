import {
  AppStorage,
  StorageKeys,
  type SaveProgressPayload,
  type WatchProgressItem,
  type WatchHistoryItem,
} from '../storage';
import { KuroSyncClient } from './client';
import { mergeLocalAndRemote } from './merge';
import { getDeviceMetadata, resolveDevicePlatformInfo } from './device-info';
import {
  normalizeMalSettings,
  type DeltaPushRequest,
  type LocalStorageState,
  type MalAuthSyncRecord,
  type MalSettings,
  type PairingStartResponse,
  type ProfileItem,
} from './types';

export const DEFAULT_SYNC_SERVER_URL = '';
export const KUROSYNC_GITHUB_REPO_URL = 'https://github.com/G4s01/KuroTV_S';
export const PLAYBACK_SYNC_DEBOUNCE_MS = 45000;

const SERVER_URL_BACKUP_KEY = 'sync.server_url_backup';

export interface SyncStatus {
  isConnected: boolean;
  isSyncing: boolean;
  serverUrl: string;
  profileName: string;
  profileId: string;
  lastSyncTime: number | null;
  lastError: string | null;
  pendingCount: number;
}

export interface TvPairingPollResult {
  ok: boolean;
  status: 'pending' | 'approved' | 'expired' | 'consumed' | 'error';
  isExpired?: boolean;
  deviceId?: string;
  profileId?: string;
  profileName?: string;
  message?: string;
  syncOk?: boolean;
  syncError?: string;
}

export interface MalSyncBridge {
  getActiveScope?: () => string;
  getAuthRecordForScope?: (scopeId: string) => MalAuthSyncRecord | null;
  applyRemoteAuthRecordForScope?: (
    scopeId: string,
    record: MalAuthSyncRecord | null | undefined,
    options?: { notify?: boolean }
  ) => boolean;
  getMalSettingsForScope?: (scopeId: string) => MalSettings | null;
  applyRemoteMalSettingsForScope?: (
    scopeId: string,
    settings: Partial<MalSettings> | null | undefined,
    options?: { notify?: boolean }
  ) => boolean;
  clearProfileDataForScope?: (scopeId: string) => void;
  onSyncScopeChanged?: () => void;
  onSyncPullSuccess?: () => void;
}

let registeredMalBridge: MalSyncBridge | null = null;

export function registerMalSyncBridge(bridge: MalSyncBridge | null): void {
  registeredMalBridge = bridge;
}

function getDefaultMalProfileScope(): string {
  if (registeredMalBridge?.getActiveScope) {
    return registeredMalBridge.getActiveScope();
  }
  return AppStorage.getActiveMalScopeId();
}

function getDefaultMalAuthRecordForScope(scopeId: string): MalAuthSyncRecord | null {
  if (registeredMalBridge?.getAuthRecordForScope) {
    return registeredMalBridge.getAuthRecordForScope(scopeId);
  }
  const cleanScope = scopeId?.trim();
  if (!cleanScope || cleanScope === 'local') return null;

  const session = AppStorage.getObject<{
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    tokenType?: string;
    username?: string;
    userId?: number;
    picture?: string;
    updatedAt?: number;
  }>(AppStorage.getMalScopedStorageKey(StorageKeys.MAL_AUTH_SESSION, cleanScope));

  if (!session?.accessToken || !session?.refreshToken) {
    return null;
  }

  const storedClientId = (
    AppStorage.getString(AppStorage.getMalScopedStorageKey(StorageKeys.MAL_CLIENT_ID, cleanScope)) ||
    ''
  ).trim();
  const envClientId =
    typeof process !== 'undefined' && process.env
      ? (process.env.EXPO_PUBLIC_MAL_CLIENT_ID || '').trim()
      : '';
  const clientId = storedClientId || envClientId;
  if (!clientId) {
    return null;
  }

  return {
    profileId: cleanScope,
    clientId,
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: typeof session.expiresAt === 'number' ? session.expiresAt : 0,
    tokenType: session.tokenType || 'Bearer',
    username: session.username,
    userId: session.userId,
    picture: session.picture,
    updatedAt:
      typeof session.updatedAt === 'number' && session.updatedAt > 0 ? session.updatedAt : 0,
  };
}

function applyDefaultRemoteMalAuthRecordForScope(
  scopeId: string,
  record: MalAuthSyncRecord | null | undefined,
  options?: { notify?: boolean }
): boolean {
  if (registeredMalBridge?.applyRemoteAuthRecordForScope) {
    return registeredMalBridge.applyRemoteAuthRecordForScope(scopeId, record, options);
  }
  const cleanScope = scopeId?.trim();
  if (!cleanScope || cleanScope === 'local') return false;

  const sessionKey = AppStorage.getMalScopedStorageKey(StorageKeys.MAL_AUTH_SESSION, cleanScope);
  const clientIdKey = AppStorage.getMalScopedStorageKey(StorageKeys.MAL_CLIENT_ID, cleanScope);

  if (!record || !record.accessToken || !record.refreshToken) {
    const hadSession = Boolean(AppStorage.getObject(sessionKey));
    if (hadSession) {
      AppStorage.remove(sessionKey);
      AppStorage.remove(AppStorage.getMalScopedStorageKey(StorageKeys.MAL_LIST_CACHE, cleanScope));
      AppStorage.remove(AppStorage.getMalScopedStorageKey(StorageKeys.MAL_PENDING_UPDATES, cleanScope));
      AppStorage.remove(AppStorage.getMalScopedStorageKey(StorageKeys.MAL_LAST_SYNC_TIME, cleanScope));
      return true;
    }
    return false;
  }

  const prevSession = AppStorage.getObject<{
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    tokenType?: string;
    username?: string;
    userId?: number;
    picture?: string;
    updatedAt?: number;
  }>(sessionKey);
  const prevClientId = (AppStorage.getString(clientIdKey) || '').trim();
  const nextClientId = (record.clientId || '').trim();

  const unchanged =
    prevSession?.accessToken === record.accessToken &&
    prevSession?.refreshToken === record.refreshToken &&
    prevSession?.expiresAt === record.expiresAt &&
    (prevSession?.tokenType || 'Bearer') === (record.tokenType || 'Bearer') &&
    prevSession?.username === record.username &&
    prevSession?.userId === record.userId &&
    prevSession?.picture === record.picture &&
    prevSession?.updatedAt === record.updatedAt &&
    (!nextClientId || prevClientId === nextClientId);

  if (nextClientId) {
    AppStorage.setString(clientIdKey, nextClientId);
  }
  AppStorage.setObject(sessionKey, {
    accessToken: record.accessToken,
    refreshToken: record.refreshToken,
    expiresAt: typeof record.expiresAt === 'number' ? record.expiresAt : 0,
    tokenType: record.tokenType || 'Bearer',
    username: record.username,
    userId: record.userId,
    picture: record.picture,
    updatedAt:
      typeof record.updatedAt === 'number' && record.updatedAt > 0
        ? record.updatedAt
        : Date.now(),
  });

  // On TV, initialize MAL auto-sync to 'episodes' by default when inheriting MAL auth via KuroSync
  // and no manual MAL_SETTINGS have been configured yet for this profile scope.
  const settingsKey = AppStorage.getMalScopedStorageKey(StorageKeys.MAL_SETTINGS, cleanScope);
  if (AppStorage.getObject(settingsKey) === null) {
    AppStorage.setObject(settingsKey, {
      autoSyncMode: 'episodes',
      autoSyncOnComplete: true,
      watchingThresholdEnabled: false,
      watchingThresholdEpisodes: 3,
      audioPreference: 'ask',
    });
  }

  return !unchanged;
}

function getDefaultMalSettingsForScope(scopeId: string): MalSettings | null {
  if (registeredMalBridge?.getMalSettingsForScope) {
    return registeredMalBridge.getMalSettingsForScope(scopeId);
  }
  const cleanScope = scopeId?.trim();
  if (!cleanScope || cleanScope === 'local') return null;
  const raw = AppStorage.getObject<unknown>(
    AppStorage.getMalScopedStorageKey(StorageKeys.MAL_SETTINGS, cleanScope)
  );
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  return normalizeMalSettings(raw);
}

function applyDefaultRemoteMalSettingsForScope(
  scopeId: string,
  settings: Partial<MalSettings> | null | undefined,
  options?: { notify?: boolean }
): boolean {
  if (registeredMalBridge?.applyRemoteMalSettingsForScope) {
    return registeredMalBridge.applyRemoteMalSettingsForScope(scopeId, settings, options);
  }
  const cleanScope = scopeId?.trim();
  if (!cleanScope || cleanScope === 'local') return false;
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    return false;
  }
  const next = normalizeMalSettings(settings);
  const key = AppStorage.getMalScopedStorageKey(StorageKeys.MAL_SETTINGS, cleanScope);
  const prevRaw = AppStorage.getObject<unknown>(key);
  const prev =
    prevRaw && typeof prevRaw === 'object' && !Array.isArray(prevRaw)
      ? normalizeMalSettings(prevRaw)
      : null;

  const unchanged =
    prev !== null &&
    prev.autoSyncMode === next.autoSyncMode &&
    prev.autoSyncOnComplete === next.autoSyncOnComplete &&
    prev.watchingThresholdEnabled === next.watchingThresholdEnabled &&
    prev.watchingThresholdEpisodes === next.watchingThresholdEpisodes &&
    prev.audioPreference === next.audioPreference;

  AppStorage.setObject(key, next);
  return !unchanged;
}

function clearDefaultSyncedMalProfileData(scopeId: string): void {
  if (registeredMalBridge?.clearProfileDataForScope) {
    registeredMalBridge.clearProfileDataForScope(scopeId);
    return;
  }
  const cleanScope = scopeId?.trim();
  if (!cleanScope || cleanScope === 'local') return;
  AppStorage.remove(AppStorage.getMalScopedStorageKey(StorageKeys.MAL_AUTH_SESSION, cleanScope));
  AppStorage.remove(AppStorage.getMalScopedStorageKey(StorageKeys.MAL_LIST_CACHE, cleanScope));
  AppStorage.remove(AppStorage.getMalScopedStorageKey(StorageKeys.MAL_PENDING_UPDATES, cleanScope));
  AppStorage.remove(AppStorage.getMalScopedStorageKey(StorageKeys.MAL_LAST_SYNC_TIME, cleanScope));
}

function notifyMalScopeChanged(): void {
  try {
    registeredMalBridge?.onSyncScopeChanged?.();
  } catch {
    // Non-fatal
  }
}

export function isSyncAuthError(err?: string | null, status?: number): boolean {
  if (status === 401 || status === 403) return true;
  if (!err) return false;
  const lower = err.toLowerCase();
  return (
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('unauthorized') ||
    lower.includes('forbidden') ||
    lower.includes('token non valido') ||
    lower.includes('sessione scaduta')
  );
}

function computeIsEpisodeCompleted(
  currentTime: number,
  duration: number,
  explicitCompleted?: boolean
): boolean {
  if (explicitCompleted) return true;
  if (duration <= 0) return false;
  const percentage = Math.min(100, Math.round((currentTime / duration) * 100));
  if (percentage >= 90) return true;

  const rawEndingThreshold = AppStorage.getEndingThreshold();
  const endingThreshold =
    typeof rawEndingThreshold === 'number' && Number.isFinite(rawEndingThreshold)
      ? rawEndingThreshold
      : 90;

  return (
    endingThreshold > 0 &&
    duration - currentTime <= endingThreshold &&
    currentTime > 30
  );
}

function sanitizePushPayload(
  payload: DeltaPushRequest,
  includeMalAuth = AppStorage.getSyncServerSupportsMalAuth()
): DeltaPushRequest {
  const sanitized: DeltaPushRequest = { ...payload };

  if (includeMalAuth && sanitized.malAuth) {
    const ma = sanitized.malAuth;
    if (ma.clientId && ma.accessToken && ma.refreshToken) {
      sanitized.malAuth = {
        profileId: ma.profileId,
        clientId: ma.clientId.trim(),
        accessToken: ma.accessToken,
        refreshToken: ma.refreshToken,
        expiresAt: typeof ma.expiresAt === 'number' ? ma.expiresAt : 0,
        tokenType: ma.tokenType || 'Bearer',
        username: ma.username,
        userId: ma.userId,
        picture: ma.picture,
        updatedAt:
          typeof ma.updatedAt === 'number' && ma.updatedAt > 0 ? ma.updatedAt : Date.now(),
      };
    } else {
      delete sanitized.malAuth;
    }
  } else {
    delete sanitized.malAuth;
  }

  if (Array.isArray(sanitized.favorites)) {
    sanitized.favorites = sanitized.favorites.map((f) => ({
      ...f,
      title: f.title || 'Anime',
      thumbnail: f.thumbnail || '',
      link: f.link || '',
      genres: Array.isArray(f.genres) ? f.genres : [],
      updatedAt: f.updatedAt || Date.now(),
    }));
  }

  if (Array.isArray(sanitized.continueWatching)) {
    sanitized.continueWatching = sanitized.continueWatching.map((c) => ({
      ...c,
      title: c.title || 'Anime',
      thumbnail: c.thumbnail || '',
      episodeId: c.episodeId || '',
      episodeNumber: typeof c.episodeNumber === 'number' ? c.episodeNumber : 1,
      position: typeof c.position === 'number' ? c.position : 0,
      duration: typeof c.duration === 'number' ? c.duration : 0,
      percentage: typeof c.percentage === 'number' ? c.percentage : 0,
      isCaughtUp: Boolean(c.isCaughtUp),
      updatedAt: c.updatedAt || Date.now(),
    }));
  }

  if (Array.isArray(sanitized.watchHistory)) {
    sanitized.watchHistory = sanitized.watchHistory.map((h) => ({
      ...h,
      title: h.title || 'Anime',
      thumbnail: h.thumbnail || '',
      episodeId: h.episodeId || '',
      episodeNumber: typeof h.episodeNumber === 'number' ? h.episodeNumber : 1,
      position: typeof h.position === 'number' ? h.position : 0,
      duration: typeof h.duration === 'number' ? h.duration : 0,
      progressPercent: typeof h.progressPercent === 'number' ? h.progressPercent : 0,
      isCompleted: Boolean(h.isCompleted),
      updatedAt: h.updatedAt || Date.now(),
    }));
  }

  if (Array.isArray(sanitized.watchProgress)) {
    sanitized.watchProgress = sanitized.watchProgress.map((p) => ({
      ...p,
      animeTitle: p.animeTitle || 'Anime',
      thumbnail: p.thumbnail || '',
      episodeId: p.episodeId || '',
      episodeNumber: typeof p.episodeNumber === 'number' ? p.episodeNumber : 1,
      currentTime: typeof p.currentTime === 'number' ? p.currentTime : 0,
      duration: typeof p.duration === 'number' ? p.duration : 0,
      percentage: typeof p.percentage === 'number' ? p.percentage : 0,
      isCompleted: Boolean(p.isCompleted),
      updatedAt: p.updatedAt || Date.now(),
    }));
  }

  if (Array.isArray(sanitized.searchHistory)) {
    sanitized.searchHistory = sanitized.searchHistory
      .filter((s) => s && typeof s.query === 'string' && s.query.trim().length > 0)
      .map((s) => ({
        query: s.query.trim(),
        timestamp: typeof s.timestamp === 'number' && s.timestamp > 0 ? s.timestamp : Date.now(),
      }));
  }

  if (
    sanitized.sharedSettings &&
    typeof sanitized.sharedSettings === 'object' &&
    !Array.isArray(sanitized.sharedSettings)
  ) {
    const nextSharedSettings: Record<string, any> = { ...sanitized.sharedSettings };
    if ('malSettings' in nextSharedSettings) {
      if (
        nextSharedSettings.malSettings &&
        typeof nextSharedSettings.malSettings === 'object' &&
        !Array.isArray(nextSharedSettings.malSettings)
      ) {
        nextSharedSettings.malSettings = normalizeMalSettings(nextSharedSettings.malSettings);
      } else {
        delete nextSharedSettings.malSettings;
      }
    }
    sanitized.sharedSettings = nextSharedSettings;
  }

  if (Array.isArray(sanitized.deletions)) {
    const validTypes = new Set([
      'favorite',
      'continue_watching',
      'watch_history',
      'watch_progress',
      'shared_settings',
      'search_history',
    ]);
    if (includeMalAuth) {
      validTypes.add('mal_auth');
    }
    sanitized.deletions = sanitized.deletions
      .filter((d) => d && typeof d.key === 'string' && validTypes.has(d.type))
      .map((d) => ({
        type: d.type,
        key: d.key,
        deletedAt: typeof d.deletedAt === 'number' && d.deletedAt > 0 ? d.deletedAt : Date.now(),
      }));
  }

  return sanitized;
}

function hasSanitizedDeltaContent(payload: DeltaPushRequest): boolean {
  return Boolean(
    (payload.favorites && payload.favorites.length > 0) ||
      (payload.continueWatching && payload.continueWatching.length > 0) ||
      (payload.watchHistory && payload.watchHistory.length > 0) ||
      (payload.watchProgress && payload.watchProgress.length > 0) ||
      (payload.sharedSettings && Object.keys(payload.sharedSettings).length > 0) ||
      (payload.searchHistory && payload.searchHistory.length > 0) ||
      payload.malAuth ||
      (payload.deletions && payload.deletions.length > 0)
  );
}

class SyncManagerClass {
  private client: KuroSyncClient;
  private isSyncing = false;
  private lastError: string | null = null;
  private lastErrorStatus: number | undefined = undefined;
  private listeners = new Set<(status: SyncStatus) => void>();
  private lastKnownServerUrl = '';

  // Auto-sync debouncing & periodic poll
  private autoSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private periodicSyncTimer: ReturnType<typeof setInterval> | null = null;

  // Playback debounce tracking (45-60s)
  private lastPlaybackPushTime = 0;
  private lastPlaybackPos = 0;
  private pendingPlaybackPayload: (SaveProgressPayload & {
    currentTime: number;
    duration: number;
    isCompleted?: boolean;
  }) | null = null;

  constructor() {
    let serverUrl = (AppStorage.getString(StorageKeys.SYNC_SERVER_URL) || '').trim();
    if (!serverUrl) {
      serverUrl = (
        AppStorage.getString(SERVER_URL_BACKUP_KEY) || DEFAULT_SYNC_SERVER_URL
      ).trim();
      if (serverUrl) {
        AppStorage.setString(StorageKeys.SYNC_SERVER_URL, serverUrl);
      }
    }
    const deviceToken = AppStorage.getString(StorageKeys.SYNC_DEVICE_TOKEN);

    if (serverUrl) {
      this.lastKnownServerUrl = serverUrl;
      AppStorage.setString(SERVER_URL_BACKUP_KEY, serverUrl);
    }

    this.client = new KuroSyncClient({
      baseUrl: serverUrl,
      deviceToken: deviceToken || undefined,
    });

    // Warm native device platform info asynchronously (non-blocking)
    resolveDevicePlatformInfo().catch(() => {});

    // Auto-sync on local storage mutations (Favorites, History, Searches, AniSkip, Settings)
    AppStorage.addMutationListener((type) => {
      // Playback progress mutations are debounced 45-60s during video playback
      if (type === 'watchProgress') return;
      if (
        this.pendingPlaybackPayload !== null &&
        (type === 'watchHistory' || type === 'continueWatching')
      ) {
        return;
      }
      this.scheduleAutoSync(1500);
    });

    // Reset in-memory SyncManager state if storage is wiped (e.g. Reset Dati App or test clearAll)
    AppStorage.addStorageListener(() => {
      const hasUrl = Boolean(
        AppStorage.getString(StorageKeys.SYNC_SERVER_URL) ||
          AppStorage.getString(SERVER_URL_BACKUP_KEY)
      );
      const hasToken = Boolean(AppStorage.getString(StorageKeys.SYNC_DEVICE_TOKEN));
      if (!hasUrl && !hasToken && (this.lastKnownServerUrl || this.client.getDeviceToken())) {
        this.cancelAutoSync();
        this.stopPeriodicSync();
        this.lastKnownServerUrl = '';
        this.client.setBaseUrl('');
        this.client.setDeviceToken(undefined);
        this.pendingPlaybackPayload = null;
        this.lastPlaybackPushTime = 0;
        this.lastPlaybackPos = 0;
        this.lastPullDeltaTime = 0;
        this.lastError = null;
        this.lastErrorStatus = undefined;
        this.isSyncing = false;
      }
    });
  }

  scheduleAutoSync(delayMs = 1500): void {
    if (!this.isConnected()) return;
    if (this.autoSyncTimer) {
      clearTimeout(this.autoSyncTimer);
    }
    this.autoSyncTimer = setTimeout(() => {
      this.autoSyncTimer = null;
      if (this.isConnected() && !this.isSyncing) {
        this.pushPending(false).catch(() => {});
      }
    }, delayMs);
  }

  cancelAutoSync(): void {
    if (this.autoSyncTimer) {
      clearTimeout(this.autoSyncTimer);
      this.autoSyncTimer = null;
    }
  }

  startPeriodicSync(intervalMs = 60000): void {
    this.stopPeriodicSync();
    this.periodicSyncTimer = setInterval(() => {
      if (this.isConnected() && !this.isSyncing) {
        this.pullDelta().catch(() => {});
      }
    }, intervalMs);
  }

  stopPeriodicSync(): void {
    if (this.periodicSyncTimer) {
      clearInterval(this.periodicSyncTimer);
      this.periodicSyncTimer = null;
    }
  }

  private persistServerUrl(url: string): string {
    const cleanUrl = url.trim().replace(/\/+$/, '');
    if (!cleanUrl) return '';
    this.lastKnownServerUrl = cleanUrl;
    this.client.setBaseUrl(cleanUrl);
    AppStorage.setString(StorageKeys.SYNC_SERVER_URL, cleanUrl);
    AppStorage.setString(SERVER_URL_BACKUP_KEY, cleanUrl);
    return cleanUrl;
  }

  private clearAuthCredentialsOnAuthFailure(): void {
    AppStorage.remove(StorageKeys.SYNC_DEVICE_TOKEN);
    AppStorage.remove(StorageKeys.SYNC_DEVICE_ID);
    AppStorage.remove(StorageKeys.SYNC_PROFILE_ID);
    AppStorage.remove(StorageKeys.SYNC_PROFILE_NAME);
    AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, false);
    this.client.setDeviceToken(undefined);
    notifyMalScopeChanged();
  }

  private ensureClientConfigured(): void {
    let serverUrl = (AppStorage.getString(StorageKeys.SYNC_SERVER_URL) || '').trim();
    if (!serverUrl) {
      serverUrl = (AppStorage.getString(SERVER_URL_BACKUP_KEY) || '').trim();
      if (serverUrl) {
        AppStorage.setString(StorageKeys.SYNC_SERVER_URL, serverUrl);
      }
    }
    if (!serverUrl && this.lastKnownServerUrl) {
      serverUrl = this.lastKnownServerUrl;
      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, serverUrl);
      AppStorage.setString(SERVER_URL_BACKUP_KEY, serverUrl);
    }
    if (!serverUrl && this.client.getBaseUrl()) {
      serverUrl = this.client.getBaseUrl();
      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, serverUrl);
      AppStorage.setString(SERVER_URL_BACKUP_KEY, serverUrl);
    }

    if (serverUrl) {
      this.lastKnownServerUrl = serverUrl;
      if (this.client.getBaseUrl() !== serverUrl) {
        this.client.setBaseUrl(serverUrl);
      }
    }

    const token = AppStorage.getString(StorageKeys.SYNC_DEVICE_TOKEN)?.trim();
    if (token && this.client.getDeviceToken() !== token) {
      this.client.setDeviceToken(token);
    }
  }

  private notify(): void {
    const currentStatus = this.getStatus();
    for (const listener of this.listeners) {
      try {
        listener(currentStatus);
      } catch {
        // Safe listener catch
      }
    }
  }

  addSyncListener(listener: (status: SyncStatus) => void): () => void {
    this.listeners.add(listener);
    try {
      listener(this.getStatus());
    } catch {
      // Safe fallback
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  getStatus(): SyncStatus {
    this.ensureClientConfigured();
    const deviceToken = AppStorage.getString(StorageKeys.SYNC_DEVICE_TOKEN);
    const serverUrl = (
      AppStorage.getString(StorageKeys.SYNC_SERVER_URL) ||
      this.lastKnownServerUrl ||
      this.client.getBaseUrl() ||
      DEFAULT_SYNC_SERVER_URL
    ).trim();
    const profileName = AppStorage.getString(StorageKeys.SYNC_PROFILE_NAME) || 'Principale';
    const profileId = AppStorage.getString(StorageKeys.SYNC_PROFILE_ID) || '';
    const lastSyncTime = AppStorage.getNumber(StorageKeys.SYNC_LAST_TIME) || null;

    const pendingDeletions = AppStorage.getPendingSyncDeletions();
    const pendingMutations = AppStorage.getPendingSyncMutations();
    let pendingCount = pendingDeletions.length;
    for (const key of Object.keys(pendingMutations)) {
      const val = pendingMutations[key];
      if (Array.isArray(val)) pendingCount += val.length;
      else if (val && typeof val === 'object') pendingCount += 1;
    }

    const isConnected = Boolean(
      deviceToken &&
        deviceToken.trim().length > 0 &&
        serverUrl &&
        serverUrl.length > 0
    );

    return {
      isConnected,
      isSyncing: this.isSyncing,
      serverUrl,
      profileName,
      profileId,
      lastSyncTime,
      lastError: this.lastError,
      pendingCount,
    };
  }

  isConnected(): boolean {
    this.ensureClientConfigured();
    const token = AppStorage.getString(StorageKeys.SYNC_DEVICE_TOKEN);
    const serverUrl =
      AppStorage.getString(StorageKeys.SYNC_SERVER_URL) ||
      this.lastKnownServerUrl ||
      this.client.getBaseUrl();
    return Boolean(
      token &&
        token.trim().length > 0 &&
        serverUrl &&
        serverUrl.trim().length > 0
    );
  }

  getServerUrl(): string {
    this.ensureClientConfigured();
    return (
      AppStorage.getString(StorageKeys.SYNC_SERVER_URL) ||
      this.lastKnownServerUrl ||
      this.client.getBaseUrl() ||
      DEFAULT_SYNC_SERVER_URL
    ).trim();
  }

  getClient(): KuroSyncClient {
    this.ensureClientConfigured();
    return this.client;
  }

  // --------------------------------------------------------------------------
  // Profile-Scoped Sync Cursor Management
  // --------------------------------------------------------------------------

  getLastSyncTimestamp(profileId?: string): number {
    const targetId = profileId || AppStorage.getString(StorageKeys.SYNC_PROFILE_ID) || '';
    return AppStorage.getProfileLastSyncTimestamp(targetId);
  }

  setLastSyncTimestamp(timestamp: number, profileId?: string): void {
    const targetId = profileId || AppStorage.getString(StorageKeys.SYNC_PROFILE_ID) || '';
    AppStorage.setProfileLastSyncTimestamp(targetId, timestamp);
  }

  resetLastSyncTimestamp(profileId?: string): void {
    const targetId = profileId || AppStorage.getString(StorageKeys.SYNC_PROFILE_ID) || '';
    AppStorage.clearProfileLastSyncTimestamp(targetId);
  }

  // --------------------------------------------------------------------------
  // TV Simple-Login Pairing Flow (Requester side: POST /api/pair/start + GET /api/pair/status)
  // --------------------------------------------------------------------------

  async startTvPairing(serverUrl?: string): Promise<
    ({ ok: true } & PairingStartResponse) | { ok: false; message: string }
  > {
    const targetUrl = (serverUrl ?? this.getServerUrl()).trim();
    const cleanUrl = this.persistServerUrl(targetUrl);
    if (!cleanUrl) {
      return { ok: false, message: "L'URL del server KuroSync è richiesto" };
    }

    try {
      await resolveDevicePlatformInfo();
    } catch {
      // Non-fatal fallback
    }

    try {
      const metadata = getDeviceMetadata();
      const res = await this.client.startTvPairing({
        deviceName: metadata.deviceName,
        deviceType: metadata.deviceType,
        platform: metadata.platform,
      });

      this.lastError = null;
      this.lastErrorStatus = undefined;
      return {
        ok: true,
        code: res.code,
        pairSecret: res.pairSecret,
        expiresIn: res.expiresIn,
        verifyUrl: res.verifyUrl,
      };
    } catch (err: any) {
      const message = err?.message || 'Impossibile avviare il pairing TV';
      this.lastError = message;
      this.lastErrorStatus = err?.status;
      this.notify();
      return { ok: false, message };
    }
  }

  async pollTvPairing(
    code: string,
    pairSecret: string,
    options?: { skipInitialSync?: boolean }
  ): Promise<TvPairingPollResult> {
    const cleanCode = (code || '').trim().toUpperCase();
    if (!cleanCode || !pairSecret) {
      return { ok: false, status: 'error', message: 'Parametri di pairing mancanti' };
    }

    this.ensureClientConfigured();
    const serverUrl = this.getServerUrl();

    try {
      const res = await this.client.pollTvPairing(cleanCode, pairSecret);

      if (res.status === 'pending') {
        return { ok: true, status: 'pending' };
      }

      if (res.status === 'expired') {
        return {
          ok: false,
          status: 'expired',
          isExpired: true,
          message: 'Il codice PIN è scaduto. Generane uno nuovo.',
        };
      }

      if (res.status === 'consumed') {
        return {
          ok: false,
          status: 'consumed',
          message: 'Il codice di associazione è già stato utilizzato.',
        };
      }

      if (res.status === 'approved' && res.deviceToken) {
        const activeProfileId = res.profileId || 'default';
        const activeProfileName = res.profileName || 'Principale';

        AppStorage.setString(StorageKeys.SYNC_SERVER_URL, serverUrl);
        AppStorage.setString(SERVER_URL_BACKUP_KEY, serverUrl);
        AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, res.deviceToken);
        if (res.deviceId) {
          AppStorage.setString(StorageKeys.SYNC_DEVICE_ID, res.deviceId);
        }
        AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, activeProfileId);
        AppStorage.setString(StorageKeys.SYNC_PROFILE_NAME, activeProfileName);
        AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, true);
        this.resetLastSyncTimestamp(activeProfileId);
        this.client.setDeviceToken(res.deviceToken);
        notifyMalScopeChanged();

        if (options?.skipInitialSync) {
          this.isSyncing = false;
          this.lastError = null;
          this.notify();
          return {
            ok: true,
            status: 'approved',
            deviceId: res.deviceId,
            profileId: activeProfileId,
            profileName: activeProfileName,
          };
        }

        // Immediate bootstrap pullDelta(0)
        const syncRes = await this.performFullSync(0, true);
        if (!syncRes.ok && isSyncAuthError(syncRes.error, (syncRes as any).status)) {
          this.clearAuthCredentialsOnAuthFailure();
          this.isSyncing = false;
          this.lastError = syncRes.error || 'Token pairing non autorizzato';
          this.notify();
          return {
            ok: false,
            status: 'error',
            message: this.lastError,
          };
        }

        this.isSyncing = false;
        this.lastError = syncRes.ok ? null : (syncRes.error || null);
        this.notify();
        return {
          ok: true,
          status: 'approved',
          deviceId: res.deviceId,
          profileId: activeProfileId,
          profileName: activeProfileName,
          syncOk: syncRes.ok,
          syncError: syncRes.error,
        };
      }

      return {
        ok: false,
        status: 'error',
        message: 'Risposta inattesa dal server KuroSync',
      };
    } catch (err: any) {
      const status = err?.status;
      const msg = String(err?.message || 'Errore verifica pairing');
      const isExpired = status === 410 || msg.toLowerCase().includes('expired');
      return {
        ok: false,
        status: isExpired ? 'expired' : 'error',
        isExpired,
        message: msg,
      };
    }
  }

  // --------------------------------------------------------------------------
  // Direct Token & Master Password Connection Methods
  // --------------------------------------------------------------------------

  async connectWithToken(
    serverUrl: string,
    token: string,
    profileId?: string,
    profileName?: string
  ): Promise<{ ok: boolean; isExpiredQr?: boolean; message?: string }> {
    if (!token || !token.trim()) {
      return { ok: false, message: 'Token non valido o vuoto' };
    }

    const cleanUrl = this.persistServerUrl(serverUrl);
    if (!cleanUrl) {
      return { ok: false, message: 'URL del server KuroSync non specificato' };
    }
    this.client.setDeviceToken(token.trim());

    try {
      this.isSyncing = true;
      this.lastError = null;
      this.lastErrorStatus = undefined;
      this.notify();

      await resolveDevicePlatformInfo().catch(() => {});
      const metadata = getDeviceMetadata();

      let finalToken = token.trim();
      let activeDeviceId: string | undefined;
      let activeProfileId = profileId;
      let activeProfileName = profileName;
      const isExplicitQr = finalToken.startsWith('qr_');

      try {
        const exchangeRes = await this.client.exchangeToken({
          token: finalToken,
          deviceName: metadata.deviceName,
          deviceType: metadata.deviceType,
          platform: metadata.platform,
        });
        if (exchangeRes.ok && exchangeRes.deviceToken) {
          finalToken = exchangeRes.deviceToken;
          activeDeviceId = exchangeRes.deviceId;
          this.client.setDeviceToken(finalToken);
          if (exchangeRes.profileId) {
            activeProfileId = exchangeRes.profileId;
          }
        }
      } catch (err: any) {
        const status = err?.status;
        const msg = String(err?.message || '').toLowerCase();
        const isExpiredOrConsumed =
          status === 410 ||
          msg.includes('410') ||
          msg.includes('scaduto') ||
          msg.includes('expired') ||
          msg.includes('già utilizzato') ||
          msg.includes('already consumed') ||
          (status === 404 && isExplicitQr);

        if (isExpiredOrConsumed) {
          this.isSyncing = false;
          this.lastError =
            'Il token o codice di associazione è scaduto o è già stato utilizzato.';
          this.notify();
          return {
            ok: false,
            isExpiredQr: true,
            message: this.lastError,
          };
        }

        if (isExplicitQr) {
          this.isSyncing = false;
          this.lastError = err?.message || 'Scambio token fallito';
          this.notify();
          return {
            ok: false,
            message: this.lastError || undefined,
          };
        }
        // Otherwise treat as direct deviceToken
      }

      let profiles: ProfileItem[] = [];
      try {
        profiles = await this.client.listProfiles();
      } catch {
        // Non-blocking
      }

      if (profiles.length > 0) {
        if (activeProfileId) {
          const match = profiles.find((p) => p.id === activeProfileId);
          if (match) activeProfileName = match.name;
        } else {
          activeProfileId = profiles[0].id;
          activeProfileName = profiles[0].name;
        }
      }

      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, cleanUrl);
      AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, finalToken);
      if (activeDeviceId) AppStorage.setString(StorageKeys.SYNC_DEVICE_ID, activeDeviceId);
      if (activeProfileId) AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, activeProfileId);
      if (activeProfileName) AppStorage.setString(StorageKeys.SYNC_PROFILE_NAME, activeProfileName);
      AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, true);
      this.resetLastSyncTimestamp(activeProfileId);
      notifyMalScopeChanged();

      // Trigger initial full sync
      const syncRes = await this.performFullSync(0, true);
      if (!syncRes.ok && isSyncAuthError(syncRes.error, (syncRes as any).status)) {
        this.clearAuthCredentialsOnAuthFailure();
        this.isSyncing = false;
        this.lastError = syncRes.error || 'Token non autorizzato';
        this.notify();
        return { ok: false, message: this.lastError };
      }

      this.isSyncing = false;
      this.notify();
      return { ok: true };
    } catch (err: any) {
      this.isSyncing = false;
      this.lastError = err?.message || 'Connessione al server fallita';
      this.lastErrorStatus = err?.status;
      this.notify();
      return { ok: false, message: this.lastError || undefined };
    }
  }

  /**
   * Retrieves profiles for Netflix-style profile selector prior to login (POST /api/auth/profiles)
   */
  async listProfilesWithPassword(serverUrl: string, password: string): Promise<ProfileItem[]> {
    const cleanUrl = this.persistServerUrl(serverUrl);
    if (!cleanUrl) {
      throw new Error("L'URL del server KuroSync è richiesto");
    }
    if (!password || !password.trim()) {
      throw new Error('La master password è richiesta');
    }
    return this.client.listProfilesWithPassword(password.trim());
  }

  /**
   * Performs direct device login with a selected profile ID (POST /api/auth/device-login)
   */
  async loginDeviceWithProfile(params: {
    serverUrl: string;
    password: string;
    profileId: string;
    profileName?: string;
  }): Promise<{ ok: boolean; message?: string }> {
    const { serverUrl, password, profileId, profileName } = params;
    const cleanUrl = this.persistServerUrl(serverUrl);
    if (!cleanUrl) {
      return { ok: false, message: "L'URL del server KuroSync è richiesto" };
    }
    if (!password || !password.trim()) {
      return { ok: false, message: 'La master password è richiesta' };
    }
    if (!profileId) {
      return { ok: false, message: 'Il profilo è richiesto' };
    }

    this.client.setDeviceToken(undefined);

    try {
      this.isSyncing = true;
      this.lastError = null;
      this.lastErrorStatus = undefined;
      this.notify();

      await resolveDevicePlatformInfo().catch(() => {});
      const metadata = getDeviceMetadata();

      const loginRes = await this.client.loginDevice({
        password: password.trim(),
        profileId,
        deviceName: metadata.deviceName,
        deviceType: metadata.deviceType,
        platform: metadata.platform,
      });

      const token = loginRes.deviceToken;
      if (!token) {
        throw new Error('Nessun token restituito dal server');
      }

      const activeProfileId = loginRes.profile?.id || profileId;
      const activeProfileName = loginRes.profile?.name || profileName || 'Principale';

      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, cleanUrl);
      AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, token);
      if (loginRes.deviceId) {
        AppStorage.setString(StorageKeys.SYNC_DEVICE_ID, loginRes.deviceId);
      }
      AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, activeProfileId);
      AppStorage.setString(StorageKeys.SYNC_PROFILE_NAME, activeProfileName);
      AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, true);
      this.resetLastSyncTimestamp(activeProfileId);
      notifyMalScopeChanged();

      this.client.setDeviceToken(token);

      // Initial full sync with pullDelta(0)
      const syncRes = await this.performFullSync(0, true);
      if (!syncRes.ok && isSyncAuthError(syncRes.error, (syncRes as any).status)) {
        this.clearAuthCredentialsOnAuthFailure();
        this.isSyncing = false;
        this.lastError = syncRes.error || 'Autenticazione fallita';
        this.notify();
        return { ok: false, message: this.lastError };
      }

      this.isSyncing = false;
      this.notify();
      return { ok: true };
    } catch (err: any) {
      this.isSyncing = false;
      this.lastError = err?.message || 'Autenticazione fallita';
      this.lastErrorStatus = err?.status;
      this.notify();
      return { ok: false, message: this.lastError || undefined };
    }
  }

  async connectWithPassword(
    serverUrl: string,
    password: string,
    profileId?: string
  ): Promise<{ ok: boolean; profile?: any; message?: string }> {
    if (!password || !password.trim()) {
      return { ok: false, message: 'La master password è richiesta' };
    }

    const cleanUrl = this.persistServerUrl(serverUrl);
    if (!cleanUrl) {
      return { ok: false, message: "L'URL del server KuroSync è richiesto" };
    }
    this.client.setDeviceToken(undefined);

    try {
      this.isSyncing = true;
      this.lastError = null;
      this.lastErrorStatus = undefined;
      this.notify();

      await resolveDevicePlatformInfo().catch(() => {});
      const metadata = getDeviceMetadata();

      let targetProfileId = profileId;
      let targetProfileName = 'Principale';

      if (!targetProfileId) {
        try {
          const profiles = await this.client.listProfilesWithPassword(password.trim());
          if (profiles && profiles.length > 0) {
            targetProfileId = profiles[0].id;
            targetProfileName = profiles[0].name;
          }
        } catch {
          // Fallback if endpoint not supported
        }
      }

      let loginRes: any;
      if (targetProfileId) {
        loginRes = await this.client.loginDevice({
          password: password.trim(),
          profileId: targetProfileId,
          deviceName: metadata.deviceName,
          deviceType: metadata.deviceType,
          platform: metadata.platform,
        });
      } else {
        loginRes = await this.client.loginWithPassword(password.trim());
      }

      const token = loginRes.deviceToken || loginRes.token;
      if (!token) {
        throw new Error('Nessun token restituito dal server');
      }

      const activeProfileId = loginRes.profile?.id || loginRes.profileId || targetProfileId;
      const activeProfileName = loginRes.profile?.name || targetProfileName;

      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, cleanUrl);
      AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, token);
      if (loginRes.deviceId) AppStorage.setString(StorageKeys.SYNC_DEVICE_ID, loginRes.deviceId);
      if (activeProfileId) AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, activeProfileId);
      if (activeProfileName) AppStorage.setString(StorageKeys.SYNC_PROFILE_NAME, activeProfileName);
      AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, true);
      this.resetLastSyncTimestamp(activeProfileId);
      notifyMalScopeChanged();

      this.client.setDeviceToken(token);

      const syncRes = await this.performFullSync(0, true);
      if (!syncRes.ok && isSyncAuthError(syncRes.error, (syncRes as any).status)) {
        this.clearAuthCredentialsOnAuthFailure();
        this.isSyncing = false;
        this.lastError = syncRes.error || 'Autenticazione fallita';
        this.notify();
        return { ok: false, message: this.lastError };
      }

      this.isSyncing = false;
      this.notify();
      return { ok: true, profile: loginRes.profile };
    } catch (err: any) {
      this.isSyncing = false;
      this.lastError = err?.message || 'Autenticazione fallita';
      this.lastErrorStatus = err?.status;
      this.notify();
      return { ok: false, message: this.lastError || undefined };
    }
  }

  async disconnect(): Promise<void> {
    try {
      this.ensureClientConfigured();
      if (this.client.getDeviceToken()) {
        await this.client.logout();
      }
    } catch {
      // Invalidate local credentials even when offline or token already revoked
    } finally {
      const disconnectingProfileId = AppStorage.getString(StorageKeys.SYNC_PROFILE_ID)?.trim();
      if (disconnectingProfileId) {
        clearDefaultSyncedMalProfileData(disconnectingProfileId);
      }
      this.cancelAutoSync();
      this.stopPeriodicSync();
      this.pendingPlaybackPayload = null;
      this.lastPlaybackPushTime = 0;
      this.lastPlaybackPos = 0;
      AppStorage.remove(StorageKeys.SYNC_DEVICE_TOKEN);
      AppStorage.remove(StorageKeys.SYNC_DEVICE_ID);
      AppStorage.remove(StorageKeys.SYNC_PROFILE_ID);
      AppStorage.remove(StorageKeys.SYNC_PROFILE_NAME);
      this.resetLastSyncTimestamp();
      AppStorage.clearKnownTombstones();
      AppStorage.remove(StorageKeys.SYNC_LAST_TIME);
      AppStorage.remove(StorageKeys.SYNC_IS_ENABLED);
      AppStorage.remove('sync.master_password');
      AppStorage.clearPendingSyncMutations();
      AppStorage.clearPendingSyncDeletions();

      this.client.setDeviceToken(undefined);
      this.lastError = null;
      this.lastErrorStatus = undefined;
      this.isSyncing = false;
      notifyMalScopeChanged();
      this.notify();
    }
  }

  // --------------------------------------------------------------------------
  // Profile Management
  // --------------------------------------------------------------------------

  async listProfiles(): Promise<ProfileItem[]> {
    if (!this.isConnected()) return [];
    this.ensureClientConfigured();
    return this.client.listProfiles();
  }

  async listProfilesWithRetries(
    maxRetries = 2,
    onRetry?: (attempt: number, maxRetries: number, error: string) => void
  ): Promise<{
    ok: boolean;
    profiles: ProfileItem[];
    error?: string;
    wasLoggedOut?: boolean;
  }> {
    if (!this.isConnected()) {
      return { ok: false, profiles: [], error: 'KuroSync non collegato' };
    }

    this.ensureClientConfigured();

    let lastError = '';
    let lastStatus: number | undefined;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (attempt > 0) {
        if (onRetry) {
          onRetry(attempt, maxRetries, lastError);
        }
        this.lastError = `Tentativo ${attempt}/${maxRetries}: ${lastError}`;
        this.notify();
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      try {
        const profiles = await this.client.listProfiles();
        this.lastError = null;
        this.lastErrorStatus = undefined;
        this.notify();
        return { ok: true, profiles };
      } catch (err: any) {
        lastError = err?.message || 'Impossibile recuperare i profili';
        lastStatus = err?.status;
        if (isSyncAuthError(lastError, lastStatus)) {
          break;
        }
      }
    }

    if (isSyncAuthError(lastError, lastStatus)) {
      await this.disconnect();
      return {
        ok: false,
        profiles: [],
        error: lastError || 'Sessione o token KuroSync non autorizzati',
        wasLoggedOut: true,
      };
    }

    return {
      ok: false,
      profiles: [],
      error: lastError || 'Connessione a KuroSync fallita dopo diversi tentativi',
      wasLoggedOut: false,
    };
  }

  async switchProfile(profileId: string, profileName?: string): Promise<boolean> {
    if (!this.isConnected() || !profileId) return false;

    this.ensureClientConfigured();

    try {
      this.isSyncing = true;
      this.lastError = null;
      this.lastErrorStatus = undefined;
      this.notify();

      this.cancelAutoSync();

      // Best-effort flush of pending changes for the previous profile before switching
      if (this.pendingPlaybackPayload) {
        this.commitPlaybackPayload();
      }
      const prevPendingDeletions = AppStorage.getPendingSyncDeletions();
      const prevPendingMutations = AppStorage.getPendingSyncMutations();
      if (prevPendingDeletions.length > 0 || Object.keys(prevPendingMutations).length > 0) {
        try {
          const prevSupportsMalAuth = AppStorage.getSyncServerSupportsMalAuth();
          const preSwitchPayload = sanitizePushPayload(
            {
              ...prevPendingMutations,
              deletions: prevPendingDeletions,
            },
            prevSupportsMalAuth
          );
          if (
            Array.isArray(prevPendingMutations.searchHistory) ||
            prevPendingDeletions.some((d) => d.type === 'search_history')
          ) {
            preSwitchPayload.searchHistory = AppStorage.getSearchHistory();
          }
          if (hasSanitizedDeltaContent(preSwitchPayload)) {
            await this.client.pushDelta(preSwitchPayload);
            AppStorage.removePendingSyncDeletions(preSwitchPayload.deletions || []);
            AppStorage.removePendingSyncMutations(preSwitchPayload);
          }
        } catch {
          // Non-blocking: continue switching profile safely
        }
      }

      // 1. Switch device binding on backend (POST /api/auth/switch-profile)
      const switchRes = await this.client.switchProfile(profileId);
      const activeName = profileName || switchRes.profile?.name || 'Profilo';

      // 2. Perform complete pull (since = 0) before mutating local MMKV state
      const pullRes = await this.client.pullDelta(0);
      const serverSupportsMalAuth = Boolean(pullRes?.deltas && 'malAuth' in pullRes.deltas);
      AppStorage.setSyncServerSupportsMalAuth(serverSupportsMalAuth);

      const existingTargetMalAuth = serverSupportsMalAuth
        ? getDefaultMalAuthRecordForScope(profileId)
        : undefined;

      // 3. Clear pending mutations, deletions and known tombstones from previous profile
      AppStorage.clearPendingSyncMutations();
      AppStorage.clearPendingSyncDeletions();
      AppStorage.clearKnownTombstones();
      if (Array.isArray(pullRes.tombstones) && pullRes.tombstones.length > 0) {
        AppStorage.recordKnownTombstones(pullRes.tombstones);
      }

      // 4. Update local MMKV storage profile binding
      AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, profileId);
      AppStorage.setString(StorageKeys.SYNC_PROFILE_NAME, activeName);

      // 5. Merge into empty local state so only the new profile's items exist
      const emptyLocalState: LocalStorageState = {
        favorites: [],
        continueWatching: [],
        watchHistory: [],
        watchProgress: [],
        sharedSettings: {},
        searchHistory: [],
        ...(serverSupportsMalAuth ? { malAuth: existingTargetMalAuth } : {}),
      };
      const { state: mergedState } = mergeLocalAndRemote(emptyLocalState, pullRes);

      // 6. Save newly active profile's library to MMKV
      AppStorage.setObject(StorageKeys.FAVORITES, mergedState.favorites);
      AppStorage.setObject(StorageKeys.CONTINUE_WATCHING, mergedState.continueWatching);
      AppStorage.setObject(StorageKeys.WATCH_HISTORY, mergedState.watchHistory.slice(0, 100));

      const oldProgress = AppStorage.getAllWatchProgress();
      for (const op of oldProgress) {
        AppStorage.remove(`${StorageKeys.WATCH_PROGRESS_PREFIX}${op.animeId}.${op.episodeNumber}`);
      }
      for (const p of mergedState.watchProgress) {
        AppStorage.setObject(`${StorageKeys.WATCH_PROGRESS_PREFIX}${p.animeId}.${p.episodeNumber}`, p);
      }

      AppStorage.setObject(StorageKeys.SEARCH_HISTORY, mergedState.searchHistory.slice(0, 50));
      if (mergedState.sharedSettings && Object.keys(mergedState.sharedSettings).length > 0) {
        const { malSettings: mergedMalSettings, ...appSharedSettings } = mergedState.sharedSettings;
        if (Object.keys(appSharedSettings).length > 0) {
          // isRemoteSync = true -> zero spurious pushes back to the newly selected profile!
          AppStorage.saveSettings(appSharedSettings, true);
        }
        if (
          mergedMalSettings &&
          typeof mergedMalSettings === 'object' &&
          !Array.isArray(mergedMalSettings)
        ) {
          applyDefaultRemoteMalSettingsForScope(profileId, mergedMalSettings, { notify: false });
        }
      }
      if (serverSupportsMalAuth) {
        applyDefaultRemoteMalAuthRecordForScope(profileId, mergedState.malAuth ?? null, {
          notify: false,
        });
      }

      this.setLastSyncTimestamp(pullRes.serverTime, profileId);
      AppStorage.setNumber(StorageKeys.SYNC_LAST_TIME, Date.now());
      AppStorage.notifyStorageChanged();
      notifyMalScopeChanged();

      this.isSyncing = false;
      this.notify();
      return true;
    } catch (err: any) {
      this.isSyncing = false;
      this.lastError = err?.message || 'Cambio profilo fallito';
      this.lastErrorStatus = err?.status;
      this.notify();
      return false;
    }
  }

  /**
   * Switches profile with automated retries.
   * Calls disconnect() ONLY on authentication errors (401/403), NEVER on network/5xx errors.
   */
  async switchProfileWithRetries(
    profileId: string,
    profileName?: string,
    maxRetries = 2,
    onRetry?: (attempt: number, maxRetries: number, error: string) => void
  ): Promise<{
    ok: boolean;
    error?: string;
    wasLoggedOut?: boolean;
  }> {
    if (!this.isConnected() || !profileId) {
      return { ok: false, error: 'KuroSync non collegato o profilo non valido' };
    }

    let lastError = '';
    let lastStatus: number | undefined;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (attempt > 0) {
        if (onRetry) {
          onRetry(attempt, maxRetries, lastError);
        }
        this.lastError = `Tentativo ${attempt}/${maxRetries}: ${lastError}`;
        this.notify();
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      const success = await this.switchProfile(profileId, profileName);
      if (success) {
        return { ok: true };
      }
      lastError = this.getStatus().lastError || 'Passaggio al profilo fallito';
      lastStatus = this.lastErrorStatus;
      if (isSyncAuthError(lastError, lastStatus)) {
        break;
      }
    }

    if (isSyncAuthError(lastError, lastStatus)) {
      await this.disconnect();
      return {
        ok: false,
        error: lastError || 'Sessione o token KuroSync non autorizzati',
        wasLoggedOut: true,
      };
    }

    return {
      ok: false,
      error: lastError || 'Passaggio al profilo fallito dopo diversi tentativi',
      wasLoggedOut: false,
    };
  }

  // --------------------------------------------------------------------------
  // Synchronization Core (Pull + Merge + Push)
  // --------------------------------------------------------------------------

  async performFullSync(
    forcedSince?: number,
    allowNestedSync = false
  ): Promise<{
    ok: boolean;
    upserts: number;
    deletions: number;
    error?: string;
    status?: number;
  }> {
    if (!this.isConnected()) {
      return { ok: false, upserts: 0, deletions: 0, error: 'KuroSync non collegato' };
    }

    this.ensureClientConfigured();

    if (this.isSyncing && !allowNestedSync) {
      return { ok: true, upserts: 0, deletions: 0 };
    }

    try {
      this.isSyncing = true;
      this.lastError = null;
      this.lastErrorStatus = undefined;
      this.notify();

      if (this.pendingPlaybackPayload) {
        this.commitPlaybackPayload();
      }

      const since =
        forcedSince !== undefined ? forcedSince : this.getLastSyncTimestamp();

      // 1. Pull deltas from server
      const remotePull = await this.client.pullDelta(since);
      const serverSupportsMalAuth = Boolean(remotePull?.deltas && 'malAuth' in remotePull.deltas);
      AppStorage.setSyncServerSupportsMalAuth(serverSupportsMalAuth);

      if (Array.isArray(remotePull.tombstones) && remotePull.tombstones.length > 0) {
        AppStorage.recordKnownTombstones(remotePull.tombstones);
        AppStorage.prunePendingMutationsAgainstTombstones(remotePull.tombstones);
      }

      // 2. Read local MMKV state
      const settings = AppStorage.getSettings();
      const aniSkip = AppStorage.getAniSkipSettings();
      const activeScopeId = getDefaultMalProfileScope();
      const sharedSettings: Record<string, any> = {
        aniSkipSettings: aniSkip,
        endingThresholdSeconds: settings.endingThresholdSeconds,
        preferredQuality: settings.preferredQuality,
        autoplayNext: settings.autoplayNext,
        defaultServer: settings.defaultServer,
        tld: settings.tld,
        customDomain: settings.customDomain,
        historyRetentionDays: settings.historyRetentionDays,
        searchHistoryRetentionDays: settings.searchHistoryRetentionDays,
      };
      const localMalSettings = getDefaultMalSettingsForScope(activeScopeId);
      if (localMalSettings) {
        sharedSettings.malSettings = localMalSettings;
      }

      const localMalAuth = serverSupportsMalAuth
        ? getDefaultMalAuthRecordForScope(activeScopeId)
        : undefined;

      const localState: LocalStorageState = {
        favorites: AppStorage.getFavorites(),
        continueWatching: AppStorage.getContinueWatching(),
        watchHistory: AppStorage.getWatchHistory(),
        watchProgress: AppStorage.getAllWatchProgress(),
        sharedSettings,
        searchHistory: AppStorage.getSearchHistory(),
        ...(serverSupportsMalAuth ? { malAuth: localMalAuth } : {}),
      };

      // 3. Merge local and remote
      const pendingDeletionsBeforeMerge = AppStorage.getPendingSyncDeletions();
      const pendingMutationsBeforeMerge = AppStorage.getPendingSyncMutations();
      const knownTombstones = AppStorage.getKnownTombstones();

      const { state: mergedState, appliedDeletions, appliedUpserts } = mergeLocalAndRemote(
        localState,
        remotePull,
        pendingDeletionsBeforeMerge,
        pendingMutationsBeforeMerge,
        knownTombstones
      );

      // 4. Save merged results back to MMKV
      AppStorage.setObject(StorageKeys.FAVORITES, mergedState.favorites);
      AppStorage.setObject(StorageKeys.CONTINUE_WATCHING, mergedState.continueWatching);
      AppStorage.setObject(StorageKeys.WATCH_HISTORY, mergedState.watchHistory.slice(0, 100));

      for (const t of remotePull.tombstones || []) {
        if (t.type === 'watch_progress') {
          const parts = t.key.split(':');
          if (parts.length === 2) {
            AppStorage.remove(`${StorageKeys.WATCH_PROGRESS_PREFIX}${parts[0]}.${parts[1]}`);
          }
        }
      }
      for (const p of mergedState.watchProgress) {
        AppStorage.setObject(`${StorageKeys.WATCH_PROGRESS_PREFIX}${p.animeId}.${p.episodeNumber}`, p);
      }

      AppStorage.setObject(StorageKeys.SEARCH_HISTORY, mergedState.searchHistory.slice(0, 50));

      let malSettingsChanged = false;
      if (mergedState.sharedSettings && Object.keys(mergedState.sharedSettings).length > 0) {
        const { malSettings: mergedMalSettings, ...appSharedSettings } = mergedState.sharedSettings;
        if (Object.keys(appSharedSettings).length > 0) {
          AppStorage.saveSettings(appSharedSettings, true);
        }
        if (
          activeScopeId !== 'local' &&
          mergedMalSettings &&
          typeof mergedMalSettings === 'object' &&
          !Array.isArray(mergedMalSettings)
        ) {
          malSettingsChanged = applyDefaultRemoteMalSettingsForScope(
            activeScopeId,
            mergedMalSettings,
            { notify: false }
          );
        }
      }
      let malAuthChanged = false;
      if (serverSupportsMalAuth && activeScopeId !== 'local') {
        malAuthChanged = applyDefaultRemoteMalAuthRecordForScope(
          activeScopeId,
          mergedState.malAuth ?? null,
          { notify: false }
        );
      }
      if (malAuthChanged || malSettingsChanged) {
        notifyMalScopeChanged();
      }
      AppStorage.notifyStorageChanged();

      // 5. Gather and push pending local changes
      const pendingDeletions = AppStorage.getPendingSyncDeletions();
      const pendingMutations = AppStorage.getPendingSyncMutations();
      const hasPending =
        pendingDeletions.length > 0 || Object.keys(pendingMutations).length > 0;

      let pushPayload: DeltaPushRequest;
      if (since === 0) {
        const shouldBootstrapPushMalAuth = Boolean(
          serverSupportsMalAuth &&
            mergedState.malAuth &&
            (!remotePull.deltas?.malAuth ||
              (mergedState.malAuth.updatedAt || 0) > (remotePull.deltas.malAuth.updatedAt || 0) ||
              Boolean(pendingMutations.malAuth))
        );
        pushPayload = sanitizePushPayload(
          {
            favorites: mergedState.favorites,
            continueWatching: mergedState.continueWatching,
            watchHistory: mergedState.watchHistory,
            watchProgress: mergedState.watchProgress,
            sharedSettings: mergedState.sharedSettings,
            searchHistory: mergedState.searchHistory,
            ...(shouldBootstrapPushMalAuth ? { malAuth: mergedState.malAuth } : {}),
            deletions: pendingDeletions,
          },
          serverSupportsMalAuth
        );
      } else if (hasPending) {
        const hasSearchChanges =
          Array.isArray(pendingMutations.searchHistory) ||
          pendingDeletions.some((d) => d.type === 'search_history');

        pushPayload = sanitizePushPayload(
          {
            ...pendingMutations,
            deletions: pendingDeletions,
          },
          serverSupportsMalAuth
        );
        if (hasSearchChanges) {
          pushPayload.searchHistory = mergedState.searchHistory;
        }
      } else {
        pushPayload = {};
      }

      let newServerTime = remotePull.serverTime;
      if (since === 0 || hasSanitizedDeltaContent(pushPayload)) {
        const pushRes = await this.client.pushDelta(pushPayload);
        if (pushRes.serverTime) {
          newServerTime = pushRes.serverTime;
        }
        AppStorage.removePendingSyncDeletions(pushPayload.deletions || []);
        AppStorage.removePendingSyncMutations(pushPayload);
      }

      this.setLastSyncTimestamp(newServerTime);
      AppStorage.setNumber(StorageKeys.SYNC_LAST_TIME, Date.now());

      this.isSyncing = false;
      this.notify();

      try {
        registeredMalBridge?.onSyncPullSuccess?.();
      } catch {
        // Non-fatal
      }

      return {
        ok: true,
        upserts: appliedUpserts,
        deletions: appliedDeletions,
      };
    } catch (err: any) {
      this.isSyncing = false;
      this.lastError = err?.message || 'Sincronizzazione fallita';
      this.lastErrorStatus = err?.status;
      this.notify();
      return {
        ok: false,
        upserts: 0,
        deletions: 0,
        error: this.lastError || undefined,
        status: err?.status,
      };
    }
  }

  async performFullSyncWithRetries(
    maxRetries = 2,
    onRetry?: (attempt: number, maxRetries: number, error: string) => void
  ): Promise<{
    ok: boolean;
    upserts: number;
    deletions: number;
    error?: string;
    wasLoggedOut?: boolean;
  }> {
    if (!this.isConnected()) {
      return { ok: false, upserts: 0, deletions: 0, error: 'KuroSync non collegato' };
    }

    let syncRes = await this.performFullSync();
    if (syncRes.ok) {
      return syncRes;
    }

    let lastError = syncRes.error || 'Errore di sincronizzazione';
    let lastStatus = syncRes.status;

    if (isSyncAuthError(lastError, lastStatus)) {
      await this.disconnect();
      return {
        ok: false,
        upserts: 0,
        deletions: 0,
        error: lastError,
        wasLoggedOut: true,
      };
    }

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      if (onRetry) {
        onRetry(attempt, maxRetries, lastError);
      }
      this.lastError = `Tentativo ${attempt}/${maxRetries}: ${lastError}`;
      this.notify();

      await new Promise((resolve) => setTimeout(resolve, 1200));

      syncRes = await this.performFullSync();
      if (syncRes.ok) {
        return syncRes;
      }
      lastError = syncRes.error || lastError;
      lastStatus = syncRes.status;

      if (isSyncAuthError(lastError, lastStatus)) {
        await this.disconnect();
        return {
          ok: false,
          upserts: 0,
          deletions: 0,
          error: lastError,
          wasLoggedOut: true,
        };
      }
    }

    return {
      ok: false,
      upserts: 0,
      deletions: 0,
      error: lastError || 'Impossibile connettersi a KuroSync dopo diversi tentativi',
      wasLoggedOut: false,
    };
  }

  private lastPullDeltaTime = 0;

  async pullDelta(): Promise<{ ok: boolean; upserts: number; deletions: number; error?: string }> {
    this.lastPullDeltaTime = Date.now();
    return this.performFullSync();
  }

  async pullDeltaIfNeeded(
    minIntervalMs = 15000
  ): Promise<{ ok: boolean; upserts: number; deletions: number; error?: string }> {
    if (!this.isConnected()) {
      return { ok: false, upserts: 0, deletions: 0, error: 'Non collegato' };
    }
    const now = Date.now();
    if (now - this.lastPullDeltaTime < minIntervalMs) {
      return { ok: true, upserts: 0, deletions: 0 };
    }
    return this.pullDelta();
  }

  private commitPlaybackPayload(): void {
    if (!this.pendingPlaybackPayload) return;

    const p = this.pendingPlaybackPayload;
    this.pendingPlaybackPayload = null;
    this.lastPlaybackPushTime = Date.now();
    this.lastPlaybackPos = p.currentTime;

    const now = Date.now();
    const isCompleted = computeIsEpisodeCompleted(p.currentTime, p.duration, p.isCompleted);
    const percentage =
      p.duration > 0 ? Math.min(100, Math.round((p.currentTime / p.duration) * 100)) : 0;

    const watchProgressItem: WatchProgressItem = {
      animeId: p.animeId,
      animeTitle: p.animeTitle || p.title || 'Anime',
      thumbnail: p.thumbnail || '',
      episodeId: p.episodeId || '',
      episodeNumber: p.episodeNumber,
      totalEpisodes: p.totalEpisodes,
      currentTime: p.currentTime,
      duration: p.duration,
      percentage,
      isCompleted,
      updatedAt: now,
      dataId: p.dataId,
      serverId: p.serverId,
    };
    AppStorage.recordSyncMutation('watchProgress', watchProgressItem);

    const historyItem: WatchHistoryItem = {
      animeId: p.animeId,
      title: p.animeTitle || p.title || 'Anime',
      thumbnail: p.thumbnail || '',
      episodeId: p.episodeId || '',
      episodeNumber: p.episodeNumber,
      position: p.currentTime,
      duration: p.duration,
      progressPercent: percentage,
      isCompleted,
      updatedAt: now,
      dataId: p.dataId,
      serverId: p.serverId,
    };
    AppStorage.recordSyncMutation('watchHistory', historyItem);

    const totalStr = String(p.totalEpisodes ?? '').trim();
    const isOngoing = totalStr.includes('?') || Boolean(p.isOngoing);
    const isConcluded = Boolean(isCompleted && !p.nextEpisode && !isOngoing);
    if (isConcluded) {
      AppStorage.recordSyncDeletion('continue_watching', p.animeId);
    } else {
      const currentCw = AppStorage.getContinueWatching().find((c) => c.animeId === p.animeId);
      if (currentCw) {
        AppStorage.recordSyncMutation('continueWatching', currentCw);
      }
    }
  }

  async pushPending(force = false): Promise<{ ok: boolean; error?: string }> {
    this.cancelAutoSync();
    this.ensureClientConfigured();
    if (!this.isConnected()) return { ok: false, error: 'Non collegato' };
    if (this.isSyncing) return { ok: true };

    if (this.pendingPlaybackPayload) {
      this.commitPlaybackPayload();
    }

    const pendingDeletions = AppStorage.getPendingSyncDeletions();
    const pendingMutations = AppStorage.getPendingSyncMutations();

    if (!force && pendingDeletions.length === 0 && Object.keys(pendingMutations).length === 0) {
      return { ok: true };
    }

    try {
      this.isSyncing = true;
      this.notify();

      const hasSearchChanges =
        Array.isArray(pendingMutations.searchHistory) ||
        pendingDeletions.some((d) => d.type === 'search_history');

      const serverSupportsMalAuth = AppStorage.getSyncServerSupportsMalAuth();
      const pushPayload: DeltaPushRequest = sanitizePushPayload(
        {
          ...pendingMutations,
          deletions: pendingDeletions,
        },
        serverSupportsMalAuth
      );

      if (hasSearchChanges) {
        pushPayload.searchHistory = AppStorage.getSearchHistory();
      }

      if (!force && !hasSanitizedDeltaContent(pushPayload)) {
        return { ok: true };
      }

      await this.client.pushDelta(pushPayload);

      AppStorage.removePendingSyncDeletions(pushPayload.deletions || []);
      AppStorage.removePendingSyncMutations(pushPayload);
      AppStorage.setNumber(StorageKeys.SYNC_LAST_TIME, Date.now());
      this.lastError = null;
      this.lastErrorStatus = undefined;
      return { ok: true };
    } catch (err: any) {
      this.lastErrorStatus = err?.status;
      return { ok: false, error: err?.message };
    } finally {
      this.isSyncing = false;
      this.notify();
    }
  }

  // --------------------------------------------------------------------------
  // Playback Debouncing (45-60s) & Immediate Flush
  // --------------------------------------------------------------------------

  async recordPlaybackProgress(
    payload: SaveProgressPayload & {
      currentTime: number;
      duration: number;
      isCompleted?: boolean;
    },
    immediate = false
  ): Promise<void> {
    if (!this.isConnected()) return;

    this.pendingPlaybackPayload = payload;
    const now = Date.now();
    const pos = payload.currentTime;

    if (this.lastPlaybackPushTime === 0) {
      this.lastPlaybackPushTime = now;
      this.lastPlaybackPos = pos;
    }

    const posChanged = Math.abs(pos - this.lastPlaybackPos) >= 2;
    const timeSinceLastPush = now - this.lastPlaybackPushTime;
    const completed = computeIsEpisodeCompleted(pos, payload.duration, payload.isCompleted);

    if (immediate || completed || (posChanged && timeSinceLastPush >= PLAYBACK_SYNC_DEBOUNCE_MS)) {
      await this.flushPlaybackProgress();
    } else {
      // Prevent 1.5s auto-sync from pushing prematurely during active playback
      this.cancelAutoSync();
    }
  }

  async flushPlaybackProgress(): Promise<void> {
    if (!this.isConnected() || !this.pendingPlaybackPayload) return;
    this.commitPlaybackPayload();
    await this.pushPending(true);
  }
}

export const SyncManager = new SyncManagerClass();
