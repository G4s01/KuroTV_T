import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { oledTheme, lightTheme } from '../../src/theme/unistyles';
import {
  AppStorage,
  DEFAULT_SETTINGS,
  type EndingThreshold,
  type PreferredQuality,
} from '../../src/services/storage';
import { parseDetailPage } from '../../src/services/scraper/parsers/detail.parser';
import { parseHomePage } from '../../src/services/scraper/parsers/home.parser';
import { resolveVideoSource } from '../../src/services/scraper/parsers/video.parser';
import { AnimeWorldScraper } from '../../src/services/scraper';
import { chunkEpisodes, getPreferredServerId } from '../../src/screens/detail/helpers';
import type { AnimeDetail, Episode, VideoServer } from '../../src/types';

const MOCK_DETAIL_HTML = `
<!DOCTYPE html>
<html>
<body>
  <div id="animeId" data-id="12345"></div>
  <h2 class="title">Frieren: Oltre la Fine del Viaggio</h2>
  <div id="thumbnail-watch"><img src="https://img.animeworld.so/poster/frieren.jpg" /></div>
  <div class="desc"><p>Dopo una missione decennale, la maga Frieren affronta la caducità della vita umana.</p></div>
  <div class="widget info">
    <div class="info">
      <div class="row">
        <dl class="dl-horizontal">
          <dt>Categoria:</dt><dd><a href="/category/tv">Serie TV</a></dd>
          <dt>Audio:</dt><dd>Sub ITA</dd>
          <dt>Data di Uscita:</dt><dd>2023</dd>
          <dt>Stagione:</dt><dd>Autunno 2023</dd>
          <dt>Studio:</dt><dd><a href="/studio/madhouse">Madhouse</a></dd>
          <dt>Genere:</dt><dd><a href="/genre/fantasy">Fantasy</a>, <a href="/genre/drama">Drammatico</a></dd>
          <dt>Voto:</dt><dd><span class="rating">9.1</span></dd>
          <dt>Stato:</dt><dd>Finito</dd>
          <dt>Episodi:</dt><dd>28</dd>
          <dt>Durata:</dt><dd>24 min</dd>
        </dl>
      </div>
    </div>
  </div>
  <div class="server" data-name="9">
    <span class="server-tab">AnimeWorld Server</span>
    <ul class="episodes range" data-range-id="0">
      <li class="episode"><a data-id="aw-ep-1" data-episode-num="1" href="/play/frieren-ep-1">1</a></li>
      <li class="episode"><a data-id="aw-ep-2" data-episode-num="2" href="/play/frieren-ep-2">2</a></li>
    </ul>
  </div>
  <div class="server" data-name="8">
    <span class="server-tab">Streamtape</span>
    <ul class="episodes range" data-range-id="0">
      <li class="episode"><a data-id="st-ep-1" data-episode-num="1" href="/play/frieren-ep-1-st">1</a></li>
      <li class="episode"><a data-id="st-ep-2" data-episode-num="2" href="/play/frieren-ep-2-st">2</a></li>
    </ul>
  </div>
</body>
</html>
`;

describe('Tier 1: Feature Coverage (R1 - R5)', () => {
  const homePath = path.resolve(process.cwd(), 'src/screens/home/index.tsx');
  const animeCardPath = path.resolve(process.cwd(), 'src/components/anime-card.tsx');
  const tvScreenPath = path.resolve(process.cwd(), 'src/components/tv-screen.tsx');
  const tvSidebarPath = path.resolve(process.cwd(), 'src/components/tv-sidebar.tsx');
  const layoutPath = path.resolve(process.cwd(), 'src/app/_layout.tsx');
  const playerPath = path.resolve(process.cwd(), 'src/screens/player/index.tsx');
  const readPlayerContent = () => {
    const dir = path.resolve(process.cwd(), 'src/screens/player');
    const files = [
      'index.tsx',
      'player.styles.ts',
      'components/PlayerOSDControls.tsx',
      'components/PlayerEpisodesDrawer.tsx',
      'components/PlayerQuickControls.tsx',
      'components/PlayerEndingModal.tsx',
      'components/PlayerErrorOverlay.tsx',
    ];
    return files
      .filter((f) => fs.existsSync(path.resolve(dir, f)))
      .map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8'))
      .join('\n');
  };
  const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
  const readSettingsContent = () => {
    const dir = path.resolve(process.cwd(), 'src/screens/settings');
    const files = [
      'index.tsx',
      'settings.styles.ts',
      'components/AppearanceSection.tsx',
      'components/MirrorSection.tsx',
      'components/RetentionSection.tsx',
      'components/StorageSection.tsx',
      'components/UpdaterSection.tsx',
    ];
    return files.map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8')).join('\n');
  };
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
  const tvFocusablePath = path.resolve(process.cwd(), 'src/components/tv-focusable.tsx');

  // =========================================================================
  // R1. Home Screen Horizontal Carousels & Layout Fix
  // =========================================================================
  describe('R1: Home Screen Horizontal Carousels & Layout Fix', () => {
    it('should adhere to horizontal carousel scroll nesting contract in src/screens/home/index.tsx', () => {
      assert.ok(fs.existsSync(homePath), 'home/index.tsx must exist');
      const homeContent = readHomeContent();

      // CarouselRow nesting verification
      assert.ok(
        homeContent.includes('<SpatialNavigationScrollView\n        horizontal') ||
          homeContent.includes('<SpatialNavigationScrollView\n        horizontal\n        offsetFromStart={20}\n        contentContainerStyle={styles.carouselContent}'),
        'CarouselRow must wrap horizontal SpatialNavigationScrollView',
      );
      assert.ok(
        homeContent.includes('<SpatialNavigationView direction="horizontal">'),
        'CarouselRow must wrap inner SpatialNavigationView with direction="horizontal"',
      );

      // ContinueWatchingRow nesting verification
      assert.ok(
        homeContent.includes('contentContainerStyle={styles.continueStrip}'),
        'ContinueWatchingRow must use continueStrip content container style',
      );
    });

    it('should enforce row flex layout with side-by-side card placement without vertical wrapping in home styles', () => {
      const homeContent = readHomeContent();

      // Verify carouselContent styles
      assert.ok(
        homeContent.includes("carouselContent: {\n    flexDirection: 'row',\n    alignItems: 'center',"),
        "carouselContent must enforce flexDirection: 'row' and alignItems: 'center'",
      );

      // Verify continueStrip styles
      assert.ok(
        homeContent.includes("continueStrip: {\n    flexDirection: 'row',\n    alignItems: 'center',"),
        "continueStrip must enforce flexDirection: 'row' and alignItems: 'center'",
      );

      // Verify card spacing in cardWrapper
      assert.ok(
        homeContent.includes('cardWrapper: {\n    marginRight: 16,\n  }'),
        'cardWrapper must define marginRight: 16 for consistent horizontal card spacing',
      );
    });

    it('should define consistent card margins and 16:9 / 3:4 TV aspect ratios in Home & AnimeCard', () => {
      const homeContent = readHomeContent();
      const cardContent = fs.readFileSync(animeCardPath, 'utf8');

      // Home passes width=150, height=220 to AnimeCard
      assert.ok(
        homeContent.includes('width={150}') && homeContent.includes('height={220}'),
        'Home screen must render carousel cards with width={150} and height={220}',
      );

      // Continue Watching card dimensions (16:9 widescreen format)
      assert.ok(
        homeContent.includes('width: 206') && homeContent.includes('height: 116'),
        'Continue watching card must define 206x116 dimensions (16:9 widescreen)',
      );

      // AnimeCard default dimensions (compact TV poster aspect ratio)
      assert.ok(
        cardContent.includes('width = 155') && cardContent.includes('height = 230'),
        'AnimeCard must provide default dimensions width=155, height=230 (compact TV poster ratio)',
      );
      assert.ok(
        cardContent.includes('focusedStyle={styles.noOuterBorderFocused}') &&
          !cardContent.includes('rgba('),
        'AnimeCard must suppress duplicate outer focus ring and avoid hardcoded rgba literals',
      );
    });

    it('should bind carousel titles to dynamic theme text token rather than hardcoded colors', () => {
      const homeContent = readHomeContent();

      // Verify theme tokens
      assert.strictEqual(oledTheme.colors.text, '#FFFFFF');
      assert.strictEqual(lightTheme.colors.text, '#000000');
      assert.notStrictEqual(oledTheme.colors.text, lightTheme.colors.text);

      // Verify home style binds carouselTitle to theme.colors.text
      assert.ok(
        homeContent.includes('carouselTitle: {') &&
          homeContent.includes('color: theme.colors.text,'),
        'carouselTitle style must bind color to theme.colors.text token',
      );
    });

    it('should provide high-contrast TV focus feedback token with distinct focusRing and spring scale in TVFocusable', () => {
      // Verify theme tokens
      assert.strictEqual(oledTheme.colors.focusRing, '#FFFFFF');
      assert.strictEqual(lightTheme.colors.focusRing, '#000000');
      assert.strictEqual(oledTheme.colors.focusCard, '#1C1C1C');
      assert.strictEqual(lightTheme.colors.focusCard, '#E2E2E2');

      // Verify TVFocusable implementation in src/components/tv-focusable.tsx
      assert.ok(fs.existsSync(tvFocusablePath), 'tv-focusable.tsx must exist');
      const focusableContent = fs.readFileSync(tvFocusablePath, 'utf8');

      assert.ok(
        focusableContent.includes('focusScale = 1.05') &&
          focusableContent.includes('scale: withSpring(isFocused ? focusScale : 1'),
        'TVFocusable must support configurable focusScale (default 1.05) with spring physics on focus',
      );
      assert.ok(
        focusableContent.includes('borderColor: theme.colors.focusRing,'),
        'TVFocusable must use theme.colors.focusRing for focus border',
      );
      assert.ok(
        focusableContent.includes('backgroundColor: theme.colors.focusCard,'),
        'TVFocusable must use theme.colors.focusCard for focused background',
      );
    });
  });

  // =========================================================================
  // R2. Deterministic 2D Spatial Navigation Hierarchy
  // =========================================================================
  describe('R2: Deterministic 2D Spatial Navigation Hierarchy', () => {
    it('should establish 2D spatial hierarchy between vertical Sidebar and horizontal Content in TVScreen and TVSidebar', () => {
      const screenContent = fs.readFileSync(tvScreenPath, 'utf8');
      const sidebarContent = fs.readFileSync(tvSidebarPath, 'utf8');

      // TVScreen wraps layout in horizontal SpatialNavigationView when withSidebar is active
      assert.ok(
        screenContent.includes('<SpatialNavigationRoot'),
        'TVScreen must instantiate SpatialNavigationRoot',
      );
      assert.ok(
        screenContent.includes(
          '<SpatialNavigationView direction="horizontal" style={styles.layoutWrapper}>',
        ),
        'TVScreen layoutWrapper must be horizontal SpatialNavigationView joining sidebar and content',
      );
      assert.ok(
        screenContent.includes(
          '<SpatialNavigationView direction="vertical" style={styles.contentWithSidebar}>',
        ),
        'TVScreen content container must be vertical SpatialNavigationView',
      );

      // TVSidebar lists items vertically
      assert.ok(
        sidebarContent.includes(
          '<SpatialNavigationView direction="vertical" style={styles.itemsList}>',
        ),
        'TVSidebar itemsList must be vertical SpatialNavigationView',
      );

      // Verify all 5 primary TV sidebar routes
      assert.ok(sidebarContent.includes("route: '/'"), "Sidebar must include home route '/'");
      assert.ok(sidebarContent.includes("route: '/search'"), "Sidebar must include '/search'");
      assert.ok(sidebarContent.includes("route: '/favorites'"), "Sidebar must include '/favorites'");
      assert.ok(sidebarContent.includes("route: '/history'"), "Sidebar must include '/history'");
      assert.ok(sidebarContent.includes("route: '/settings'"), "Sidebar must include '/settings'");
    });

    it('should map all standard D-Pad directional keys in src/app/_layout.tsx', () => {
      const layoutContent = fs.readFileSync(layoutPath, 'utf8');

      assert.ok(layoutContent.includes('up: Directions.UP'), 'Mapping must include standard up');
      assert.ok(layoutContent.includes('down: Directions.DOWN'), 'Mapping must include standard down');
      assert.ok(layoutContent.includes('left: Directions.LEFT'), 'Mapping must include standard left');
      assert.ok(layoutContent.includes('right: Directions.RIGHT'), 'Mapping must include standard right');
      assert.ok(layoutContent.includes('select: Directions.ENTER'), 'Mapping must include select');
      assert.ok(layoutContent.includes('enter: Directions.ENTER'), 'Mapping must include enter');
      assert.ok(layoutContent.includes('dpadUp: Directions.UP'), 'Mapping must include dpadUp');
      assert.ok(layoutContent.includes('dpadDown: Directions.DOWN'), 'Mapping must include dpadDown');
      assert.ok(layoutContent.includes('dpadLeft: Directions.LEFT'), 'Mapping must include dpadLeft');
      assert.ok(layoutContent.includes('dpadRight: Directions.RIGHT'), 'Mapping must include dpadRight');
      assert.ok(layoutContent.includes('dpadCenter: Directions.ENTER'), 'Mapping must include dpadCenter');
    });

    it('should map long-press remote key events in src/app/_layout.tsx', () => {
      const layoutContent = fs.readFileSync(layoutPath, 'utf8');

      assert.ok(layoutContent.includes('longUp: Directions.UP'), 'Mapping must include longUp');
      assert.ok(layoutContent.includes('longDown: Directions.DOWN'), 'Mapping must include longDown');
      assert.ok(layoutContent.includes('longLeft: Directions.LEFT'), 'Mapping must include longLeft');
      assert.ok(layoutContent.includes('longRight: Directions.RIGHT'), 'Mapping must include longRight');
      assert.ok(layoutContent.includes('longSelect: Directions.LONG_ENTER'), 'Mapping must include longSelect mapped to Directions.LONG_ENTER');
    });

    it('should process ACTION_DOWN (0) immediately and deduplicate ACTION_UP in src/app/_layout.tsx', () => {
      const layoutContent = fs.readFileSync(layoutPath, 'utf8');

      // Immediately process action === 0
      assert.ok(
        layoutContent.includes('if (action === 0) {') &&
          layoutContent.includes('activeDownKeys.add(eventType);'),
        'Must register active down key on action === 0 for immediate execution',
      );

      // Deduplicate action === 1
      assert.ok(
        layoutContent.includes('else if (action === 1) {') &&
          layoutContent.includes('if (activeDownKeys.has(eventType)) {') &&
          layoutContent.includes('activeDownKeys.delete(eventType);'),
        'Must deduplicate action === 1 if action === 0 was already processed',
      );
    });

    it('should enforce single remote event listener source via DeviceEventEmitter onHWKeyEvent in video player', () => {
      assert.ok(fs.existsSync(playerPath), 'player/index.tsx must exist');
      const playerContent = fs.readFileSync(playerPath, 'utf8');

      // Verify DeviceEventEmitter single registration without useTVEventHandler
      assert.ok(
        !playerContent.includes('useTVEventHandler') &&
          playerContent.includes("DeviceEventEmitter.addListener('onHWKeyEvent'") &&
          playerContent.includes('handleRemoteKeyEvent('),
        'Player must register remote key handling exclusively through DeviceEventEmitter onHWKeyEvent',
      );

      // Verify hardware back listener delegation to TVScreen root wrapper
      assert.ok(
        playerContent.includes('onBack={handleBackAction}'),
        'Player must delegate hardware and web back action handling to TVScreen root wrapper',
      );

      const tvScreenContent = fs.readFileSync(tvScreenPath, 'utf8');
      assert.ok(
        tvScreenContent.includes('subscription.remove();'),
        'TVScreen must cleanly unsubscribe hardware back listener on unmount',
      );
    });

    it('should verify Player OSD layout adheres to bottom-left icon-only back, center transport, and clean bottom-right without superfluous SALTA/SEGUENTE', () => {
      const playerContent = readPlayerContent();

      // Verify bottom controls row exists
      assert.ok(
        playerContent.includes('style={styles.bottomControlsRow}'),
        'Player OSD must render bottomControlsRow',
      );

      // Verify bottom left has back icon
      assert.ok(
        playerContent.includes('style={styles.bottomControlsLeft}') &&
          playerContent.includes('<ArrowLeft'),
        'Bottom left must render ArrowLeft back button',
      );

      // Verify bottom left has NO "Torna Indietro" text
      const osdSection = playerContent.substring(
        playerContent.indexOf("osdVisible && activeOverlay === 'none'"),
        playerContent.indexOf('{showSmartEndingBanner && nextEpisode'),
      );
      assert.ok(
        !osdSection.includes('Torna Indietro'),
        'OSD bottom left back button must be icon-only without "Torna Indietro" text',
      );

      // Verify bottom center contains play/pause, prev and next
      assert.ok(
        playerContent.includes('style={styles.bottomControlsCenter}') &&
          playerContent.includes('prevEpisode ?') &&
          playerContent.includes('<SkipBack') &&
          playerContent.includes('nextEpisode ?') &&
          playerContent.includes('<SkipForward') &&
          playerContent.includes('styles.playPauseButton'),
        'Bottom center must render Play/Pause, and SkipBack / SkipForward when available',
      );

      // Verify bottom right is clean and does not render superfluous SALTA and SEGUENTE buttons
      assert.ok(
        playerContent.includes('style={styles.bottomControlsRight}'),
        'Player OSD must render bottomControlsRight spacer for symmetrical centering',
      );
      assert.ok(
        !playerContent.includes('>SALTA<') &&
          !playerContent.includes('>SEGUENTE<'),
        'Bottom right must not render superfluous SALTA and SEGUENTE buttons',
      );
    });

    it('should verify Episodes Drawer renders horizontal SpatialNavigationView and handles UP key to close', () => {
      const playerContent = readPlayerContent();

      // Verify drawer episodes strip wraps SpatialNavigationView with direction="horizontal"
      assert.ok(
        playerContent.includes('<SpatialNavigationScrollView') &&
          playerContent.includes('horizontal') &&
          playerContent.includes('<SpatialNavigationView direction="horizontal" style={styles.drawerEpisodesRow}>'),
        'Episodes drawer must wrap episode cards in horizontal SpatialNavigationView',
      );

      // Verify UP key closes episodesDrawer
      assert.ok(
        playerContent.includes("activeOverlay === 'episodesDrawer' && (eventType === 'up' || eventType === 'dpadUp')") &&
          playerContent.includes("setActiveOverlay('none')"),
        'Pressing UP in episodesDrawer must close the drawer and return to player',
      );
    });

    it('should verify Featured Hero Play Button maintains primaryHover color when focused', () => {
      const homeContent = readHomeContent();

      assert.ok(
        homeContent.includes('focusedStyle={styles.heroPlayButtonFocused}'),
        'Hero play button must specify focusedStyle to avoid losing primary color',
      );
      assert.ok(
        homeContent.includes('heroPlayButtonFocused: {\n    backgroundColor: theme.colors.primaryHover,'),
        'heroPlayButtonFocused must define primaryHover background color',
      );
      assert.ok(
        homeContent.includes('GUARDA ORA'),
        'Hero play button label must be GUARDA ORA',
      );
      assert.ok(
        homeContent.includes('minWidth: 148'),
        'Hero play button must enforce minWidth: 148 per AGENTS.md rule 8',
      );
    });

    it('should verify AnimeCard normalizes long episode badges to prevent multi-line card text wrapping', () => {
      const cardContent = fs.readFileSync(animeCardPath, 'utf8');

      assert.ok(
        cardContent.includes('formatBadge') &&
          cardContent.includes('.replace(/episodio/gi, "Ep.")') &&
          cardContent.includes('.replace(/episodi/gi, "Ep.")'),
        'AnimeCard must define formatBadge replacing "Episodio" and "Episodi" with "Ep."',
      );
      assert.ok(
        cardContent.includes('leftBadges: {\n    flexDirection: "row",\n    alignItems: "center",\n    gap: 4,\n    flexShrink: 1,'),
        'AnimeCard must constrain leftBadges with flexShrink: 1',
      );
    });
  });

  // =========================================================================
  // R3. Anime Detail Screen Data Loading & Episode Grid
  // =========================================================================
  describe('R3: Anime Detail Screen Data Loading & Episode Grid', () => {
    it('should parse complete anime detail metadata including title, synopsis, genres, score, studio, and episodes', () => {
      const detail: AnimeDetail = parseDetailPage(
        MOCK_DETAIL_HTML,
        'https://www.animeworld.so/play/frieren.abc12',
        'https://www.animeworld.so',
      );

      assert.strictEqual(detail.title, 'Frieren: Oltre la Fine del Viaggio');
      assert.ok(detail.synopsis && detail.synopsis.includes('Frieren affronta la caducità'));
      assert.strictEqual(detail.studio, 'Madhouse');
      assert.strictEqual(detail.releaseYear, 2023);
      assert.strictEqual(detail.rating, '9.1');
      assert.strictEqual(detail.status, 'Finito');
      assert.strictEqual(detail.totalEpisodes, 28);
      assert.deepStrictEqual(detail.genres, ['Fantasy', 'Drammatico']);
      assert.strictEqual(detail.episodes.length, 2);
      assert.strictEqual(detail.episodes[0].number, 1);
      assert.strictEqual(detail.episodes[1].number, 2);
    });

    it('should preserve URL slug as primary anime identifier to prevent 404 routing', () => {
      const pageUrl = 'https://www.animeworld.so/play/frieren-oltre-la-fine.xyz99';
      const detail: AnimeDetail = parseDetailPage(MOCK_DETAIL_HTML, pageUrl, 'https://www.animeworld.so');

      // The slug from URL must be prioritized over numeric ID (12345) to avoid /play/12345 404s
      assert.strictEqual(detail.id, 'frieren-oltre-la-fine.xyz99');
    });

    it('should propagate scraper errors by throwing rather than swallowing with null for React Query retries', async () => {
      await assert.rejects(
        async () => {
          await AnimeWorldScraper.getAnimeDetail('');
        },
        {
          name: 'Error',
          message: /animeIdOrUrl is required/,
        },
      );
    });

    it('should batch episodes into manageable TV chunks using genuine chunkEpisodes helper', () => {
      const episodes: Episode[] = Array.from({ length: 75 }, (_, i) => ({
        id: `ep-${i + 1}`,
        number: i + 1,
        title: `Episodio ${i + 1}`,
        servers: [
          { id: '9', name: 'AnimeWorld Server', serverId: '9', serverName: 'AnimeWorld Server', dataId: `aw-${i + 1}` },
          { id: '8', name: 'Streamtape', serverId: '8', serverName: 'Streamtape', dataId: `st-${i + 1}` },
        ] as any,
      }));

      const batches = chunkEpisodes(episodes, 50);

      assert.strictEqual(batches.length, 2);
      assert.strictEqual(batches[0].episodes.length, 50);
      assert.strictEqual(batches[1].episodes.length, 25);
      assert.strictEqual(batches[0].label, '1 - 50');
      assert.strictEqual(batches[1].label, '51 - 75');
      assert.strictEqual((batches[0].episodes[0].servers?.[0] as any).serverId, '9');
      assert.strictEqual((batches[0].episodes[0].servers?.[1] as any).serverId, '8');
    });

    it('should resolve direct video playback sources with Server 9 priority using genuine getPreferredServerId', () => {
      const servers: VideoServer[] = [
        { id: '8', name: 'Streamtape', serverId: '8', serverName: 'Streamtape' } as any,
        { id: '9', name: 'AnimeWorld Server', serverId: '9', serverName: 'AnimeWorld Server' } as any,
      ];

      // Priority resolution: Server 9 has priority over Server 8
      const resolved = getPreferredServerId(servers, '9');
      assert.strictEqual(resolved, '9');

      // Fallback priority: Server 8 when Server 9 is absent
      const fallbackOnly: VideoServer[] = [
        { id: '8', name: 'Streamtape', serverId: '8', serverName: 'Streamtape' } as any,
        { id: '4', name: 'Server 4', serverId: '4', serverName: 'Server 4' } as any,
      ];
      assert.strictEqual(getPreferredServerId(fallbackOnly, '9'), '8');
    });
  });

  // =========================================================================
  // R4. Settings Screen UI & Functional Stability
  // =========================================================================
  describe('R4: Settings Screen UI & Functional Stability', () => {
    it('should enforce full width and stretch layout on settings rows in src/screens/settings/index.tsx', () => {
      assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
      const settingsContent = readSettingsContent();

      // Verify row layout styles specifically inside styles.row
      const rowBlockMatch = settingsContent.match(/row:\s*\{([^}]+)\}/);
      assert.ok(rowBlockMatch, 'styles.row definition must exist in settings/index.tsx');
      assert.ok(
        rowBlockMatch[1].includes("flexDirection: 'row'"),
        "styles.row must specify flexDirection: 'row'",
      );
      assert.ok(
        rowBlockMatch[1].includes("width: '100%'"),
        "styles.row must specify width: '100%'",
      );
      assert.ok(
        rowBlockMatch[1].includes("alignSelf: 'stretch'"),
        "styles.row must specify alignSelf: 'stretch'",
      );

      // Verify minimum card widths to prevent collapsing
      assert.ok(
        settingsContent.includes('minWidth: 320') || settingsContent.includes('minWidth: 200'),
        'Settings option blocks must define minimum widths to prevent 0-width collapse on TV',
      );
    });

    it('should toggle theme between "oled" and "light" with immediate persistence in AppStorage', () => {
      AppStorage.clearAll();
      assert.strictEqual(AppStorage.getSettings().themeMode, 'oled');

      AppStorage.saveSettings({ themeMode: 'light' });
      assert.strictEqual(AppStorage.getSettings().themeMode, 'light');

      AppStorage.saveSettings({ themeMode: 'oled' });
      assert.strictEqual(AppStorage.getSettings().themeMode, 'oled');
    });

    it('should maintain OLED theme purity with pure black #000000 background and pure white focus ring #FFFFFF', () => {
      assert.strictEqual(oledTheme.colors.background, '#000000');
      assert.strictEqual(oledTheme.colors.card, '#0D0D0D');
      assert.strictEqual(oledTheme.colors.surface, '#171717');
      assert.strictEqual(oledTheme.colors.focusRing, '#FFFFFF');
      assert.strictEqual(oledTheme.colors.text, '#FFFFFF');
    });

    it('should maintain Light theme purity with pure white #FFFFFF background and pure black focus ring #000000', () => {
      assert.strictEqual(lightTheme.colors.background, '#FFFFFF');
      assert.strictEqual(lightTheme.colors.card, '#F5F5F5');
      assert.strictEqual(lightTheme.colors.surface, '#EEEEEE');
      assert.strictEqual(lightTheme.colors.focusRing, '#000000');
      assert.strictEqual(lightTheme.colors.text, '#000000');
    });

    it('should manage TV settings blocks: ending threshold, preferred quality, TLD selector, and autoplay', () => {
      AppStorage.clearAll();

      const thresholds: EndingThreshold[] = [90, 60, 30, 0];
      thresholds.forEach((t) => {
        AppStorage.setEndingThreshold(t);
        assert.strictEqual(AppStorage.getEndingThreshold(), t);
      });

      const qualities: PreferredQuality[] = ['auto', '1080p', '720p', '480p'];
      qualities.forEach((q) => {
        AppStorage.setPreferredQuality(q);
        assert.strictEqual(AppStorage.getPreferredQuality(), q);
      });

      AppStorage.setTld('.ac');
      assert.strictEqual(AppStorage.getTld(), 'ac');

      AppStorage.saveSettings({ autoplayNext: false });
      assert.strictEqual(AppStorage.getSettings().autoplayNext, false);
    });

    it('should configure official AnimeWorld domains (.ac, .so, .tv) in settings options', () => {
      const settingsContent = readSettingsContent();
      assert.ok(
        settingsContent.includes("defaultTldList = ['ac', 'so', 'tv']"),
        'Settings must declare official domains ac, so, tv in defaultTldList',
      );
      assert.ok(
        settingsContent.includes('https://www.animeworld.ac/') &&
          settingsContent.includes('https://www.animeworld.so/') &&
          settingsContent.includes('https://www.animeworld.tv/'),
        'Settings must display official animeworld domain URLs (.ac, .so, .tv)',
      );
      assert.ok(
        !settingsContent.includes('Ending Anime & Prossimo Episodio'),
        'Settings must not render superfluous Ending Anime & Prossimo Episodio section',
      );
    });
  });

  // =========================================================================
  // R5. Native Branding & Visual Identity
  // =========================================================================
  describe('R5: Native Branding & Visual Identity', () => {
    const densities = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'] as const;
    const expectedDimensions: Record<string, number> = {
      mdpi: 288,
      hdpi: 432,
      xhdpi: 576,
      xxhdpi: 864,
      xxxhdpi: 1152,
    };

    it('should verify Android native splashscreen drawables exist across all 5 densities (mdpi, hdpi, xhdpi, xxhdpi, xxxhdpi)', () => {
      for (const density of densities) {
        const filePath = path.resolve(
          process.cwd(),
          `android/app/src/main/res/drawable-${density}/splashscreen_logo.png`,
        );
        assert.ok(fs.existsSync(filePath), `Missing splashscreen_logo.png for density ${density}`);
      }
    });

    it('should verify Android native splashscreen drawables match exact TV density pixel dimensions', () => {
      for (const density of densities) {
        const filePath = path.resolve(
          process.cwd(),
          `android/app/src/main/res/drawable-${density}/splashscreen_logo.png`,
        );
        const buffer = fs.readFileSync(filePath);
        // In PNG files: width is at bytes 16..20 (big endian), height is at bytes 20..24
        const width = buffer.readUInt32BE(16);
        const height = buffer.readUInt32BE(20);
        const expected = expectedDimensions[density];

        assert.strictEqual(width, expected, `Width mismatch for density ${density}`);
        assert.strictEqual(height, expected, `Height mismatch for density ${density}`);
      }
    });

    it('should verify splashscreen drawables are valid PNG files with proper header magic bytes', () => {
      const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

      for (const density of densities) {
        const filePath = path.resolve(
          process.cwd(),
          `android/app/src/main/res/drawable-${density}/splashscreen_logo.png`,
        );
        const buffer = fs.readFileSync(filePath);
        const header = buffer.subarray(0, 8);
        assert.deepStrictEqual(header, PNG_MAGIC, `Invalid PNG magic bytes in density ${density}`);
      }
    });

    it('should verify official KuroTV tv-banner.png remains valid for Android TV launcher and TVSidebar integrates the top Profile Selector', () => {
      const bannerPath = path.resolve(process.cwd(), 'assets/images/tv-banner.png');
      assert.ok(fs.existsSync(bannerPath), 'Official tv-banner.png must exist in assets/images/');

      const bannerBuffer = fs.readFileSync(bannerPath);
      const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      assert.deepStrictEqual(bannerBuffer.subarray(0, 8), PNG_MAGIC);

      const appJsonContent = fs.readFileSync(path.resolve(process.cwd(), 'app.json'), 'utf8');
      assert.ok(
        appJsonContent.includes('./assets/images/tv-banner.png'),
        'app.json must continue referencing tv-banner.png for Android TV launcher',
      );

      // Verify TVSidebar replaces the static top logo with the interactive Profile Selector
      const sidebarContent = fs.readFileSync(tvSidebarPath, 'utf8');
      assert.ok(
        sidebarContent.includes('SyncManager.addSyncListener') &&
          sidebarContent.includes('onProfilePress') &&
          sidebarContent.includes('profileSection'),
        'TVSidebar must subscribe to SyncManager and expose the interactive top Profile Selector',
      );
    });

    it('should verify TVSidebar top Profile Selector geometry and status indicator in src/components/tv-sidebar.tsx', () => {
      const sidebarContent = fs.readFileSync(tvSidebarPath, 'utf8');

      assert.ok(
        sidebarContent.includes('profileItem: {') &&
          sidebarContent.includes('height: 48,') &&
          sidebarContent.includes('paddingLeft: 9,') &&
          sidebarContent.includes('marginHorizontal: 8,'),
        'profileItem must have height 48, paddingLeft 9, and marginHorizontal 8 to center 34px avatar at 36px',
      );

      assert.ok(
        sidebarContent.includes('profileAvatar: {') &&
          sidebarContent.includes('width: 34,') &&
          sidebarContent.includes('height: 34,') &&
          sidebarContent.includes('profileStatusDot'),
        'TVSidebar must render a 34x34 circular profile avatar with status dot indicator',
      );
    });
  });
});
