import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { AppStorage } from '../src/services/storage';
import { homeQueryOptions } from '../src/services/queries/anime-queries';
import { scraperConfig } from '../src/services/scraper/config';
import type { AnimeHomePage } from '../src/types';

import { Lrud } from '@bam.tech/lrud';
import { AnimeWorldScraper } from '../src/services/scraper';

describe('Performance Enhancements: Home Startup SWR Cache & Player Drawer Windowing', () => {
  const homeIndexPath = path.resolve(process.cwd(), 'src/screens/home/index.tsx');
  const carouselRowPath = path.resolve(
    process.cwd(),
    'src/screens/home/components/HomeCarouselRow.tsx',
  );
  const playerIndexPath = path.resolve(
    process.cwd(),
    'src/screens/player/index.tsx',
  );
  const drawerPath = path.resolve(
    process.cwd(),
    'src/screens/player/components/PlayerEpisodesDrawer.tsx',
  );
  const cardPath = path.resolve(
    process.cwd(),
    'src/screens/player/components/PlayerEpisodeCard.tsx',
  );

  describe('1. Home Startup Stale-While-Revalidate MMKV Cache', () => {
    it('should save, retrieve, and clear homeData from AppStorage', () => {
      const mockHomeData: AnimeHomePage = {
        sliders: [
          {
            id: 'mock-anime',
            title: 'Mock Anime',
            thumbnail: 'https://example.com/thumb.jpg',
            banner: 'https://example.com/banner.jpg',
            link: '/anime/mock-anime',
            genres: ['Action'],
          },
        ],
        trending: [],
        all: [],
        subITA: [],
        dubbed: [],
        ongoing: [],
        topAnime: [],
        newAdded: [],
        upcoming: [],
        upcomingTitle: 'Prossime Uscite',
      };

      // 1. Save to MMKV cache
      AppStorage.saveHomeData(mockHomeData);
      const retrieved = AppStorage.getHomeData();
      assert.ok(retrieved !== null, 'getHomeData should return cached data');
      assert.strictEqual(
        retrieved?.sliders?.[0]?.title,
        'Mock Anime',
        'Cached slider title should match',
      );

      // 2. clearCache should wipe home data
      AppStorage.clearCache();
      const cleared = AppStorage.getHomeData();
      assert.strictEqual(cleared, null, 'clearCache should wipe home data');
    });

    it('should provide initialData from MMKV and initialDataUpdatedAt: 0 in homeQueryOptions', () => {
      const mockHomeData: AnimeHomePage = {
        sliders: [
          {
            id: 'cached-anime',
            title: 'Cached Anime',
            thumbnail: 'https://example.com/c.jpg',
            link: '/anime/cached-anime',
            genres: ['Adventure'],
          },
        ],
        trending: [],
        all: [],
        subITA: [],
        dubbed: [],
        ongoing: [],
        topAnime: [],
        newAdded: [],
        upcoming: [],
        upcomingTitle: 'Prossime Uscite',
      };
      AppStorage.saveHomeData(mockHomeData);

      const options = homeQueryOptions();
      assert.ok(typeof options.initialData === 'function', 'initialData must be a function');
      const initial = (options.initialData as () => AnimeHomePage | undefined)();
      assert.strictEqual(initial?.sliders?.[0]?.id, 'cached-anime', 'initialData should return cached data');
      assert.strictEqual(
        options.initialDataUpdatedAt,
        0,
        'initialDataUpdatedAt must be 0 to trigger immediate background revalidation (stale-while-revalidate)',
      );

      AppStorage.clearCache();
    });

    it('should verify home query saves fresh data and gracefully falls back to cached data on error', () => {
      const queriesFile = path.resolve(
        process.cwd(),
        'src/services/queries/anime-queries.ts',
      );
      const content = fs.readFileSync(queriesFile, 'utf8');

      assert.ok(
        content.includes('AppStorage.saveHomeData(data)'),
        'homeQueryOptions queryFn must persist fresh data to MMKV via AppStorage.saveHomeData',
      );
      assert.ok(
        content.includes('const cached = AppStorage.getHomeData();') &&
          content.includes('if (cached) {\n          return cached;\n        }'),
        'homeQueryOptions queryFn must return cached data on network failure during background revalidation',
      );
      assert.ok(
        content.includes('retry: 0'),
        'homeQueryOptions must set retry: 0 because HttpClient already performs multi-TLD hedged failover',
      );
    });

    it('should ignore empty Home payloads in saveHomeData and reject corrupt empty cache on getHomeData', () => {
      const validData: AnimeHomePage = {
        sliders: [
          {
            id: 'valid-anime',
            title: 'Valid Anime',
            thumbnail: 'https://example.com/v.jpg',
            link: '/anime/valid-anime',
            genres: [],
          },
        ],
        trending: [],
        all: [],
        subITA: [],
        dubbed: [],
        ongoing: [],
        topAnime: [],
        newAdded: [],
        upcoming: [],
        upcomingTitle: 'Prossime Uscite',
      };
      AppStorage.saveHomeData(validData);

      // Attempt to overwrite valid cache with an empty anti-bot payload
      AppStorage.saveHomeData({
        sliders: [],
        trending: [],
        all: [],
        subITA: [],
        dubbed: [],
        ongoing: [],
        topAnime: [],
        newAdded: [],
        upcoming: [],
        upcomingTitle: 'Prossime Uscite',
      });

      const preserved = AppStorage.getHomeData();
      assert.strictEqual(
        preserved?.sliders?.[0]?.id,
        'valid-anime',
        'Empty Home payload must never overwrite valid cached Home data',
      );
      AppStorage.clearCache();
    });

    it('should persist lastWorkingTld locally without mutating settings.tld and clear it on explicit user TLD change', () => {
      AppStorage.clearAll();
      scraperConfig.setTld('so');

      AppStorage.setLastWorkingTld('ac');
      assert.strictEqual(AppStorage.getLastWorkingTld(), 'ac');
      assert.strictEqual(
        AppStorage.getSettings().tld,
        'so',
        'settings.tld must stay untouched to avoid dirtying KuroSync sharedSettings',
      );

      AppStorage.hydrateScraperConfigSync();
      assert.strictEqual(
        scraperConfig.getTld(),
        'ac',
        'hydrateScraperConfigSync must prioritize cached lastWorkingTld',
      );

      // User explicitly picks .tv in Settings -> clears lastWorkingTld
      AppStorage.setTld('tv');
      assert.strictEqual(AppStorage.getLastWorkingTld(), undefined);
      assert.strictEqual(scraperConfig.getTld(), 'tv');

      AppStorage.clearAll();
      scraperConfig.setTld('so');
    });
  });

  describe('2. Progressive Staggered Mounting of Lower Carousels', () => {
    it('should verify HomeCarouselRow supports deferMount prop and returns null when deferred', () => {
      assert.ok(fs.existsSync(carouselRowPath), 'HomeCarouselRow.tsx must exist');
      const content = fs.readFileSync(carouselRowPath, 'utf8');

      assert.ok(
        content.includes('deferMount?: boolean;'),
        'HomeCarouselRowProps must declare optional deferMount prop',
      );
      assert.ok(
        content.includes('if (deferMount) {\n    return null;\n  }'),
        'HomeCarouselRow must return null when deferMount is true to prevent frame-0 card instantiation',
      );
    });

    it('should verify HomeScreen manages progressive staggerLevel and defers lower carousels', () => {
      assert.ok(fs.existsSync(homeIndexPath), 'home/index.tsx must exist');
      const content = fs.readFileSync(homeIndexPath, 'utf8');

      assert.ok(
        content.includes('const [staggerLevel, setStaggerLevel] = useState<number>(0);'),
        'HomeScreen must define staggerLevel state starting at 0',
      );
      assert.ok(
        content.includes('setStaggerLevel((prev) => prev + 1);'),
        'HomeScreen must progressively increment staggerLevel in background timer',
      );
      assert.ok(
        content.includes('deferMount={staggerLevel < 1}'),
        'Lower row (Anime in Corso) must defer mount at staggerLevel < 1',
      );
      assert.ok(
        content.includes('deferMount={staggerLevel < 2}'),
        'Lower row (Prossime Uscite) must defer mount at staggerLevel < 2',
      );
      assert.ok(
        content.includes('deferMount={staggerLevel < 3}'),
        'Deepest row (Nuove Aggiunte) must defer mount at staggerLevel < 3',
      );
    });
  });

  describe('3. Player Episodes Drawer Pre-Warming & Massive Series Sliding Window', () => {
    it('should verify PlayerEpisodesDrawer supports isPrewarmed prop and activates persistent mount', () => {
      assert.ok(fs.existsSync(drawerPath), 'PlayerEpisodesDrawer.tsx must exist');
      const content = fs.readFileSync(drawerPath, 'utf8');

      assert.ok(
        content.includes('isPrewarmed?: boolean;'),
        'PlayerEpisodesDrawerProps must declare optional isPrewarmed prop',
      );
      assert.ok(
        content.includes('hasEverBeenVisible, setHasEverBeenVisible] = useState(visible || Boolean(isPrewarmed));'),
        'hasEverBeenVisible must initialize to true if isPrewarmed is provided',
      );
      assert.ok(
        content.includes('if (isPrewarmed && !hasEverBeenVisible) {\n      setHasEverBeenVisible(true);\n    }'),
        'PlayerEpisodesDrawer must update hasEverBeenVisible when isPrewarmed becomes true',
      );
    });

    it('should verify PlayerScreen pre-warms episodes drawer in background once video is loaded and stable', () => {
      assert.ok(fs.existsSync(playerIndexPath), 'player/index.tsx must exist');
      const content = fs.readFileSync(playerIndexPath, 'utf8');

      assert.ok(
        content.includes('const [isDrawerPrewarmed, setIsDrawerPrewarmed] = useState<boolean>(false);'),
        'PlayerScreen must define isDrawerPrewarmed state',
      );
      assert.ok(
        content.includes('prewarmTimerRef'),
        'PlayerScreen must maintain prewarmTimerRef to manage pre-warming delay',
      );
      assert.ok(
        content.includes('setIsDrawerPrewarmed(true);'),
        'handleLoad must trigger setIsDrawerPrewarmed(true) after playback stabilizes',
      );
      assert.ok(
        content.includes('isPrewarmed={isDrawerPrewarmed}'),
        'PlayerScreen must pass isPrewarmed={isDrawerPrewarmed} to PlayerEpisodesDrawer',
      );
    });

    it('should verify sliding window optimization in PlayerEpisodesDrawer for catalogs with > 60 episodes', () => {
      const content = fs.readFileSync(drawerPath, 'utf8');
      const cardContent = fs.readFileSync(cardPath, 'utf8');

      assert.ok(
        content.includes('isWithinRenderWindow'),
        'PlayerEpisodesDrawer must compute isWithinRenderWindow for card windowing',
      );
      assert.ok(
        content.includes('allEpisodes.length <= 60 ||\n        isCurrent ||\n        Math.abs(ep.number - targetEpNum) <= 30') ||
          content.includes('Math.abs(ep.number - targetEpNum) <= 30'),
        'PlayerEpisodesDrawer must window rendering to +/- 30 episodes around target episode for massive catalogs',
      );
      assert.ok(
        content.includes('isPlaceholder={!isWithinRenderWindow}'),
        'PlayerEpisodesDrawer must pass isPlaceholder={!isWithinRenderWindow} to PlayerEpisodeCard to preserve unbroken LRUD spatial tree',
      );
      assert.ok(
        cardContent.includes('isPlaceholder?: boolean;'),
        'PlayerEpisodeCardProps must declare optional isPlaceholder prop',
      );
      assert.ok(
        cardContent.includes('isPlaceholder ? (') &&
          cardContent.includes('drawerEpFallback') &&
          cardContent.includes('Episodio {episode.number}'),
        'PlayerEpisodeCard must render lightweight placeholder without heavy images, gradients, or SVGs when isPlaceholder is true',
      );
      assert.ok(
        cardContent.includes('prevProps.isPlaceholder === nextProps.isPlaceholder'),
        'PlayerEpisodeCard must include isPlaceholder in React.memo comparator to skip re-renders for off-screen cards',
      );
    });

    it('should verify unbroken LRUD bidirectional spatial navigation across 100+ episodes without boundary lockup', () => {
      const lrud = new Lrud();
      lrud.registerNode('drawerRow', { orientation: 'horizontal' });

      // Simulate 100 episodes all remaining registered in LRUD with SpatialNavigationFocusableView
      for (let i = 1; i <= 100; i++) {
        lrud.registerNode(`ep-${i}`, { parent: 'drawerRow', isFocusable: true });
      }

      // Initial focus on episode 1
      lrud.assignFocus('ep-1');
      assert.strictEqual(lrud.getCurrentFocusNode()?.id, 'ep-1');

      // Navigate forward across window boundaries to episode 45
      for (let i = 1; i < 45; i++) {
        lrud.handleKeyEvent({ direction: 'right' });
      }
      assert.strictEqual(lrud.getCurrentFocusNode()?.id, 'ep-45', 'Should reach episode 45 moving right');

      // Navigate all the way back across boundary threshold to episode 1
      for (let i = 45; i > 1; i--) {
        lrud.handleKeyEvent({ direction: 'left' });
      }
      assert.strictEqual(
        lrud.getCurrentFocusNode()?.id,
        'ep-1',
        'Should return all the way to episode 1 moving left without getting trapped on boundary threshold',
      );
    });

    it('should verify home queryFn returns cached data when network request fails in offline mode', async () => {
      const cachedData: AnimeHomePage = {
        sliders: [
          {
            id: 'offline-cached-anime',
            title: 'Offline Cached Anime',
            thumbnail: 'https://example.com/cached.jpg',
            link: '/anime/offline-cached-anime',
            genres: ['Action'],
          },
        ],
        trending: [],
        all: [],
        subITA: [],
        dubbed: [],
        ongoing: [],
        topAnime: [],
        newAdded: [],
        upcoming: [],
        upcomingTitle: 'Prossime Uscite',
      };
      AppStorage.saveHomeData(cachedData);

      // Temporarily mock AnimeWorldScraper.getHomePage to simulate network failure
      const originalGetHomePage = AnimeWorldScraper.getHomePage;
      (AnimeWorldScraper as { getHomePage: () => Promise<AnimeHomePage> }).getHomePage = async () => {
        throw new Error('Network offline: connection refused');
      };

      try {
        const options = homeQueryOptions();
        assert.ok(typeof options.queryFn === 'function', 'queryFn must be defined');
        const result = await (options.queryFn as () => Promise<AnimeHomePage>)();
        assert.ok(result !== null, 'queryFn must return data');
        assert.strictEqual(
          result?.sliders?.[0]?.id,
          'offline-cached-anime',
          'queryFn must fallback to cached home data on network error',
        );
      } finally {
        (AnimeWorldScraper as { getHomePage: () => Promise<AnimeHomePage> }).getHomePage = originalGetHomePage;
        AppStorage.clearCache();
      }
    });
  });

  describe('4. Performance Audit Remediation: Robust Error Handling & Deep Memory-Disk Caching', () => {
    const detailIndexPath = path.resolve(process.cwd(), 'src/screens/detail/index.tsx');
    const detailGridPath = path.resolve(process.cwd(), 'src/screens/detail/components/DetailEpisodesGrid.tsx');
    const detailHeroPath = path.resolve(process.cwd(), 'src/screens/detail/components/DetailHeroPanel.tsx');
    const homeHeroPath = path.resolve(process.cwd(), 'src/screens/home/components/HomeHero.tsx');
    const prefetchHookPath = path.resolve(process.cwd(), 'src/hooks/use-dpad-prefetch.ts');

    it('should verify PlayerScreen handles source not found errors even when dataId is missing after detail resolution', () => {
      const content = fs.readFileSync(playerIndexPath, 'utf8');

      // isSourceNotFound must not be conditioned on Boolean(currentEpisode?.dataId)
      assert.ok(
        content.includes('const isSourceNotFound =\n    !isDetailBlocking &&\n    !isResolvingVideo &&\n    !videoSource;'),
        'isSourceNotFound must trigger whenever detail resolution is done and videoSource is absent',
      );
      assert.ok(
        !content.includes('Boolean(currentEpisode?.dataId);\n  const hasError'),
        'isSourceNotFound must not mask errors when currentEpisode dataId is missing',
      );
    });

    it('should verify PlayerScreen falls back to storedProgress dataId and serverId from MMKV for instant resume', () => {
      const content = fs.readFileSync(playerIndexPath, 'utf8');

      assert.ok(
        content.includes('params.dataId || storedProgress?.dataId'),
        'currentEpisode must fall back to storedProgress.dataId when params.dataId is omitted',
      );
      assert.ok(
        content.includes('AppStorage.getWatchProgress(animeSlug, initialEpisodeNumber)?.serverId'),
        'activeServerId must fall back to storedProgress.serverId when params.serverId is omitted',
      );
    });

    it('should verify DetailEpisodesGrid renders clean loading state when isLoading is true during placeholder mount', () => {
      const gridContent = fs.readFileSync(detailGridPath, 'utf8');
      const indexContent = fs.readFileSync(detailIndexPath, 'utf8');

      assert.ok(
        gridContent.includes('isLoading?: boolean;'),
        'DetailEpisodesGridProps must declare isLoading?: boolean',
      );
      assert.ok(
        gridContent.includes('Caricamento episodi in corso...'),
        'DetailEpisodesGrid must render loading feedback while episodes are being fetched',
      );
      assert.ok(
        indexContent.includes('isLoading={isDetailLoading || (isFetching && !hasEpisodes)}'),
        'DetailScreen must pass isLoading state to DetailEpisodesGrid',
      );
    });

    it('should verify useDpadPrefetch explicitly requests memory-disk cachePolicy for image prefetching', () => {
      const content = fs.readFileSync(prefetchHookPath, 'utf8');

      assert.ok(
        content.includes("Image.prefetch(cw.thumbnail, 'memory-disk')"),
        'useDpadPrefetch must request memory-disk cache for continue watching thumbnails',
      );
      assert.ok(
        content.includes("Image.prefetch(anime.thumbnail, 'memory-disk')"),
        'useDpadPrefetch must request memory-disk cache for anime thumbnails',
      );
      assert.ok(
        content.includes("Image.prefetch(anime.banner, 'memory-disk')"),
        'useDpadPrefetch must request memory-disk cache for anime banners',
      );
    });

    it('should verify DetailHeroPanel and HomeHero use memory-disk caching for zero-flicker leanback transitions', () => {
      const heroContent = fs.readFileSync(detailHeroPath, 'utf8');
      const homeHeroContent = fs.readFileSync(homeHeroPath, 'utf8');

      assert.ok(
        heroContent.includes('cachePolicy="memory-disk"'),
        'DetailHeroPanel must use memory-disk cachePolicy on poster and episode showcase images',
      );
      assert.ok(
        homeHeroContent.includes('cachePolicy="memory-disk"'),
        'HomeHero must use memory-disk cachePolicy on backdrop and mini slider cards',
      );
    });

    it('should verify AppStorage.cleanupExpiredHistory properly increments removedCount when purging watch progress', () => {
      const now = Date.now();
      const hundredDaysAgo = now - 100 * 24 * 60 * 60 * 1000;

      // Seed old watch progress
      AppStorage.setObject('user.progress.test-cleanup.1', {
        animeId: 'test-cleanup',
        episodeNumber: 1,
        updatedAt: hundredDaysAgo,
        percentage: 50,
      });

      const removed = AppStorage.cleanupExpiredHistory(90);
      assert.ok(removed >= 1, `cleanupExpiredHistory must count purged progress items (got ${removed})`);
      assert.strictEqual(AppStorage.getWatchProgress('test-cleanup', 1), undefined);
    });
  });
});
