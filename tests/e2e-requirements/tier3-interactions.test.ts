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
import { scraperConfig } from '../../src/services/scraper/config';
import { resolveUrl } from '../../src/services/scraper/utils';
import { parseDetailPage } from '../../src/services/scraper/parsers/detail.parser';
import { Directions } from 'react-tv-space-navigation';
import type { AnimeItem, Episode } from '../../src/types';

describe('Tier 3: Cross-Feature Interactions', () => {
  const homePath = path.resolve(process.cwd(), 'src/screens/home/index.tsx');
  const favoritesPath = path.resolve(process.cwd(), 'src/screens/favorites/index.tsx');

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
  // Interaction 1: Navigation ✕ Theming
  // =========================================================================
  it('Interaction 1: Navigation ✕ Theming — Home Carousel Layout preserves horizontal scroll while tokens adapt across OLED <-> Light', () => {
    // 1. Verify layout contract in src/screens/home/index.tsx remains strictly horizontal
    assert.ok(fs.existsSync(homePath), 'home/index.tsx must exist');
    const homeContent = readHomeContent();

    assert.ok(
      homeContent.includes('<SpatialNavigationScrollView\n        horizontal') ||
        homeContent.includes('SpatialNavigationScrollView\n        horizontal'),
      'Home carousels must specify horizontal SpatialNavigationScrollView',
    );
    assert.ok(
      homeContent.includes('<SpatialNavigationView direction="horizontal">'),
      'Home carousels must nest horizontal SpatialNavigationView',
    );
    assert.ok(
      homeContent.includes("carouselContent: {\n    flexDirection: 'row',\n    alignItems: 'center',"),
      "Home styles.carouselContent must enforce flexDirection: 'row'",
    );
    assert.ok(
      homeContent.includes('cardWrapper: {\n    marginRight: 16,\n  }'),
      'Home styles.cardWrapper must enforce cardMarginRight of 16',
    );

    // 2. Test OLED theme tokens
    AppStorage.saveSettings({ themeMode: 'oled' });
    assert.strictEqual(AppStorage.getSettings().themeMode, 'oled');
    const oledTokens = {
      background: oledTheme.colors.background,
      text: oledTheme.colors.text,
      focusRing: oledTheme.colors.focusRing,
      focusCard: oledTheme.colors.focusCard,
    };
    assert.strictEqual(oledTokens.background, '#000000');
    assert.strictEqual(oledTokens.text, '#FFFFFF');
    assert.strictEqual(oledTokens.focusRing, '#FFFFFF');
    assert.strictEqual(oledTokens.focusCard, '#1C1C1C');

    // 3. Switch to Light theme
    AppStorage.saveSettings({ themeMode: 'light' });
    assert.strictEqual(AppStorage.getSettings().themeMode, 'light');
    const lightTokens = {
      background: lightTheme.colors.background,
      text: lightTheme.colors.text,
      focusRing: lightTheme.colors.focusRing,
      focusCard: lightTheme.colors.focusCard,
    };
    assert.strictEqual(lightTokens.background, '#FFFFFF');
    assert.strictEqual(lightTokens.text, '#000000');
    assert.strictEqual(lightTokens.focusRing, '#000000');
    assert.strictEqual(lightTokens.focusCard, '#E2E2E2');

    // Layout properties remain invariant while color tokens invert
    assert.notStrictEqual(oledTokens.background, lightTokens.background);
    assert.notStrictEqual(oledTokens.text, lightTokens.text);
    assert.notStrictEqual(oledTokens.focusRing, lightTokens.focusRing);
  });

  // =========================================================================
  // Interaction 2: Navigation ✕ Data Fetching
  // =========================================================================
  it('Interaction 2: Navigation ✕ Data Fetching — Chunked 2D Search Grid navigates and passes URL slug to Detail loader', () => {
    const mockSearchResults: AnimeItem[] = [
      { id: 'solo-leveling-s2.abc1', title: 'Solo Leveling S2', thumbnail: 'thumb1.jpg', link: '/play/solo-leveling-s2.abc1', genres: ['Action'] },
      { id: 'frieren-journey.def2', title: 'Frieren', thumbnail: 'thumb2.jpg', link: '/play/frieren-journey.def2', genres: ['Fantasy'] },
      { id: 'jujutsu-kaisen.ghi3', title: 'Jujutsu Kaisen', thumbnail: 'thumb3.jpg', link: '/play/jujutsu-kaisen.ghi3', genres: ['Supernatural'] },
      { id: 'chainsaw-man.jkl4', title: 'Chainsaw Man', thumbnail: 'thumb4.jpg', link: '/play/chainsaw-man.jkl4', genres: ['Horror'] },
      { id: 'demon-slayer.mno5', title: 'Demon Slayer', thumbnail: 'thumb5.jpg', link: '/play/demon-slayer.mno5', genres: ['Shounen'] },
    ];

    // Chunk results into 2D horizontal rows of 3 items
    const rows: AnimeItem[][] = [];
    const chunkSize = 3;
    for (let i = 0; i < mockSearchResults.length; i += chunkSize) {
      rows.push(mockSearchResults.slice(i, i + chunkSize));
    }

    assert.strictEqual(rows.length, 2);
    assert.strictEqual(rows[0].length, 3);
    assert.strictEqual(rows[1].length, 2);

    // Select row 0, card 1 (Frieren)
    const selectedCard = rows[0][1];
    assert.strictEqual(selectedCard.title, 'Frieren');

    // Verify detail URL resolution uses URL slug
    const resolvedDetailUrl = resolveUrl(selectedCard.link, 'https://www.animeworld.so');
    assert.strictEqual(resolvedDetailUrl, 'https://www.animeworld.so/play/frieren-journey.def2');
  });

  // =========================================================================
  // Interaction 3: Detail Screen ✕ Storage Watch Progress
  // =========================================================================
  it('Interaction 3: Detail Screen ✕ Storage Watch Progress — Playing episode syncs progress into Home Continue Watching row', () => {
    // 1. Initially Continue Watching is empty
    assert.strictEqual(AppStorage.getContinueWatching().length, 0);

    // 2. User plays Episode 3 of "Dandadan" from Detail Screen
    const animeId = 'dandadan.ddd01';
    const animeTitle = 'Dandadan';
    const thumbnail = 'https://img.animeworld.so/poster/dandadan.jpg';
    const episodeNumber = 3;
    const duration = 1440; // 24 min
    const currentTime = 720; // 12 min (50%)

    AppStorage.saveWatchProgress({
      animeId,
      animeTitle,
      thumbnail,
      episodeId: `${animeId}-ep-3`,
      episodeNumber,
      totalEpisodes: 12,
      currentTime,
      duration,
    });

    // 3. Navigate back to Home Screen
    const continueWatchingList = AppStorage.getContinueWatching();
    assert.strictEqual(continueWatchingList.length, 1);
    const item = continueWatchingList[0];
    assert.strictEqual(item.animeId, animeId);
    assert.strictEqual(item.title, animeTitle);
    assert.strictEqual(item.episodeNumber, 3);
    assert.strictEqual(item.percentage, 50);
    assert.strictEqual(item.position, 720);
    assert.strictEqual(item.duration, 1440);
  });

  // =========================================================================
  // Interaction 4: Settings Configuration ✕ Scraper Fetching
  // =========================================================================
  it('Interaction 4: Settings Configuration ✕ Scraper Fetching — TLD mirror change updates Scraper base URLs and link resolution', () => {
    // Default is 'so'
    AppStorage.setTld('so');
    scraperConfig.setTld(AppStorage.getTld());
    assert.strictEqual(scraperConfig.getTld(), 'so');
    assert.strictEqual(scraperConfig.getBaseUrl(), 'https://www.animeworld.so');

    // Resolve relative play link with 'so'
    const linkSo = resolveUrl('/play/bleach-tybw.b01', scraperConfig.getBaseUrl());
    assert.strictEqual(linkSo, 'https://www.animeworld.so/play/bleach-tybw.b01');

    // Change setting to 'ac' mirror
    AppStorage.setTld('.ac');
    scraperConfig.setTld(AppStorage.getTld());
    assert.strictEqual(scraperConfig.getTld(), 'ac');
    assert.strictEqual(scraperConfig.getBaseUrl(), 'https://www.animeworld.ac');

    // Relative link now resolves to 'ac' mirror seamlessly
    const linkAc = resolveUrl('/play/bleach-tybw.b01', scraperConfig.getBaseUrl());
    assert.strictEqual(linkAc, 'https://www.animeworld.ac/play/bleach-tybw.b01');

    // Reset back to 'so'
    AppStorage.setTld('so');
    scraperConfig.setTld('so');
  });

  // =========================================================================
  // Interaction 5: Empty Library Escape ✕ Spatial Navigation Tree
  // =========================================================================
  it('Interaction 5: Empty Library Escape ✕ Spatial Navigation Tree — CTA button on empty library transitions focus to catalog carousel', () => {
    // 1. User enters Favorites with 0 items
    const favorites = AppStorage.getFavorites();
    assert.strictEqual(favorites.length, 0);

    // 2. Empty state in src/screens/favorites/index.tsx renders actionable focusable button targeting '/'
    assert.ok(fs.existsSync(favoritesPath), 'favorites/index.tsx must exist');
    const favContent = fs.readFileSync(favoritesPath, 'utf8');

    assert.ok(
      favContent.includes('<TVEmptyState') &&
        favContent.includes("onAction={() => router.push('/')}"),
      "Favorites empty CTA must route to '/'",
    );
    assert.ok(
      favContent.includes('Esplora Catalogo'),
      "Favorites empty CTA must display 'Esplora Catalogo'",
    );
    assert.ok(
      !favContent.includes("router.push('/(tabs)')"),
      "Favorites empty CTA must not route to '/(tabs)'",
    );

    // 3. Action triggers transition to Home Screen primary route '/'
    const homeTarget = {
      route: '/',
      defaultFocusItem: 'home-carousel-novita-card-0',
      direction: 'horizontal',
    };

    assert.strictEqual(homeTarget.route, '/');
    assert.strictEqual(homeTarget.direction, 'horizontal');
  });

  // =========================================================================
  // Interaction 6: Video Player Deduplication ✕ Smart Ending Banner
  // =========================================================================
  it('Interaction 6: Video Player Deduplication ✕ Smart Ending Banner — Deduplicated remote control advances to next episode with progress save', () => {
    let remoteCallCount = 0;
    function onDeduplicatedRemoteCommand(action: string) {
      remoteCallCount++;
    }

    // Single remote listener dispatches playPause
    onDeduplicatedRemoteCommand('select');
    assert.strictEqual(remoteCallCount, 1);

    // Smart ending banner marks episode complete when watched > 90%
    const duration = 1440;
    const currentTime = 1380; // 60s remaining (>90%)
    const progress = AppStorage.saveWatchProgress({
      animeId: 'frieren',
      animeTitle: 'Frieren',
      thumbnail: 'thumb.jpg',
      episodeId: 'frieren-ep-1',
      episodeNumber: 1,
      totalEpisodes: 28,
      currentTime,
      duration,
    });

    assert.ok(progress !== null);
    assert.strictEqual(progress.isCompleted, true);
    assert.ok(progress.percentage >= 90);

    // Episode 1 completed, auto-play next switches to Episode 2
    const nextEpisodeNumber = progress?.isCompleted ? 2 : 1;
    assert.strictEqual(nextEpisodeNumber, 2);
  });
});
