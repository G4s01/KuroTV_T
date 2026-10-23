import { createMMKV } from 'react-native-mmkv';
import type { AnimeItem } from '@/types';

export const storage = createMMKV({
  id: 'kurotv-storage',
});

export const StorageKeys = {
  THEME_MODE: 'settings.themeMode',
  FAVORITES: 'user.favorites',
  WATCH_HISTORY: 'user.history',
  ANILIST_TOKEN: 'auth.anilistToken',
  AUTOPLAY_NEXT: 'player.autoplayNext',
  DEFAULT_SERVER: 'player.defaultServer',
} as const;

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

  // Favorites helpers
  getFavorites: (): AnimeItem[] => {
    return AppStorage.getObject<AnimeItem[]>(StorageKeys.FAVORITES) || [];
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

  // Watch History helpers
  getWatchHistory: (): WatchHistoryItem[] => {
    return AppStorage.getObject<WatchHistoryItem[]>(StorageKeys.WATCH_HISTORY) || [];
  },

  getWatchProgress: (animeId: string, episodeNumber: number): WatchHistoryItem | undefined => {
    if (!animeId) return undefined;
    const history = AppStorage.getWatchHistory();
    return history.find(
      (h) => h.animeId === animeId && h.episodeNumber === episodeNumber,
    );
  },

  saveWatchProgress: (item: WatchHistoryItem): void => {
    if (!item?.animeId) return;
    const history = AppStorage.getWatchHistory();
    const filtered = history.filter(
      (h) => !(h.animeId === item.animeId && h.episodeNumber === item.episodeNumber),
    );
    filtered.unshift(item);
    // Keep max 100 entries in history
    AppStorage.setObject(StorageKeys.WATCH_HISTORY, filtered.slice(0, 100));
  },
};


