import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { oledTheme, lightTheme } from '../../src/theme/unistyles';
import {
  AppStorage,
  DEFAULT_SETTINGS,
  type EndingThreshold,
} from '../../src/services/storage';
import { parseDetailPage } from '../../src/services/scraper/parsers/detail.parser';
import { parseHomePage } from '../../src/services/scraper/parsers/home.parser';
import { resolveVideoSource } from '../../src/services/scraper/parsers/video.parser';
import { animeDetailQueryOptions } from '../../src/services/queries/anime-queries';
import { Directions } from 'react-tv-space-navigation';
import type { AnimeDetail, AnimeItem, Episode } from '../../src/types';

describe('Tier 4: Real-World Application Scenarios', () => {
  const tvScreenPath = path.resolve(process.cwd(), 'src/components/tv-screen.tsx');
  const tvSidebarPath = path.resolve(process.cwd(), 'src/components/tv-sidebar.tsx');
  const homePath = path.resolve(process.cwd(), 'src/screens/home/index.tsx');
  const detailPath = path.resolve(process.cwd(), 'src/screens/detail/index.tsx');
  const favoritesPath = path.resolve(process.cwd(), 'src/screens/favorites/index.tsx');
  const historyPath = path.resolve(process.cwd(), 'src/screens/history/index.tsx');
  const layoutPath = path.resolve(process.cwd(), 'src/app/_layout.tsx');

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

  beforeEach(() => {
    AppStorage.clearAll();
  });

  // =========================================================================
  // Scenario 1: Cold Boot to Home Carousel Navigation
  // =========================================================================
  it('Scenario 1: Cold Boot to Home Carousel Navigation (R1, R2, R5)', () => {
    // Step 1: Cold Boot Native Branding check
    const splashXmlPath = path.resolve(
      process.cwd(),
      'android/app/src/main/res/values/colors.xml',
    );
    const colorsXml = fs.readFileSync(splashXmlPath, 'utf8');
    assert.ok(colorsXml.includes('<color name="splashscreen_background">#000000</color>'));

    const splashMdpi = path.resolve(
      process.cwd(),
      'android/app/src/main/res/drawable-mdpi/splashscreen_logo.png',
    );
    assert.ok(fs.existsSync(splashMdpi));

    // Step 2: Storage Boot Initialization
    const initialSettings = AppStorage.getSettings();
    assert.strictEqual(initialSettings.themeMode, 'oled');
    assert.strictEqual(initialSettings.tld, 'so');
    assert.strictEqual(initialSettings.endingThresholdSeconds, 90);

    // Step 3: Home Data Loaded & Parsed
    const mockHomeHtml = `
      <div id="swiper-container"><div class="items swiper-wrapper">
        <div class="item swiper-slide" style="background-image: url('https://img.animeworld.so/backdrop/hero.jpg');">
          <a class="name" href="/play/solo-leveling.sl01">Solo Leveling</a>
        </div>
      </div></div>
      <div class="hotnew"><div class="widget-body"><div class="content">
        <div class="item"><div class="inner"><a class="name" href="/play/jjk.01">JJK</a><img src="jjk.jpg" /></div></div>
        <div class="item"><div class="inner"><a class="name" href="/play/ds.01">DS</a><img src="ds.jpg" /></div></div>
      </div></div></div>
    `;
    const home = parseHomePage(mockHomeHtml, 'https://www.animeworld.so');
    assert.strictEqual(home.sliders.length, 1);
    assert.strictEqual(home.all.length, 2);

    // Step 4: 2D Spatial Navigation traversal verified in TVScreen and Home
    assert.ok(fs.existsSync(tvScreenPath), 'tv-screen.tsx must exist');
    const screenContent = fs.readFileSync(tvScreenPath, 'utf8');

    // Horizontal bridge between Sidebar and Main Content
    assert.ok(
      screenContent.includes(
        '<SpatialNavigationView direction="horizontal" style={styles.layoutWrapper}>',
      ),
      'TVScreen must use horizontal SpatialNavigationView connecting sidebar and content',
    );
    assert.ok(
      screenContent.includes(
        '<SpatialNavigationView direction="vertical" style={styles.contentWithSidebar}>',
      ),
      'TVScreen content container must be vertical SpatialNavigationView',
    );

    // Horizontal category carousels in Home
    assert.ok(fs.existsSync(homePath), 'home/index.tsx must exist');
    const homeContent = readHomeContent();

    assert.ok(
      homeContent.includes('<SpatialNavigationScrollView\n        horizontal') ||
        homeContent.includes('SpatialNavigationScrollView\n        horizontal'),
      'Home screen must scroll carousel rows horizontally',
    );
    assert.ok(
      homeContent.includes('<SpatialNavigationView direction="horizontal">'),
      'Home screen cards inside each row must be enclosed in horizontal SpatialNavigationView',
    );
    assert.ok(
      homeContent.includes("carouselContent: {\n    flexDirection: 'row',\n    alignItems: 'center',"),
      "Home screen carousel content must use flexDirection: 'row'",
    );
  });

  // =========================================================================
  // Scenario 2: Catalog Browse -> Detail -> Episode Selection -> Playback
  // =========================================================================
  it('Scenario 2: Catalog Browse -> Detail -> Episode Selection -> Playback (R1, R2, R3)', () => {
    // Step 1: User selects anime card from Home carousel
    const selectedCard: AnimeItem = {
      id: 'frieren-oltre-la-fine.xyz99',
      title: 'Frieren: Oltre la Fine del Viaggio',
      thumbnail: 'https://img.animeworld.so/frieren.jpg',
      link: '/play/frieren-oltre-la-fine.xyz99',
      genres: ['Fantasy'],
    };

    assert.strictEqual(selectedCard.id, 'frieren-oltre-la-fine.xyz99');

    // Step 2: Detail page loads and parses HTML
    const mockDetailHtml = `
      <!DOCTYPE html><html><body>
        <div id="animeId" data-id="12345"></div>
        <h2 class="title">Frieren: Oltre la Fine del Viaggio</h2>
        <div id="thumbnail-watch"><img src="https://img.animeworld.so/frieren.jpg" /></div>
        <div class="desc"><p>Avventura di Frieren.</p></div>
        <div class="widget info"><div class="info"><div class="row"><dl>
          <dt>Categoria:</dt><dd>TV</dd>
          <dt>Stato:</dt><dd>Finito</dd>
          <dt>Episodi:</dt><dd>2</dd>
        </dl></div></div></div>
        <div class="server" data-name="9">
          <ul class="episodes range">
            <li class="episode"><a data-id="aw-ep-1" data-episode-num="1" href="/play/frieren-ep-1">1</a></li>
            <li class="episode"><a data-id="aw-ep-2" data-episode-num="2" href="/play/frieren-ep-2">2</a></li>
          </ul>
        </div>
      </body></html>
    `;

    const detail: AnimeDetail = parseDetailPage(
      mockDetailHtml,
      `https://www.animeworld.so${selectedCard.link}`,
      'https://www.animeworld.so',
    );

    // Crucial check: slug is preserved as animeId (not numeric 12345)
    assert.strictEqual(detail.id, 'frieren-oltre-la-fine.xyz99');
    assert.strictEqual(detail.episodes.length, 2);

    // Step 3: User focuses Episode 1 and selects it
    const selectedEpisode = detail.episodes[0];
    assert.strictEqual(selectedEpisode.number, 1);
    assert.strictEqual(selectedEpisode.dataId, 'aw-ep-1');

    // Step 4: Player initializes playback with auto-resume check
    const savedProgress = AppStorage.getWatchProgress(detail.id, selectedEpisode.number);
    assert.strictEqual(savedProgress, undefined); // First time watching

    // Save initial progress after 5 minutes of viewing
    AppStorage.saveWatchProgress({
      animeId: detail.id,
      animeTitle: detail.title,
      thumbnail: detail.thumbnail,
      episodeId: selectedEpisode.id,
      episodeNumber: selectedEpisode.number,
      currentTime: 300,
      duration: 1440,
    });

    const updatedProgress = AppStorage.getWatchProgress(detail.id, selectedEpisode.number);
    assert.ok(updatedProgress !== undefined);
    assert.strictEqual(updatedProgress?.currentTime, 300);
    assert.strictEqual(updatedProgress?.isCompleted, false);
  });

  // =========================================================================
  // Scenario 3: Error State Recovery: Offline -> Retry -> Successful Load
  // =========================================================================
  it('Scenario 3: Error State Recovery: Offline -> Retry -> Successful Load (R3, R2)', async () => {
    // Step 1: Verify React Query animeDetailQueryOptions error configuration
    const queryOpts = animeDetailQueryOptions('offline-anime');
    assert.strictEqual(queryOpts.retry, 2, 'Detail query must configure retry: 2');
    assert.deepStrictEqual(queryOpts.queryKey, ['anime', 'detail', 'offline-anime']);

    // Query function rejects when animeId is empty or whitespace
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

    // Step 2: Detail screen renders error UI with focusable Retry CTA button
    assert.ok(fs.existsSync(detailPath), 'detail/index.tsx must exist');
    const detailContent = fs.readFileSync(detailPath, 'utf8');

    // Error guard
    assert.ok(
      detailContent.includes('if (isError || !detail) {'),
      'Detail screen must render error view when isError or detail is falsy',
    );

    // Error message and title
    assert.ok(
      detailContent.includes('<Text style={styles.errorTitle}>Errore di caricamento</Text>'),
      'Detail screen error view must show "Errore di caricamento"',
    );

    // Focusable Retry button
    assert.ok(
      detailContent.includes('<TVFocusable\n              autoFocus\n              onSelect={() => {\n                void refetch();\n              }}\n              style={styles.retryButton}>') ||
        (detailContent.includes('void refetch();') && detailContent.includes('style={styles.retryButton}')),
      'Detail screen error view must offer an autoFocus TVFocusable retry button that calls refetch()',
    );
    assert.ok(
      detailContent.includes('Riprova'),
      'Retry button must display "Riprova" label',
    );

    // Focusable Back button
    assert.ok(
      detailContent.includes('router.back()') && detailContent.includes('Torna Indietro'),
      'Detail screen error view must offer a "Torna Indietro" button calling router.back()',
    );

    // Step 3: Network is restored and detail data parses successfully
    const mockSuccessHtml = `
      <html><body>
        <div id="animeId" data-id="54321"></div>
        <h2 class="title">Anime Caricato Con Successo</h2>
        <div class="desc"><p>Descrizione completa dopo ripristino connessione.</p></div>
        <div class="server" data-name="9">
          <ul class="episodes range">
            <li class="episode"><a data-id="aw-ep-1" data-episode-num="1" href="/play/success-ep-1">1</a></li>
          </ul>
        </div>
      </body></html>
    `;
    const recoveredDetail = parseDetailPage(
      mockSuccessHtml,
      'https://www.animeworld.so/play/offline-anime',
      'https://www.animeworld.so',
    );

    // Step 4: Recovery is complete: data loaded, slug preserved
    assert.strictEqual(recoveredDetail.title, 'Anime Caricato Con Successo');
    assert.strictEqual(recoveredDetail.id, 'offline-anime');
    assert.strictEqual(recoveredDetail.episodes.length, 1);
  });

  // =========================================================================
  // Scenario 4: Settings Theme Switch & Persistence (OLED <-> Light)
  // =========================================================================
  it('Scenario 4: Settings Theme Switch & Persistence (OLED <-> Light) (R4, R2)', () => {
    // Step 1: Default boot is OLED
    AppStorage.clearAll();
    assert.strictEqual(AppStorage.getSettings().themeMode, 'oled');
    assert.strictEqual(oledTheme.colors.background, '#000000');

    // Step 2: User opens Settings and toggles to Light
    AppStorage.saveSettings({ themeMode: 'light' });
    assert.strictEqual(AppStorage.getSettings().themeMode, 'light');

    // Step 3: UI colors adapt to pure white
    assert.strictEqual(lightTheme.colors.background, '#FFFFFF');
    assert.strictEqual(lightTheme.colors.text, '#000000');
    assert.strictEqual(lightTheme.colors.focusRing, '#000000');

    // Step 4: Simulate app restart / cold reload
    const reloadedSettings = AppStorage.getSettings();
    assert.strictEqual(reloadedSettings.themeMode, 'light');

    // Step 5: Toggle back to OLED Black
    AppStorage.saveSettings({ themeMode: 'oled' });
    assert.strictEqual(AppStorage.getSettings().themeMode, 'oled');
    assert.strictEqual(oledTheme.colors.background, '#000000');
    assert.strictEqual(oledTheme.colors.focusRing, '#FFFFFF');
  });

  // =========================================================================
  // Scenario 5: Empty Library (Favorites & History) Sidebar Escape
  // =========================================================================
  it('Scenario 5: Empty Library (Favorites & History) Sidebar Escape (R2, R1)', () => {
    // Step 1: Fresh state with empty favorites and history
    AppStorage.clearAll();
    assert.strictEqual(AppStorage.getFavorites().length, 0);
    assert.strictEqual(AppStorage.getWatchHistory().length, 0);

    // Step 2: User navigates from Sidebar to Favorites and History
    assert.ok(fs.existsSync(tvSidebarPath), 'tv-sidebar.tsx must exist');
    const sidebarContent = fs.readFileSync(tvSidebarPath, 'utf8');

    assert.ok(
      sidebarContent.includes("{ key: 'favorites', label: 'Preferiti', route: '/favorites'"),
      "Sidebar must define route '/favorites'",
    );
    assert.ok(
      sidebarContent.includes("{ key: 'history', label: 'Cronologia', route: '/history'"),
      "Sidebar must define route '/history'",
    );

    // Step 3: Screen displays Empty State with actionable CTA in favorites/index.tsx
    assert.ok(fs.existsSync(favoritesPath), 'favorites/index.tsx must exist');
    const favContent = fs.readFileSync(favoritesPath, 'utf8');

    assert.ok(
      favContent.includes('<Text style={styles.emptyTitle}>Nessun anime nei preferiti</Text>'),
      'Favorites empty state must show "Nessun anime nei preferiti"',
    );
    assert.ok(
      favContent.includes("onSelect={() => router.push('/')}"),
      "Favorites empty CTA must route to root '/'",
    );
    assert.ok(
      favContent.includes('Esplora Catalogo'),
      "Favorites empty CTA must display 'Esplora Catalogo'",
    );
    assert.ok(
      !favContent.includes("router.push('/(tabs)')"),
      "Favorites must never route to non-existent '/(tabs)'",
    );

    // Step 4: Screen displays Empty State with actionable CTA in history/index.tsx
    assert.ok(fs.existsSync(historyPath), 'history/index.tsx must exist');
    const histContent = fs.readFileSync(historyPath, 'utf8');

    assert.ok(
      histContent.includes('<Text style={styles.emptyTitle}>Nessuna cronologia</Text>'),
      'History empty state must show "Nessuna cronologia"',
    );
    assert.ok(
      histContent.includes("onSelect={() => router.push('/')}"),
      "History empty CTA must route to root '/'",
    );
    assert.ok(
      histContent.includes('Esplora Catalogo'),
      "History empty CTA must display 'Esplora Catalogo'",
    );
    assert.ok(
      !histContent.includes("router.push('/(tabs)')"),
      "History must never route to non-existent '/(tabs)'",
    );

    // Step 5: Root layout confirms stack defines root index '/' without (tabs)
    assert.ok(fs.existsSync(layoutPath), '_layout.tsx must exist');
    const layoutContent = fs.readFileSync(layoutPath, 'utf8');

    assert.ok(
      layoutContent.includes('<Stack.Screen name="index" />'),
      "Root layout Stack must define 'index' screen representing '/'",
    );
    assert.ok(
      !layoutContent.includes('(tabs)'),
      "Root layout Stack must not contain any '(tabs)' navigator",
    );
  });
});
