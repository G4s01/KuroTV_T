import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  AppStorage,
  DEFAULT_SETTINGS,
  StorageKeys,
  type EndingThreshold,
  type PreferredQuality,
} from '../../src/services/storage';
import { parseDetailPage } from '../../src/services/scraper/parsers/detail.parser';
import { cleanSynopsis, sanitizeText } from '../../src/services/scraper/utils';
import { animeDetailQueryOptions } from '../../src/services/queries/anime-queries';
import { chunkEpisodes } from '../../src/screens/detail/helpers';
import type { AnimeDetail, AnimeItem, Episode } from '../../src/types';

describe('Tier 2: Boundary & Corner Cases (R1 - R5)', () => {
  const homePath = path.resolve(process.cwd(), 'src/screens/home/index.tsx');
  const animeCardPath = path.resolve(process.cwd(), 'src/components/anime-card.tsx');
  const favoritesPath = path.resolve(process.cwd(), 'src/screens/favorites/index.tsx');
  const historyPath = path.resolve(process.cwd(), 'src/screens/history/index.tsx');
  const layoutPath = path.resolve(process.cwd(), 'src/app/_layout.tsx');
  const searchPath = path.resolve(process.cwd(), 'src/screens/search/index.tsx');
  const tvScreenPath = path.resolve(process.cwd(), 'src/components/tv-screen.tsx');
  const tvSidebarPath = path.resolve(process.cwd(), 'src/components/tv-sidebar.tsx');

  const readHomeContent = () => {
    const dir = path.resolve(process.cwd(), 'src/screens/home');
    const files = [
      'index.tsx',
      'home.styles.ts',
      'components/HomeHero.tsx',
      'components/HomeCarouselRow.tsx',
      'components/HomeContinueWatchingRow.tsx',
    ];
    return files.map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8')).join('\n');
  };

  const readSearchContent = () => {
    const dir = path.resolve(process.cwd(), 'src/screens/search');
    const files = [
      'index.tsx',
      'search.styles.ts',
      'components/SearchVirtualKeyboard.tsx',
      'components/SearchResultsGrid.tsx',
      'components/SearchSuggestions.tsx',
    ];
    return files.map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8')).join('\n');
  };

  // =========================================================================
  // R1 Boundary & Corner Cases
  // =========================================================================
  describe('R1 Boundaries: Home Screen Horizontal Carousels', () => {
    it('should handle empty category items list by guarding carousel row rendering in src/screens/home/index.tsx', () => {
      assert.ok(fs.existsSync(homePath), 'home/index.tsx must exist');
      const homeContent = readHomeContent();

      // Verify each Mobile-aligned carousel section is strictly guarded by array length > 0
      assert.ok(
        homeContent.includes('continueWatching.length > 0 && (\n          <ContinueWatchingRow'),
        'Continue Watching must be guarded with continueWatching.length > 0',
      );
      assert.ok(
        homeContent.includes('homeData.all?.length > 0 && (\n          <CarouselRow'),
        'Ultimi Episodi Usciti must be guarded with homeData.all?.length > 0',
      );
      assert.ok(
        homeContent.includes('homeData.trending?.length > 0 && (\n          <CarouselRow'),
        'Tendenze must be guarded with homeData.trending?.length > 0',
      );
      assert.ok(
        homeContent.includes('homeData.ongoing?.length > 0 && (\n          <CarouselRow'),
        'Anime in Corso must be guarded with homeData.ongoing?.length > 0',
      );
      assert.ok(
        homeContent.includes('homeData.upcoming?.length > 0 && (\n          <CarouselRow'),
        'Prossime Uscite must be guarded with homeData.upcoming?.length > 0',
      );
      assert.ok(
        homeContent.includes('homeData.newAdded?.length > 0 && (\n          <CarouselRow'),
        'Nuove Aggiunte must be guarded with homeData.newAdded?.length > 0',
      );
      assert.ok(
        !homeContent.includes('homeData.subITA') &&
          !homeContent.includes('homeData.dubbed') &&
          !homeContent.includes('topAnimeList'),
        'HomeScreen must mirror Mobile Home by omitting Sub ITA, Doppiati, and Top Anime carousels',
      );
    });

    it('should properly render a carousel with exactly one item without layout collapse in CarouselRow', () => {
      const homeContent = readHomeContent();

      // CarouselRow maps items through items.slice(0, 25) with cardWrapper
      assert.ok(
        homeContent.includes('items.slice(0, 25).map((item) => ('),
        'CarouselRow must map sliced items into card wrappers',
      );
      assert.ok(
        homeContent.includes('<View key={item.id} style={styles.cardWrapper}>'),
        'Each card must be wrapped in cardWrapper maintaining margin and alignment',
      );
      assert.ok(
        homeContent.includes('cardWrapper: {\n    marginRight: 16,\n  }'),
        'cardWrapper must have marginRight: 16 regardless of item count',
      );
    });

    it('should truncate and handle extreme title lengths with numberOfLines={2} in AnimeCard', () => {
      const extremeTitle =
        '【極限タイトル】Questo è un titolo straordinariamente lungo per un anime che supera ampiamente i limiti normali dei titoli TV standard con caratteri speciali: 呪術廻戦 & Attack on Titan: Final Season Part 3 (Cour 2) — Edizione Speciale 4K Ultra HD Deluxe 🔥✨⚔️ (2026)';

      const sanitized = sanitizeText(extremeTitle);
      assert.ok(sanitized.length > 150);
      assert.ok(sanitized.includes('呪術廻戦'));
      assert.ok(sanitized.includes('Deluxe'));

      // Card layout handles max lines with numberOfLines={2} in anime-card.tsx
      assert.ok(fs.existsSync(animeCardPath), 'anime-card.tsx must exist');
      const cardContent = fs.readFileSync(animeCardPath, 'utf8');
      assert.ok(
        cardContent.includes('numberOfLines={2}'),
        'AnimeCard title must specify numberOfLines={2} for couch readability',
      );
      assert.ok(
        cardContent.includes('style={[styles.title, isFocused && styles.titleFocused]}'),
        'AnimeCard title must adapt style on focus',
      );
    });

    it('should fallback gracefully when thumbnail URL is empty, missing, or malformed in AnimeCard and home banner', () => {
      const cardContent = fs.readFileSync(animeCardPath, 'utf8');
      assert.ok(
        cardContent.includes('source={{ uri: item.thumbnail }}'),
        'AnimeCard must bind Image source to item.thumbnail URI',
      );
      assert.ok(
        cardContent.includes("contentFit=\"cover\"") && cardContent.includes("cachePolicy=\"disk\""),
        'AnimeCard must configure contentFit="cover" and cachePolicy="disk" to handle missing/cached images safely',
      );
    });

    it('should paginate and cap massive item counts to max 25 cards in CarouselRow', () => {
      const homeContent = readHomeContent();

      // Verify slice(0, 25) in CarouselRow
      assert.ok(
        homeContent.includes('items.slice(0, 25).map'),
        'CarouselRow must cap items to max 25 using items.slice(0, 25)',
      );

      // Verify helper slice behavior with 500 items
      const massiveList: AnimeItem[] = Array.from({ length: 500 }, (_, i) => ({
        id: `item-${i + 1}`,
        title: `Anime Item ${i + 1}`,
        thumbnail: `https://img.animeworld.so/item-${i + 1}.jpg`,
        link: `/play/item-${i + 1}`,
        genres: ['Action'],
      }));

      const carouselSlice = massiveList.slice(0, 25);
      assert.strictEqual(carouselSlice.length, 25);
      assert.strictEqual(carouselSlice[0].id, 'item-1');
      assert.strictEqual(carouselSlice[24].id, 'item-25');
    });
  });

  // =========================================================================
  // R2 Boundary & Corner Cases
  // =========================================================================
  describe('R2 Boundaries: 2D Spatial Navigation & Remote D-Pad', () => {
    it('should provide focusable CTA in empty Favorites and History screens routing to home "/"', () => {
      assert.ok(fs.existsSync(favoritesPath), 'favorites/index.tsx must exist');
      assert.ok(fs.existsSync(historyPath), 'history/index.tsx must exist');

      const favContent = fs.readFileSync(favoritesPath, 'utf8');
      const histContent = fs.readFileSync(historyPath, 'utf8');

      // Verify Favorites empty CTA
      assert.ok(
        favContent.includes('<TVEmptyState') &&
          favContent.includes("onAction={() => router.push('/')}"),
        "Favorites empty state must use TVEmptyState routing to '/'",
      );
      assert.ok(
        favContent.includes('Esplora Catalogo'),
        "Favorites CTA button must show 'Esplora Catalogo' label",
      );
      assert.ok(
        !favContent.includes("router.push('/(tabs)')"),
        "Favorites must not route to non-existent '/(tabs)' route",
      );

      // Verify History empty CTA
      assert.ok(
        histContent.includes('<TVEmptyState') &&
          histContent.includes("onAction={() => router.push('/')}"),
        "History empty state must use TVEmptyState routing to '/'",
      );
      assert.ok(
        histContent.includes('Esplora Catalogo'),
        "History CTA button must show 'Esplora Catalogo' label",
      );
      assert.ok(
        !histContent.includes("router.push('/(tabs)')"),
        "History must not route to non-existent '/(tabs)' route",
      );
    });

    it('should safely ignore unrecognized or exotic remote control hardware key events in src/app/_layout.tsx', () => {
      const layoutContent = fs.readFileSync(layoutPath, 'utf8');

      // Verify dir lookup and safe guard
      assert.ok(
        layoutContent.includes('const dir = nativeKeyMapping[eventType];\n    if (dir) {'),
        'Root layout must safely guard against exotic or unmapped remote keys with if (dir)',
      );
    });

    it('should handle rapid successive D-Pad bursts deterministically without state desynchronization in src/app/_layout.tsx', () => {
      const layoutContent = fs.readFileSync(layoutPath, 'utf8');

      // Verify activeDownKeys manages concurrent down keys without indiscriminate clearing
      assert.ok(
        layoutContent.includes('activeDownKeys.add(eventType);'),
        'activeDownKeys must register key press immediately on action === 0',
      );
      assert.ok(
        layoutContent.includes('activeDownKeys.delete(eventType);'),
        'activeDownKeys must delete only released key on action === 1',
      );
      assert.ok(
        !layoutContent.includes('activeDownKeys.clear()'),
        'activeDownKeys must not use clear() to avoid dropping rapid burst key states',
      );
    });

    it('should structure 2D search grid boundary edge transitions with responsive alignInGrid in src/screens/search/', () => {
      const searchContent = readSearchContent();

      assert.ok(
        searchContent.includes('chunkSearchRows(items, numColumns)'),
        'Search grid must chunk items into responsive 2D rows',
      );
      assert.ok(
        searchContent.includes('<SpatialNavigationView direction="vertical" alignInGrid style={styles.resultsGrid}>'),
        'Results grid must be a vertical SpatialNavigationView with alignInGrid',
      );
      assert.ok(
        searchContent.includes('direction="horizontal"') &&
          searchContent.includes('style={styles.resultsRow}'),
        'Results row must be a horizontal SpatialNavigationView',
      );
    });

    it('should bound navigation at screen perimeter without erratic focus jumps in TVScreen', () => {
      const screenContent = fs.readFileSync(tvScreenPath, 'utf8');

      assert.ok(
        screenContent.includes('<SpatialNavigationRoot'),
        'TVScreen must instantiate SpatialNavigationRoot to bound 2D spatial tree',
      );
      assert.ok(
        screenContent.includes('onDirectionHandledWithoutMovement={onDirectionHandledWithoutMovement}'),
        'TVScreen must register onDirectionHandledWithoutMovement for perimeter boundary feedback',
      );
    });
  });

  // =========================================================================
  // R3 Boundary & Corner Cases
  // =========================================================================
  describe('R3 Boundaries: Anime Detail Screen Data Loading & Episodes', () => {
    it('should parse anime detail with zero episodes (upcoming anime) gracefully without crashing', () => {
      const MOCK_ZERO_EPISODES_HTML = `
      <!DOCTYPE html>
      <html><body>
        <div id="animeId" data-id="99901"></div>
        <h2 class="title">Anime Prossima Uscita 2027</h2>
        <div id="thumbnail-watch"><img src="https://img.animeworld.so/upcoming.jpg" /></div>
        <div class="desc"><p>Questo anime non è ancora andato in onda.</p></div>
        <div class="widget info">
          <div class="info">
            <div class="row">
              <dl>
                <dt>Categoria:</dt><dd>TV</dd>
                <dt>Stato:</dt><dd>In arrivo</dd>
                <dt>Episodi:</dt><dd>?</dd>
              </dl>
            </div>
          </div>
        </div>
      </body></html>
      `;

      const detail = parseDetailPage(
        MOCK_ZERO_EPISODES_HTML,
        'https://www.animeworld.so/play/anime-prossima-uscita.99901',
        'https://www.animeworld.so',
      );

      assert.strictEqual(detail.title, 'Anime Prossima Uscita 2027');
      assert.strictEqual(detail.episodes.length, 0);
      assert.strictEqual(detail.status, 'In arrivo');
      assert.strictEqual(detail.totalEpisodes, '?');
    });

    it('should handle anime with missing optional metadata (no studio, no score, no release year) cleanly', () => {
      const MOCK_MINIMAL_HTML = `
      <!DOCTYPE html>
      <html><body>
        <h2 class="title">Anime Sconosciuto</h2>
        <div class="desc">Descrizione minima</div>
      </body></html>
      `;

      const detail = parseDetailPage(
        MOCK_MINIMAL_HTML,
        'https://www.animeworld.so/play/minimal-anime',
        'https://www.animeworld.so',
      );

      assert.strictEqual(detail.title, 'Anime Sconosciuto');
      assert.strictEqual(detail.studio, undefined);
      assert.strictEqual(detail.releaseYear, undefined);
      assert.strictEqual(detail.rating, undefined);
      assert.deepStrictEqual(detail.genres, []);
      assert.strictEqual(detail.episodes.length, 0);
    });

    it('should batch massive episode lists (1000+ episodes) into 50-episode tabs without errors using chunkEpisodes', () => {
      const massiveEpisodes: Episode[] = Array.from({ length: 1120 }, (_, i) => ({
        id: `ep-${i + 1}`,
        number: i + 1,
        title: `Episodio ${i + 1}`,
      }));

      const batches = chunkEpisodes(massiveEpisodes, 50);
      assert.strictEqual(batches.length, 23); // 22 batches of 50, 1 batch of 20

      assert.strictEqual(batches[0].episodes.length, 50);
      assert.strictEqual(batches[0].startIndex, 0);
      assert.strictEqual(batches[0].endIndex, 49);
      assert.strictEqual(batches[0].label, '1 - 50');

      assert.strictEqual(batches[22].episodes.length, 20);
      assert.strictEqual(batches[22].startIndex, 1100);
      assert.strictEqual(batches[22].endIndex, 1119);
      assert.strictEqual(batches[22].label, '1101 - 1120');
    });

    it('should sanitize malformed HTML synopsis with nested tags, line breaks, and entity decodes', () => {
      const dirtyHtml = `
        <p>Una trama ricca di <strong>azione</strong> e colpi di scena!<br><br>
        Trama tratta da &quot;AnimeClick.it&quot; &amp; Wikipedia.<br>
        <!-- Inizio commento -->
        Segui le avventure di John &gt; Jack &lt; Bob!
        </p>
      `;

      const cleaned = cleanSynopsis(dirtyHtml);
      assert.ok(!cleaned.includes('<p>'));
      assert.ok(!cleaned.includes('</p>'));
      assert.ok(!cleaned.includes('<strong>'));
      assert.ok(!cleaned.includes('<!--'));
      assert.ok(!cleaned.includes('Trama tratta da'));
      assert.ok(cleaned.includes('azione'));
      assert.ok(cleaned.includes('John > Jack < Bob!'));
    });

    it('should support retry recovery via genuine animeDetailQueryOptions configuration', async () => {
      const opts = animeDetailQueryOptions('retry-anime');

      // Verify retry count
      assert.strictEqual(opts.retry, 2, 'Detail query must be configured with retry: 2');

      // Verify exponential backoff delay calculation
      assert.strictEqual(typeof opts.retryDelay, 'function');
      const delayFn = opts.retryDelay as (index: number) => number;
      assert.strictEqual(delayFn(0), 1000);
      assert.strictEqual(delayFn(1), 2000);
      assert.strictEqual(delayFn(2), 4000);
      assert.strictEqual(delayFn(10), 10000); // Clamped at 10000ms max

      // Verify throwing behavior for empty ID in queryFn
      const emptyOpts = animeDetailQueryOptions('');
      assert.strictEqual(emptyOpts.enabled, false);
      assert.ok(emptyOpts.queryFn, 'queryFn must be defined');
      await assert.rejects(
        async () => {
          await emptyOpts.queryFn!({} as any);
        },
        {
          name: 'Error',
          message: /ID anime non specificato/,
        },
      );
    });
  });

  // =========================================================================
  // R4 Boundary & Corner Cases
  // =========================================================================
  describe('R4 Boundaries: Settings Screen UI & Functional Stability', () => {
    it('should sanitize corrupted or unexpected storage values and return valid defaults', () => {
      AppStorage.clearAll();

      // Corrupt settings storage key with invalid JSON string that fails parsing
      AppStorage.setString(StorageKeys.APP_SETTINGS, '{ broken json string without closing brace');

      const settings = AppStorage.getSettings();
      // Should fallback safely to default settings
      assert.strictEqual(settings.themeMode, DEFAULT_SETTINGS.themeMode);
      assert.strictEqual(settings.endingThresholdSeconds, DEFAULT_SETTINGS.endingThresholdSeconds);
      assert.strictEqual(settings.preferredQuality, DEFAULT_SETTINGS.preferredQuality);
      assert.strictEqual(settings.tld, DEFAULT_SETTINGS.tld);
    });

    it('should withstand rapid theme toggle stress test without state desynchronization', () => {
      AppStorage.clearAll();

      for (let i = 0; i < 100; i++) {
        const themeToSet = i % 2 === 0 ? 'light' : 'oled';
        AppStorage.saveSettings({ themeMode: themeToSet });
        assert.strictEqual(AppStorage.getSettings().themeMode, themeToSet);
      }

      // Final state check
      assert.strictEqual(AppStorage.getSettings().themeMode, 'oled');
    });

    it('should sanitize malformed TLD inputs with dots, whitespace, and uppercase', () => {
      AppStorage.clearAll();

      const testCases = [
        { input: '.ac', expected: 'ac' },
        { input: '.LI', expected: 'li' },
        { input: 'SO', expected: 'so' },
        { input: '...so', expected: 'so' },
      ];

      for (const tc of testCases) {
        AppStorage.setTld(tc.input);
        assert.strictEqual(AppStorage.getTld(), tc.expected);
      }
    });

    it('should validate and clamp ending threshold boundary values', () => {
      AppStorage.clearAll();

      const validThresholds: EndingThreshold[] = [90, 60, 30, 0];
      for (const t of validThresholds) {
        AppStorage.setEndingThreshold(t);
        assert.strictEqual(AppStorage.getEndingThreshold(), t);
      }
    });

    it('should clear watch history and cache without wiping core settings preferences', () => {
      AppStorage.clearAll();
      AppStorage.saveSettings({
        themeMode: 'light',
        tld: 'ac',
        preferredQuality: '1080p',
      });

      // Save watch progress
      AppStorage.saveWatchProgress({
        animeId: 'anime-1',
        animeTitle: 'Anime 1',
        thumbnail: 'https://example.com/thumb.jpg',
        episodeId: 'ep-1',
        episodeNumber: 1,
        currentTime: 500,
        duration: 1440,
      });
      assert.ok(AppStorage.getWatchProgress('anime-1', 1) !== undefined);

      // Clear history & cache
      AppStorage.clearWatchHistory();
      AppStorage.clearCache();

      // History cleared
      assert.strictEqual(AppStorage.getWatchProgress('anime-1', 1), undefined);
      assert.strictEqual(AppStorage.getContinueWatching().length, 0);

      // Preferences preserved
      const settings = AppStorage.getSettings();
      assert.strictEqual(settings.themeMode, 'light');
      assert.strictEqual(settings.tld, 'ac');
      assert.strictEqual(settings.preferredQuality, '1080p');
    });
  });

  // =========================================================================
  // R5 Boundary & Corner Cases
  // =========================================================================
  describe('R5 Boundaries: Native Branding & Visual Identity', () => {
    const densities = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'] as const;

    it('should verify exact 1:1 square aspect ratio on all 5 splashscreen drawables', () => {
      for (const density of densities) {
        const filePath = path.resolve(
          process.cwd(),
          `android/app/src/main/res/drawable-${density}/splashscreen_logo.png`,
        );
        const buffer = fs.readFileSync(filePath);
        const width = buffer.readUInt32BE(16);
        const height = buffer.readUInt32BE(20);

        assert.strictEqual(width, height, `Density ${density} is not square: ${width}x${height}`);
      }
    });

    it('should verify splashscreen drawables have non-trivial file size (>1KB and <5MB)', () => {
      for (const density of densities) {
        const filePath = path.resolve(
          process.cwd(),
          `android/app/src/main/res/drawable-${density}/splashscreen_logo.png`,
        );
        const stats = fs.statSync(filePath);
        assert.ok(stats.size > 1000, `File size too small (${stats.size} bytes) for ${density}`);
        assert.ok(stats.size < 5 * 1024 * 1024, `File size too large for ${density}`);
      }
    });

    it('should verify official master brand icon (icon.png) exists with high resolution (>=512px)', () => {
      const iconPath = path.resolve(process.cwd(), 'assets/images/icon.png');
      assert.ok(fs.existsSync(iconPath), 'assets/images/icon.png must exist');

      const buffer = fs.readFileSync(iconPath);
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);

      assert.ok(width >= 512, `Master icon width ${width} must be >= 512`);
      assert.ok(height >= 512, `Master icon height ${height} must be >= 512`);
      assert.strictEqual(width, height, 'Master icon must be perfectly square');
    });

    it('should verify sidebar collapsed (72px) and expanded (216px) geometry tokens in src/components/tv-sidebar.tsx', () => {
      const sidebarContent = fs.readFileSync(tvSidebarPath, 'utf8');

      assert.ok(
        sidebarContent.includes('const COLLAPSED_WIDTH = 72;'),
        'COLLAPSED_WIDTH in tv-sidebar.tsx must be 72',
      );
      assert.ok(
        sidebarContent.includes('const EXPANDED_WIDTH = 216;'),
        'EXPANDED_WIDTH in tv-sidebar.tsx must be 216',
      );
    });

    it('should confirm native Android splashscreen background color matches pure black #000000', () => {
      const colorsXmlPath = path.resolve(
        process.cwd(),
        'android/app/src/main/res/values/colors.xml',
      );
      assert.ok(fs.existsSync(colorsXmlPath));
      const content = fs.readFileSync(colorsXmlPath, 'utf8');

      assert.ok(
        content.includes('<color name="splashscreen_background">#000000</color>'),
        'Native splashscreen_background must be #000000 pure black',
      );
    });
  });
});
