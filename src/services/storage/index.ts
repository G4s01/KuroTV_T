import { createMMKV } from 'react-native-mmkv';
import type { AnimeItem, EpisodeMetadata } from '@/types';
import { scraperConfig } from '../scraper/config';

export interface StorageAdapter {
  getString(key: string): string | undefined;
  set(key: string, value: string | number | boolean): void;
  getNumber(key: string): number | undefined;
  getBoolean(key: string): boolean | undefined;
  remove(key: string): void;
  clearAll(): void;
  getAllKeys(): string[];
  contains(key: string): boolean;
}

class InMemoryStorage implements StorageAdapter {
  private map = new Map<string, string | number | boolean>();

  getString(key: string): string | undefined {
    const val = this.map.get(key);
    return typeof val === 'string' ? val : undefined;
  }
  set(key: string, value: string | number | boolean): void {
    this.map.set(key, value);
  }
  getNumber(key: string): number | undefined {
    const val = this.map.get(key);
    return typeof val === 'number' ? val : undefined;
  }
  getBoolean(key: string): boolean | undefined {
    const val = this.map.get(key);
    return typeof val === 'boolean' ? val : undefined;
  }
  remove(key: string): void {
    this.map.delete(key);
  }
  clearAll(): void {
    this.map.clear();
  }
  getAllKeys(): string[] {
    return Array.from(this.map.keys());
  }
  contains(key: string): boolean {
    return this.map.has(key);
  }
}

function initStorage(): StorageAdapter {
  try {
    return createMMKV({ id: 'kurotv-storage' });
  } catch {
    // Non-native or testing fallback
    return new InMemoryStorage();
  }
}

export const storage = initStorage();

export const StorageKeys = {
  THEME_MODE: 'settings.themeMode',
  APP_SETTINGS: 'settings.appSettings',
  CUSTOM_THEME_COLORS: 'settings.customColors',
  CUSTOM_COLORS_OLED: 'settings.customColors.oled',
  CUSTOM_COLORS_LIGHT: 'settings.customColors.light',
  FAVORITES: 'user.favorites',
  WATCH_HISTORY: 'user.history',
  WATCH_PROGRESS_PREFIX: 'user.progress.',
  CONTINUE_WATCHING: 'user.continueWatching',
  ANILIST_TOKEN: 'auth.anilistToken',
  AUTOPLAY_NEXT: 'player.autoplayNext',
  DEFAULT_SERVER: 'player.defaultServer',
  UPDATE_MANIFEST_URL: 'settings.updateManifestUrl',
  THEME_FAMILY: 'settings.themeFamily',
  PIKACHU_MODE: 'settings.pikachuMode',
  CUSTOM_DOMAIN: 'settings.customDomain',
  KITSU_ANIME_MAPPING_PREFIX: 'kitsu.anime.',
  KITSU_EPISODES_PREFIX: 'kitsu.episodes.',
} as const;

export type ThemeMode = 'oled' | 'light' | 'custom';
export type ThemeFamily = 'default' | 'pikachu';
export type PikachuMode = 'dark' | 'light';
export type EndingThreshold = 90 | 60 | 30 | 0;
export type PreferredQuality = 'auto' | '1080p' | '720p' | '480p' | '360p';
export type HistoryRetentionDays = 30 | 60 | 90 | 180 | 0;
export type SearchMode = 'auto' | 'manual';

export interface AppSettings {
  themeMode: ThemeMode;
  themeFamily?: ThemeFamily;
  pikachuMode?: PikachuMode;
  customColors?: Record<string, string>;
  endingThresholdSeconds: EndingThreshold;
  preferredQuality: PreferredQuality;
  tld: string;
  customDomain?: string;
  autoplayNext: boolean;
  defaultServer: string;
  historyRetentionDays: HistoryRetentionDays;
  searchMode: SearchMode;
  searchDebounceMs: number;
  searchMinChars: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'oled',
  themeFamily: 'default',
  pikachuMode: 'dark',
  endingThresholdSeconds: 90,
  preferredQuality: 'auto',
  tld: 'so',
  autoplayNext: true,
  defaultServer: '9',
  historyRetentionDays: 90,
  searchMode: 'auto',
  searchDebounceMs: 800,
  searchMinChars: 3,
};

export interface WatchProgressItem {
  animeId: string;
  animeTitle: string;
  thumbnail: string;
  episodeId: string;
  episodeNumber: number;
  totalEpisodes?: number;
  currentTime: number;
  duration: number;
  percentage: number;
  isCompleted: boolean;
  updatedAt: number;
}

export interface WatchHistoryItem {
  animeId: string;
  title: string;
  thumbnail: string;
  episodeId: string;
  episodeNumber: number;
  position: number;
  duration: number;
  progressPercent: number;
  updatedAt: number;
  isCompleted?: boolean;
}

export interface ContinueWatchingItem {
  animeId: string;
  title: string;
  thumbnail: string;
  episodeId: string;
  episodeNumber: number;
  totalEpisodes?: number;
  position: number;
  duration: number;
  percentage: number;
  updatedAt: number;
}

export interface SaveProgressPayload {
  animeId: string;
  animeTitle?: string;
  title?: string;
  thumbnail?: string;
  episodeId: string;
  episodeNumber: number;
  totalEpisodes?: number;
  currentTime?: number;
  position?: number;
  duration: number;
}

export const AppStorage = {
  getString: (key: string): string | undefined => {
    return storage.getString(key);
  },

  setString: (key: string, value: string): void => {
    storage.set(key, value);
  },

  getNumber: (key: string): number | undefined => {
    return storage.getNumber(key);
  },

  setNumber: (key: string, value: number): void => {
    storage.set(key, value);
  },

  getBoolean: (key: string, defaultValue = false): boolean => {
    return storage.getBoolean(key) ?? defaultValue;
  },

  setBoolean: (key: string, value: boolean): void => {
    storage.set(key, value);
  },

  getObject: <T>(key: string): T | null => {
    const raw = storage.getString(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },

  setObject: <T>(key: string, value: T): void => {
    storage.set(key, JSON.stringify(value));
  },

  remove: (key: string): void => {
    storage.remove(key);
  },

  clearAll: (): void => {
    storage.clearAll();
  },

  // ----------------------------------------------------
  // Settings
  // ----------------------------------------------------
  getSettings: (): AppSettings => {
    const saved = AppStorage.getObject<Partial<AppSettings>>(StorageKeys.APP_SETTINGS);
    const themeMode =
      (AppStorage.getString(StorageKeys.THEME_MODE) as ThemeMode | undefined) ||
      saved?.themeMode ||
      DEFAULT_SETTINGS.themeMode;
    const customColors = AppStorage.getCustomColors();

    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      themeMode,
      ...(Object.keys(customColors).length > 0 ? { customColors } : {}),
    };
  },

  saveSettings: (partial: Partial<AppSettings>): AppSettings => {
    const current = AppStorage.getSettings();
    const updated: AppSettings = {
      ...current,
      ...partial,
    };
    AppStorage.setObject(StorageKeys.APP_SETTINGS, updated);

    if (partial.themeMode) {
      AppStorage.setString(StorageKeys.THEME_MODE, partial.themeMode);
    }
    if (partial.customColors) {
      AppStorage.setObject(StorageKeys.CUSTOM_THEME_COLORS, partial.customColors);
    }
    if (partial.tld) {
      AppStorage.setTld(partial.tld);
    }
    if (partial.historyRetentionDays !== undefined) {
      AppStorage.cleanupExpiredHistory(partial.historyRetentionDays);
    }
    return updated;
  },

  getCustomColors: (themeMode: 'oled' | 'light' = 'oled'): Record<string, string> => {
    const key = themeMode === 'light' ? StorageKeys.CUSTOM_COLORS_LIGHT : StorageKeys.CUSTOM_COLORS_OLED;
    const direct = AppStorage.getObject<Record<string, string>>(key);
    if (direct && Object.keys(direct).length > 0) return direct;
    if (themeMode === 'oled') {
      return AppStorage.getObject<Record<string, string>>(StorageKeys.CUSTOM_THEME_COLORS) || {};
    }
    return {};
  },

  setCustomColor: (
    themeModeOrColorKey: 'oled' | 'light' | string,
    colorKeyOrHex: string,
    maybeHex?: string,
  ): Record<string, string> => {
    let mode: 'oled' | 'light' = 'oled';
    let key: string;
    let hex: string;

    if (maybeHex !== undefined) {
      mode = themeModeOrColorKey === 'light' ? 'light' : 'oled';
      key = colorKeyOrHex;
      hex = maybeHex;
    } else {
      key = themeModeOrColorKey;
      hex = colorKeyOrHex;
    }

    const current = AppStorage.getCustomColors(mode);
    const updated = { ...current, [key]: hex };
    const storageKey = mode === 'light' ? StorageKeys.CUSTOM_COLORS_LIGHT : StorageKeys.CUSTOM_COLORS_OLED;
    AppStorage.setObject(storageKey, updated);
    if (mode === 'oled') {
      AppStorage.setObject(StorageKeys.CUSTOM_THEME_COLORS, updated);
    }
    return updated;
  },

  setCustomColors: (
    themeModeOrColors: 'oled' | 'light' | Record<string, string>,
    maybeColors?: Record<string, string>,
  ): Record<string, string> => {
    let mode: 'oled' | 'light' = 'oled';
    let colors: Record<string, string>;

    if (typeof themeModeOrColors === 'string') {
      mode = themeModeOrColors === 'light' ? 'light' : 'oled';
      colors = maybeColors || {};
    } else {
      colors = themeModeOrColors;
    }

    const current = AppStorage.getCustomColors(mode);
    const updated = { ...current, ...colors };
    const storageKey = mode === 'light' ? StorageKeys.CUSTOM_COLORS_LIGHT : StorageKeys.CUSTOM_COLORS_OLED;
    AppStorage.setObject(storageKey, updated);
    if (mode === 'oled') {
      AppStorage.setObject(StorageKeys.CUSTOM_THEME_COLORS, updated);
    }
    return updated;
  },

  resetCustomColors: (themeMode: 'oled' | 'light' = 'oled'): void => {
    const storageKey = themeMode === 'light' ? StorageKeys.CUSTOM_COLORS_LIGHT : StorageKeys.CUSTOM_COLORS_OLED;
    AppStorage.remove(storageKey);
    if (themeMode === 'oled') {
      AppStorage.remove(StorageKeys.CUSTOM_THEME_COLORS);
      const saved = AppStorage.getObject<Partial<AppSettings>>(StorageKeys.APP_SETTINGS);
      if (saved?.customColors) {
        delete saved.customColors;
        AppStorage.setObject(StorageKeys.APP_SETTINGS, saved);
      }
    }
  },

  getHistoryRetentionDays: (): HistoryRetentionDays => {
    return AppStorage.getSettings().historyRetentionDays ?? 90;
  },

  setHistoryRetentionDays: (days: HistoryRetentionDays): void => {
    AppStorage.saveSettings({ historyRetentionDays: days });
    AppStorage.cleanupExpiredHistory(days);
  },

  getEndingThreshold: (): EndingThreshold => {
    return AppStorage.getSettings().endingThresholdSeconds;
  },

  setEndingThreshold: (threshold: EndingThreshold): void => {
    AppStorage.saveSettings({ endingThresholdSeconds: threshold });
  },

  getPreferredQuality: (): PreferredQuality => {
    return AppStorage.getSettings().preferredQuality;
  },

  setPreferredQuality: (quality: PreferredQuality): void => {
    AppStorage.saveSettings({ preferredQuality: quality });
  },

  getTld: (): string => {
    const settings = AppStorage.getSettings();
    return settings.tld || scraperConfig.getTld();
  },

  setTld: (newTld: string): void => {
    const cleanTld = newTld.replace(/^\.+/, '').trim().toLowerCase();
    if (cleanTld) {
      scraperConfig.setTld(cleanTld);
      const settings = AppStorage.getSettings();
      AppStorage.setObject(StorageKeys.APP_SETTINGS, {
        ...settings,
        tld: cleanTld,
      });
    }
  },

  getUpdateManifestUrl: (): string | undefined => {
    return AppStorage.getString(StorageKeys.UPDATE_MANIFEST_URL);
  },

  setUpdateManifestUrl: (url: string): void => {
    AppStorage.setString(StorageKeys.UPDATE_MANIFEST_URL, url.trim());
  },

  getCustomDomain: (): string | undefined => {
    return AppStorage.getSettings().customDomain;
  },

  setCustomDomain: (domain: string): void => {
    const cleanDomain = domain.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase();
    if (cleanDomain) {
      scraperConfig.setBaseUrl(`https://${cleanDomain}`);
      const settings = AppStorage.getSettings();
      AppStorage.setObject(StorageKeys.APP_SETTINGS, {
        ...settings,
        customDomain: cleanDomain,
        tld: cleanDomain,
      });
    }
  },

  removeCustomDomain: (): void => {
    const settings = AppStorage.getSettings();
    const updated = { ...settings };
    delete updated.customDomain;
    if (updated.tld === settings.customDomain) {
      updated.tld = 'so';
      scraperConfig.setTld('so');
    }
    AppStorage.setObject(StorageKeys.APP_SETTINGS, updated);
  },

  getThemeFamily: (): ThemeFamily => {
    return AppStorage.getSettings().themeFamily || 'default';
  },

  setThemeFamily: (family: ThemeFamily): void => {
    AppStorage.saveSettings({ themeFamily: family });
  },

  getPikachuMode: (): PikachuMode => {
    return AppStorage.getSettings().pikachuMode || 'dark';
  },

  setPikachuMode: (mode: PikachuMode): void => {
    AppStorage.saveSettings({ pikachuMode: mode });
  },

  getSearchMode: (): SearchMode => {
    return AppStorage.getSettings().searchMode ?? 'auto';
  },

  setSearchMode: (mode: SearchMode): void => {
    AppStorage.saveSettings({ searchMode: mode });
  },

  getSearchDebounceMs: (): number => {
    return AppStorage.getSettings().searchDebounceMs ?? 800;
  },

  setSearchDebounceMs: (ms: number): void => {
    AppStorage.saveSettings({ searchDebounceMs: ms });
  },

  getSearchMinChars: (): number => {
    return AppStorage.getSettings().searchMinChars ?? 3;
  },

  setSearchMinChars: (chars: number): void => {
    AppStorage.saveSettings({ searchMinChars: chars });
  },

  // ----------------------------------------------------
  // Favorites
  // ----------------------------------------------------
  getFavorites: (): AnimeItem[] => {
    const data = AppStorage.getObject<unknown>(StorageKeys.FAVORITES);
    return Array.isArray(data) ? (data as AnimeItem[]) : [];
  },

  isFavorite: (animeId: string): boolean => {
    if (!animeId) return false;
    const favorites = AppStorage.getFavorites();
    return favorites.some((fav) => fav.id === animeId);
  },

  toggleFavorite: (item: AnimeItem): boolean => {
    if (!item?.id) return false;
    const favorites = AppStorage.getFavorites();
    const existingIndex = favorites.findIndex((fav) => fav.id === item.id);
    if (existingIndex >= 0) {
      favorites.splice(existingIndex, 1);
      AppStorage.setObject(StorageKeys.FAVORITES, favorites);
      return false;
    } else {
      favorites.unshift(item);
      AppStorage.setObject(StorageKeys.FAVORITES, favorites);
      return true;
    }
  },

  removeFavorite: (animeId: string): void => {
    if (!animeId) return;
    const favorites = AppStorage.getFavorites().filter((fav) => fav.id !== animeId);
    AppStorage.setObject(StorageKeys.FAVORITES, favorites);
  },

  // ----------------------------------------------------
  // Watch Progress & History & Continue Watching
  // ----------------------------------------------------
  cleanupExpiredHistory: (customRetentionDays?: number): number => {
    const retentionDays =
      customRetentionDays !== undefined
        ? customRetentionDays
        : AppStorage.getHistoryRetentionDays();

    // 0 means keep forever (no auto-deletion)
    if (retentionDays <= 0) return 0;

    const cutoffTime = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    let removedCount = 0;

    // 1. Clean watch history
    const history = AppStorage.getObject<WatchHistoryItem[]>(StorageKeys.WATCH_HISTORY);
    if (Array.isArray(history)) {
      const validHistory = history.filter((item) => {
        const itemTime = item.updatedAt || 0;
        return itemTime >= cutoffTime;
      });
      if (validHistory.length !== history.length) {
        removedCount += history.length - validHistory.length;
        AppStorage.setObject(StorageKeys.WATCH_HISTORY, validHistory);
      }
    }

    // 2. Clean continue watching
    const continueList = AppStorage.getObject<ContinueWatchingItem[]>(StorageKeys.CONTINUE_WATCHING);
    if (Array.isArray(continueList)) {
      const validContinue = continueList.filter((item) => {
        const itemTime = item.updatedAt || 0;
        return itemTime >= cutoffTime;
      });
      if (validContinue.length !== continueList.length) {
        AppStorage.setObject(StorageKeys.CONTINUE_WATCHING, validContinue);
      }
    }

    // 3. Clean episode-level progress
    const allKeys = storage.getAllKeys();
    for (const key of allKeys) {
      if (key.startsWith(StorageKeys.WATCH_PROGRESS_PREFIX)) {
        const item = AppStorage.getObject<WatchProgressItem>(key);
        if (item && item.updatedAt && item.updatedAt < cutoffTime) {
          storage.remove(key);
        }
      }
    }

    return removedCount;
  },

  getWatchHistory: (): WatchHistoryItem[] => {
    AppStorage.cleanupExpiredHistory();
    const data = AppStorage.getObject<unknown>(StorageKeys.WATCH_HISTORY);
    return Array.isArray(data) ? (data as WatchHistoryItem[]) : [];
  },

  getContinueWatching: (): ContinueWatchingItem[] => {
    AppStorage.cleanupExpiredHistory();
    const saved = AppStorage.getObject<unknown>(StorageKeys.CONTINUE_WATCHING);
    if (Array.isArray(saved) && saved.length > 0) {
      return saved as ContinueWatchingItem[];
    }
    // Fallback: derive from watch history deduplicated by animeId
    const history = AppStorage.getWatchHistory();
    const seen = new Set<string>();
    const derived: ContinueWatchingItem[] = [];
    for (const h of history) {
      if (!seen.has(h.animeId)) {
        seen.add(h.animeId);
        derived.push({
          animeId: h.animeId,
          title: h.title,
          thumbnail: h.thumbnail,
          episodeId: h.episodeId,
          episodeNumber: h.episodeNumber,
          position: h.position,
          duration: h.duration,
          percentage: h.progressPercent,
          updatedAt: h.updatedAt,
        });
      }
    }
    return derived;
  },

  removeContinueWatching: (animeId: string): void => {
    if (!animeId) return;
    const current = AppStorage.getContinueWatching().filter((c) => c.animeId !== animeId);
    AppStorage.setObject(StorageKeys.CONTINUE_WATCHING, current);
  },

  getWatchProgress: (animeId: string, episodeNumber: number): WatchProgressItem | undefined => {
    if (!animeId) return undefined;
    const progressKey = `${StorageKeys.WATCH_PROGRESS_PREFIX}${animeId}.${episodeNumber}`;
    const direct = AppStorage.getObject<WatchProgressItem>(progressKey);
    if (direct) return direct;

    // Fallback to searching watch history
    const history = AppStorage.getWatchHistory();
    const match = history.find(
      (h) => h.animeId === animeId && h.episodeNumber === episodeNumber,
    );
    if (match) {
      return {
        animeId: match.animeId,
        animeTitle: match.title,
        thumbnail: match.thumbnail,
        episodeId: match.episodeId,
        episodeNumber: match.episodeNumber,
        currentTime: match.position,
        duration: match.duration,
        percentage: match.progressPercent,
        isCompleted: Boolean(match.isCompleted || match.progressPercent >= 90),
        updatedAt: match.updatedAt,
      };
    }
    return undefined;
  },

  getLatestAnimeProgress: (animeId: string): WatchProgressItem | undefined => {
    if (!animeId) return undefined;
    const continueItem = AppStorage.getContinueWatching().find((c) => c.animeId === animeId);
    if (continueItem) {
      return {
        animeId: continueItem.animeId,
        animeTitle: continueItem.title,
        thumbnail: continueItem.thumbnail,
        episodeId: continueItem.episodeId,
        episodeNumber: continueItem.episodeNumber,
        totalEpisodes: continueItem.totalEpisodes,
        currentTime: continueItem.position,
        duration: continueItem.duration,
        percentage: continueItem.percentage,
        isCompleted: continueItem.percentage >= 90,
        updatedAt: continueItem.updatedAt,
      };
    }
    const historyItem = AppStorage.getWatchHistory().find((h) => h.animeId === animeId);
    if (historyItem) {
      return {
        animeId: historyItem.animeId,
        animeTitle: historyItem.title,
        thumbnail: historyItem.thumbnail,
        episodeId: historyItem.episodeId,
        episodeNumber: historyItem.episodeNumber,
        currentTime: historyItem.position,
        duration: historyItem.duration,
        percentage: historyItem.progressPercent,
        isCompleted: Boolean(historyItem.isCompleted || historyItem.progressPercent >= 90),
        updatedAt: historyItem.updatedAt,
      };
    }
    return undefined;
  },

  saveWatchProgress: (payload: SaveProgressPayload): WatchProgressItem | null => {
    if (!payload?.animeId) return null;

    const currentTime = Math.max(0, payload.currentTime ?? payload.position ?? 0);
    const duration = Math.max(0, payload.duration || 0);
    const percentage = duration > 0 ? Math.min(100, Math.round((currentTime / duration) * 100)) : 0;
    const existing = AppStorage.getWatchProgress(payload.animeId, payload.episodeNumber);
    const isCompleted = Boolean(existing?.isCompleted || percentage >= 90);
    const animeTitle = payload.animeTitle || payload.title || existing?.animeTitle || 'Anime';
    const thumbnail = payload.thumbnail || existing?.thumbnail || '';
    const updatedAt = Date.now();

    const progressItem: WatchProgressItem = {
      animeId: payload.animeId,
      animeTitle,
      thumbnail,
      episodeId: payload.episodeId || existing?.episodeId || '',
      episodeNumber: payload.episodeNumber,
      totalEpisodes: payload.totalEpisodes || existing?.totalEpisodes,
      currentTime,
      duration,
      percentage,
      isCompleted,
      updatedAt,
    };

    // 1. Save specific episode progress
    const progressKey = `${StorageKeys.WATCH_PROGRESS_PREFIX}${payload.animeId}.${payload.episodeNumber}`;
    AppStorage.setObject(progressKey, progressItem);

    // 2. Update watch history (limit 100)
    const history = AppStorage.getWatchHistory();
    const filteredHistory = history.filter(
      (h) => !(h.animeId === payload.animeId && h.episodeNumber === payload.episodeNumber),
    );
    const historyItem: WatchHistoryItem = {
      animeId: payload.animeId,
      title: animeTitle,
      thumbnail,
      episodeId: payload.episodeId,
      episodeNumber: payload.episodeNumber,
      position: currentTime,
      duration,
      progressPercent: percentage,
      updatedAt,
      isCompleted,
    };
    filteredHistory.unshift(historyItem);
    AppStorage.setObject(StorageKeys.WATCH_HISTORY, filteredHistory.slice(0, 100));

    // 3. Update continue watching (deduplicated by animeId, limit 50)
    const continueList = AppStorage.getContinueWatching().filter(
      (c) => c.animeId !== payload.animeId,
    );
    const continueItem: ContinueWatchingItem = {
      animeId: payload.animeId,
      title: animeTitle,
      thumbnail,
      episodeId: payload.episodeId,
      episodeNumber: payload.episodeNumber,
      totalEpisodes: payload.totalEpisodes,
      position: currentTime,
      duration,
      percentage,
      updatedAt,
    };
    continueList.unshift(continueItem);
    AppStorage.setObject(StorageKeys.CONTINUE_WATCHING, continueList.slice(0, 50));

    return progressItem;
  },

  clearWatchHistory: (): void => {
    AppStorage.remove(StorageKeys.WATCH_HISTORY);
    AppStorage.remove(StorageKeys.CONTINUE_WATCHING);
    // Remove all episode-level progress keys
    const allKeys = storage.getAllKeys();
    for (const key of allKeys) {
      if (key.startsWith(StorageKeys.WATCH_PROGRESS_PREFIX)) {
        storage.remove(key);
      }
    }
  },

  // ----------------------------------------------------
  // Kitsu Metadata Cache
  // ----------------------------------------------------
  getKitsuAnimeId: (lookupKey: string): string | null => {
    if (!lookupKey) return null;
    return AppStorage.getString(`${StorageKeys.KITSU_ANIME_MAPPING_PREFIX}${lookupKey}`) || null;
  },

  setKitsuAnimeId: (lookupKey: string, kitsuId: string): void => {
    if (!lookupKey || !kitsuId) return;
    AppStorage.setString(`${StorageKeys.KITSU_ANIME_MAPPING_PREFIX}${lookupKey}`, kitsuId);
  },

  getKitsuEpisodes: (kitsuId: string): Record<number, EpisodeMetadata> => {
    if (!kitsuId) return {};
    return (
      AppStorage.getObject<Record<number, EpisodeMetadata>>(
        `${StorageKeys.KITSU_EPISODES_PREFIX}${kitsuId}`,
      ) || {}
    );
  },

  saveKitsuEpisodes: (
    kitsuId: string,
    newEpisodes: Record<number, EpisodeMetadata>,
  ): Record<number, EpisodeMetadata> => {
    if (!kitsuId || !newEpisodes || Object.keys(newEpisodes).length === 0) {
      return AppStorage.getKitsuEpisodes(kitsuId);
    }
    const existing = AppStorage.getKitsuEpisodes(kitsuId);
    const merged = { ...existing, ...newEpisodes };
    AppStorage.setObject(`${StorageKeys.KITSU_EPISODES_PREFIX}${kitsuId}`, merged);
    return merged;
  },

  clearCache: (): void => {
    const allKeys = storage.getAllKeys();
    for (const key of allKeys) {
      if (
        key.startsWith('cache.') ||
        key.startsWith('scraper.') ||
        key.startsWith(StorageKeys.KITSU_ANIME_MAPPING_PREFIX) ||
        key.startsWith(StorageKeys.KITSU_EPISODES_PREFIX)
      ) {
        storage.remove(key);
      }
    }
  },
};
