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
  });
});
