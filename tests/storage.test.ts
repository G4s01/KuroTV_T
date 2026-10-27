import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  AppStorage,
  DEFAULT_SETTINGS,
  type EndingThreshold,
  type PreferredQuality,
} from '../src/services/storage';

describe('AppStorage MMKV Service', () => {
  beforeEach(() => {
    AppStorage.clearAll();
  });

  describe('Settings Management', () => {
    it('should return default settings when nothing is saved', () => {
      const settings = AppStorage.getSettings();
      assert.strictEqual(settings.themeMode, DEFAULT_SETTINGS.themeMode);
      assert.strictEqual(settings.endingThresholdSeconds, 90);
      assert.strictEqual(settings.preferredQuality, 'auto');
      assert.strictEqual(settings.tld, 'so');
      assert.strictEqual(settings.autoplayNext, true);
      assert.strictEqual(settings.defaultServer, '9');
    });

    it('should update partial settings while preserving existing values', () => {
      AppStorage.saveSettings({
        endingThresholdSeconds: 60,
        preferredQuality: '1080p',
      });

      const updated = AppStorage.getSettings();
      assert.strictEqual(updated.endingThresholdSeconds, 60);
      assert.strictEqual(updated.preferredQuality, '1080p');
      assert.strictEqual(updated.themeMode, 'oled');
      assert.strictEqual(updated.tld, 'so');
    });

    it('should configure ending thresholds correctly (90s, 60s, 30s, 0s)', () => {
      const thresholds: EndingThreshold[] = [90, 60, 30, 0];
      for (const t of thresholds) {
        AppStorage.setEndingThreshold(t);
        assert.strictEqual(AppStorage.getEndingThreshold(), t);
      }
    });

    it('should update and sanitize AnimeWorld TLD', () => {
      AppStorage.setTld('.ac');
      assert.strictEqual(AppStorage.getTld(), 'ac');

      AppStorage.setTld('SO');
      assert.strictEqual(AppStorage.getTld(), 'so');
    });

    it('should update preferred video quality', () => {
      const qualities: PreferredQuality[] = ['auto', '1080p', '720p', '480p', '360p'];
      for (const q of qualities) {
        AppStorage.setPreferredQuality(q);
        assert.strictEqual(AppStorage.getPreferredQuality(), q);
      }
    });

    it('should update theme mode and support oled, light, and custom modes', () => {
      AppStorage.saveSettings({ themeMode: 'light' });
      assert.strictEqual(AppStorage.getSettings().themeMode, 'light');

      AppStorage.saveSettings({ themeMode: 'custom' });
      assert.strictEqual(AppStorage.getSettings().themeMode, 'custom');

      AppStorage.saveSettings({ themeMode: 'oled' });
      assert.strictEqual(AppStorage.getSettings().themeMode, 'oled');
    });

    it('should get, set, and reset custom theme colors in AppStorage', () => {
      assert.deepStrictEqual(AppStorage.getCustomColors(), {});

      AppStorage.setCustomColor('primary', '#3B82F6');
      AppStorage.setCustomColor('focusRing', '#00FF00');

      const colors = AppStorage.getCustomColors();
      assert.strictEqual(colors.primary, '#3B82F6');
      assert.strictEqual(colors.focusRing, '#00FF00');

      AppStorage.setCustomColors({
        primary: '#E50914',
        background: '#111111',
      });
      const updated = AppStorage.getCustomColors();
      assert.strictEqual(updated.primary, '#E50914');
      assert.strictEqual(updated.background, '#111111');
      assert.strictEqual(updated.focusRing, '#00FF00');

      AppStorage.resetCustomColors();
      assert.deepStrictEqual(AppStorage.getCustomColors(), {});
    });

    it('should manage custom mirror domain and reflect in tld', () => {
      assert.strictEqual(AppStorage.getCustomDomain(), undefined);

      AppStorage.setCustomDomain('https://animeworld.it/');
      assert.strictEqual(AppStorage.getCustomDomain(), 'animeworld.it');
      assert.strictEqual(AppStorage.getTld(), 'animeworld.it');

      AppStorage.removeCustomDomain();
      assert.strictEqual(AppStorage.getCustomDomain(), undefined);
      assert.strictEqual(AppStorage.getTld(), 'so');
    });

    it('should manage theme family and pikachu mode independently', () => {
      assert.strictEqual(AppStorage.getThemeFamily(), 'default');
      assert.strictEqual(AppStorage.getPikachuMode(), 'dark');

      AppStorage.setThemeFamily('pikachu');
      assert.strictEqual(AppStorage.getThemeFamily(), 'pikachu');

      AppStorage.setPikachuMode('light');
      assert.strictEqual(AppStorage.getPikachuMode(), 'light');

      AppStorage.setThemeFamily('default');
      assert.strictEqual(AppStorage.getThemeFamily(), 'default');
      // pikachu mode is preserved independently
      assert.strictEqual(AppStorage.getPikachuMode(), 'light');
    });

    it('should manage search optimization settings (searchMode, searchDebounceMs, searchMinChars)', () => {
      // Default values
      assert.strictEqual(AppStorage.getSearchMode(), 'auto');
      assert.strictEqual(AppStorage.getSearchDebounceMs(), 800);
      assert.strictEqual(AppStorage.getSearchMinChars(), 3);

      // Mutate via setters
      AppStorage.setSearchMode('manual');
      assert.strictEqual(AppStorage.getSearchMode(), 'manual');

      AppStorage.setSearchDebounceMs(1200);
      assert.strictEqual(AppStorage.getSearchDebounceMs(), 1200);

      AppStorage.setSearchMinChars(2);
      assert.strictEqual(AppStorage.getSearchMinChars(), 2);

      // Verify persistence in AppSettings object
      const settings = AppStorage.getSettings();
      assert.strictEqual(settings.searchMode, 'manual');
      assert.strictEqual(settings.searchDebounceMs, 1200);
      assert.strictEqual(settings.searchMinChars, 2);

      // Test auto mode reset
      AppStorage.setSearchMode('auto');
      assert.strictEqual(AppStorage.getSearchMode(), 'auto');
    });
  });

  describe('Favorites Management', () => {
    const dummyAnime = {
      id: 'frieren-123',
      title: 'Frieren: Beyond Journey’s End',
      thumbnail: 'https://example.com/frieren.jpg',
      genres: ['Adventure', 'Fantasy'],
      link: '/anime/frieren',
    };

    it('should toggle favorites correctly', () => {
      assert.strictEqual(AppStorage.isFavorite(dummyAnime.id), false);

      const added = AppStorage.toggleFavorite(dummyAnime);
      assert.strictEqual(added, true);
      assert.strictEqual(AppStorage.isFavorite(dummyAnime.id), true);

      const favorites = AppStorage.getFavorites();
      assert.strictEqual(favorites.length, 1);
      assert.strictEqual(favorites[0].id, dummyAnime.id);

      const removed = AppStorage.toggleFavorite(dummyAnime);
      assert.strictEqual(removed, false);
      assert.strictEqual(AppStorage.isFavorite(dummyAnime.id), false);
      assert.strictEqual(AppStorage.getFavorites().length, 0);
    });

    it('should remove favorite explicitly', () => {
      AppStorage.toggleFavorite(dummyAnime);
      assert.strictEqual(AppStorage.isFavorite(dummyAnime.id), true);

      AppStorage.removeFavorite(dummyAnime.id);
      assert.strictEqual(AppStorage.isFavorite(dummyAnime.id), false);
    });
  });

  describe('Watch Progress & Continue Watching', () => {
    it('should save watch progress with calculated percentage', () => {
      const progress = AppStorage.saveWatchProgress({
        animeId: 'solo-leveling',
        animeTitle: 'Solo Leveling',
        thumbnail: 'https://example.com/sl.jpg',
        episodeId: 'ep-1',
        episodeNumber: 1,
        totalEpisodes: 12,
        currentTime: 300,
        duration: 1200,
      });

      assert.ok(progress);
      assert.strictEqual(progress.percentage, 25);
      assert.strictEqual(progress.isCompleted, false);

      const retrieved = AppStorage.getWatchProgress('solo-leveling', 1);
      assert.ok(retrieved);
      assert.strictEqual(retrieved.currentTime, 300);
      assert.strictEqual(retrieved.duration, 1200);
      assert.strictEqual(retrieved.percentage, 25);
      assert.strictEqual(retrieved.isCompleted, false);
    });

    it('should mark episode as completed when progress exceeds 90%', () => {
      const progress = AppStorage.saveWatchProgress({
        animeId: 'solo-leveling',
        animeTitle: 'Solo Leveling',
        thumbnail: 'https://example.com/sl.jpg',
        episodeId: 'ep-1',
        episodeNumber: 1,
        totalEpisodes: 12,
        currentTime: 1100,
        duration: 1200, // ~91.6%
      });

      assert.ok(progress);
      assert.strictEqual(progress.isCompleted, true);
      assert.ok(progress.percentage >= 90);

      const saved = AppStorage.getWatchProgress('solo-leveling', 1);
      assert.strictEqual(saved?.isCompleted, true);
    });

    it('should retain isCompleted when re-watching an already completed episode at an early position', () => {
      // First, complete the episode
      AppStorage.saveWatchProgress({
        animeId: 'solo-leveling',
        animeTitle: 'Solo Leveling',
        thumbnail: 'https://example.com/sl.jpg',
        episodeId: 'ep-1',
        episodeNumber: 1,
        totalEpisodes: 12,
        currentTime: 1100,
        duration: 1200,
      });

      // Re-watch the completed episode from 20 seconds
      const rewatched = AppStorage.saveWatchProgress({
        animeId: 'solo-leveling',
        episodeId: 'ep-1',
        episodeNumber: 1,
        currentTime: 20,
        duration: 1200,
      });

      assert.ok(rewatched);
      assert.strictEqual(rewatched.percentage, 2);
      assert.strictEqual(rewatched.isCompleted, true);
      assert.strictEqual(rewatched.animeTitle, 'Solo Leveling'); // preserved from existing
      assert.strictEqual(rewatched.thumbnail, 'https://example.com/sl.jpg'); // preserved
    });

    it('should update continue watching list deduplicated by animeId', () => {
      // Ep 1
      AppStorage.saveWatchProgress({
        animeId: 'jujutsu-kaisen',
        animeTitle: 'Jujutsu Kaisen',
        episodeId: 'ep-1',
        episodeNumber: 1,
        currentTime: 100,
        duration: 1400,
      });

      // Ep 2 of same anime
      AppStorage.saveWatchProgress({
        animeId: 'jujutsu-kaisen',
        animeTitle: 'Jujutsu Kaisen',
        episodeId: 'ep-2',
        episodeNumber: 2,
        currentTime: 50,
        duration: 1400,
      });

      // Ep 1 of different anime
      AppStorage.saveWatchProgress({
        animeId: 'demon-slayer',
        animeTitle: 'Demon Slayer',
        episodeId: 'ep-1',
        episodeNumber: 1,
        currentTime: 800,
        duration: 1400,
      });

      const continueWatching = AppStorage.getContinueWatching();
      // Only 2 entries since jujutsu-kaisen was deduplicated
      assert.strictEqual(continueWatching.length, 2);

      // Latest watched anime should be at the front
      assert.strictEqual(continueWatching[0].animeId, 'demon-slayer');
      assert.strictEqual(continueWatching[1].animeId, 'jujutsu-kaisen');
      assert.strictEqual(continueWatching[1].episodeNumber, 2);
    });

    it('should get latest anime progress correctly', () => {
      AppStorage.saveWatchProgress({
        animeId: 'one-piece',
        animeTitle: 'One Piece',
        episodeId: 'ep-1000',
        episodeNumber: 1000,
        currentTime: 600,
        duration: 1400,
      });

      const latest = AppStorage.getLatestAnimeProgress('one-piece');
      assert.ok(latest);
      assert.strictEqual(latest.animeId, 'one-piece');
      assert.strictEqual(latest.episodeNumber, 1000);
      assert.strictEqual(latest.currentTime, 600);
    });

    it('should clear watch history and episode progress', () => {
      AppStorage.saveWatchProgress({
        animeId: 'bleach',
        animeTitle: 'Bleach',
        episodeId: 'ep-1',
        episodeNumber: 1,
        currentTime: 500,
        duration: 1400,
      });

      assert.ok(AppStorage.getWatchProgress('bleach', 1));
      assert.strictEqual(AppStorage.getWatchHistory().length, 1);
      assert.strictEqual(AppStorage.getContinueWatching().length, 1);

      AppStorage.clearWatchHistory();

      assert.strictEqual(AppStorage.getWatchProgress('bleach', 1), undefined);
      assert.strictEqual(AppStorage.getWatchHistory().length, 0);
      assert.strictEqual(AppStorage.getContinueWatching().length, 0);
    });

    it('should configure and persist history retention days', () => {
      assert.strictEqual(AppStorage.getHistoryRetentionDays(), 90);

      const options = [30, 60, 90, 180, 0] as const;
      for (const opt of options) {
        AppStorage.setHistoryRetentionDays(opt);
        assert.strictEqual(AppStorage.getHistoryRetentionDays(), opt);
      }
    });

    it('should automatically delete history and progress older than retention days (e.g. 90 days)', () => {
      const now = Date.now();
      const ninetyFiveDaysAgo = now - 95 * 24 * 60 * 60 * 1000;
      const tenDaysAgo = now - 10 * 24 * 60 * 60 * 1000;

      // Seed history items directly to test cutoff calculation
      AppStorage.setObject('user.history', [
        {
          animeId: 'old-anime',
          title: 'Old Anime',
          thumbnail: 'https://example.com/old.jpg',
          episodeId: 'ep-1',
          episodeNumber: 1,
          position: 500,
          duration: 1400,
          progressPercent: 35,
          updatedAt: ninetyFiveDaysAgo,
        },
        {
          animeId: 'recent-anime',
          title: 'Recent Anime',
          thumbnail: 'https://example.com/recent.jpg',
          episodeId: 'ep-2',
          episodeNumber: 2,
          position: 1000,
          duration: 1400,
          progressPercent: 70,
          updatedAt: tenDaysAgo,
        },
      ]);

      AppStorage.setObject('user.continueWatching', [
        {
          animeId: 'old-anime',
          title: 'Old Anime',
          thumbnail: 'https://example.com/old.jpg',
          episodeId: 'ep-1',
          episodeNumber: 1,
          position: 500,
          duration: 1400,
          percentage: 35,
          updatedAt: ninetyFiveDaysAgo,
        },
        {
          animeId: 'recent-anime',
          title: 'Recent Anime',
          thumbnail: 'https://example.com/recent.jpg',
          episodeId: 'ep-2',
          episodeNumber: 2,
          position: 1000,
          duration: 1400,
          percentage: 70,
          updatedAt: tenDaysAgo,
        },
      ]);

      AppStorage.setObject('user.progress.old-anime.1', {
        animeId: 'old-anime',
        animeTitle: 'Old Anime',
        thumbnail: 'https://example.com/old.jpg',
        episodeId: 'ep-1',
        episodeNumber: 1,
        currentTime: 500,
        duration: 1400,
        percentage: 35,
        isCompleted: false,
        updatedAt: ninetyFiveDaysAgo,
      });

      AppStorage.setObject('user.progress.recent-anime.2', {
        animeId: 'recent-anime',
        animeTitle: 'Recent Anime',
        thumbnail: 'https://example.com/recent.jpg',
        episodeId: 'ep-2',
        episodeNumber: 2,
        currentTime: 1000,
        duration: 1400,
        percentage: 70,
        isCompleted: false,
        updatedAt: tenDaysAgo,
      });

      // Default retention is 90 days -> getWatchHistory() will automatically prune entries older than 90 days
      AppStorage.setHistoryRetentionDays(90);
      const history = AppStorage.getWatchHistory();

      // Only recent anime must remain
      assert.strictEqual(history.length, 1);
      assert.strictEqual(history[0].animeId, 'recent-anime');

      const continueList = AppStorage.getContinueWatching();
      assert.strictEqual(continueList.length, 1);
      assert.strictEqual(continueList[0].animeId, 'recent-anime');

      // Old episode progress should be purged from storage
      assert.strictEqual(AppStorage.getWatchProgress('old-anime', 1), undefined);
      assert.ok(AppStorage.getWatchProgress('recent-anime', 2) !== undefined);
    });

    it('should retain all history when retention is set to 0 (Mai / never delete)', () => {
      const now = Date.now();
      const twoHundredDaysAgo = now - 200 * 24 * 60 * 60 * 1000;

      AppStorage.setObject('user.history', [
        {
          animeId: 'ancient-anime',
          title: 'Ancient Anime',
          thumbnail: 'https://example.com/ancient.jpg',
          episodeId: 'ep-1',
          episodeNumber: 1,
          position: 300,
          duration: 1400,
          progressPercent: 20,
          updatedAt: twoHundredDaysAgo,
        },
      ]);

      AppStorage.setHistoryRetentionDays(0);
      const history = AppStorage.getWatchHistory();
      assert.strictEqual(history.length, 1);
      assert.strictEqual(history[0].animeId, 'ancient-anime');
    });

    it('should automatically prune expired continue watching entries when getContinueWatching() is called directly', () => {
      const now = Date.now();
      const oneHundredDaysAgo = now - 100 * 24 * 60 * 60 * 1000;
      const fiveDaysAgo = now - 5 * 24 * 60 * 60 * 1000;

      AppStorage.setObject('user.continueWatching', [
        {
          animeId: 'expired-cw',
          title: 'Expired Continue',
          thumbnail: 'https://example.com/exp.jpg',
          episodeId: 'ep-1',
          episodeNumber: 1,
          position: 200,
          duration: 1200,
          percentage: 20,
          updatedAt: oneHundredDaysAgo,
        },
        {
          animeId: 'valid-cw',
          title: 'Valid Continue',
          thumbnail: 'https://example.com/valid.jpg',
          episodeId: 'ep-2',
          episodeNumber: 2,
          position: 600,
          duration: 1200,
          percentage: 50,
          updatedAt: fiveDaysAgo,
        },
      ]);

      AppStorage.setHistoryRetentionDays(90);
      // Directly call getContinueWatching without calling getWatchHistory() first
      const list = AppStorage.getContinueWatching();
      assert.strictEqual(list.length, 1);
      assert.strictEqual(list[0].animeId, 'valid-cw');
    });
  });
});
