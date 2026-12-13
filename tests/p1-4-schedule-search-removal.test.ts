import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  AppStorage,
  StorageKeys,
  AnimeWorldScraper,
  parseSchedulePage,
  buildFilterQuery,
  scheduleQueryOptions,
} from '../src/services';

const SAMPLE_SCHEDULE_HTML = `
<html>
  <body>
    <div class="sch-wk">Settimana 1 dic – 7 dic</div>
    <section class="sch-hero" data-at="1733072400">
      <img class="sch-hbg" src="/images/hero-dandadan.jpg" />
      <a class="sch-ht" href="/play/dandadan-sub.123" data-jtitle="Dandadan">DanDaDan</a>
      <span class="sch-ep">Ep. 10</span>
      <span class="sch-hwt">OGGI ALLE 18:30</span>
    </section>
    <section class="sch-day is-today" data-day="lun" data-name="Lunedì" data-label="01 Dic">
      <ul>
        <li class="sch-row is-done" data-at="1733040000">
          <a class="sch-item" href="/play/bleach-tybw.456">
            <div class="sch-po"><img data-src="/images/bleach.jpg" /></div>
            <div class="sch-ct" data-jtitle="Bleach Sennen">Bleach: TYBW</div>
            <div class="sch-time">15:30</div>
            <div class="sch-ep">Ep. 35</div>
            <div class="sch-st">USCITO</div>
          </a>
        </li>
        <li class="sch-row is-pause" data-paused="1">
          <a class="sch-item" href="/play/shangri-la.789">
            <div class="sch-po"><img src="/images/shangri.jpg" /></div>
            <div class="sch-ct">Shangri-La Frontier</div>
            <div class="sch-time">19:00</div>
            <div class="sch-ep">Ep. 9</div>
            <div class="sch-st">IN PAUSA</div>
          </a>
        </li>
      </ul>
    </section>
    <section class="sch-day" data-day="mar" data-name="Martedì" data-label="02 Dic">
      <ul></ul>
    </section>
    <section class="sch-unk">
      <ul class="sch-ul">
        <li>
          <a class="sch-u" href="/play/unscheduled-ova.111">
            <div class="sch-uq"><img src="/images/ova.jpg" /></div>
            <div class="sch-ut" data-jtitle="Unscheduled Special">Special OVA</div>
            <div class="sch-uep">Ep. 1</div>
            <div class="sch-tag">VARIABILE</div>
          </a>
        </li>
      </ul>
    </section>
  </body>
</html>
`;

describe('P1.4 — Palinsesto (/schedule), Advanced Search Filters/History & Selective Removal', () => {
  beforeEach(() => {
    AppStorage.clearAll();
  });

  afterEach(() => {
    AppStorage.clearAll();
  });

  describe('1. Schedule Parser, Scraper & React Query Options', () => {
    it('parses hero, days (isToday, isDone, isPause), and unscheduled items cleanly', () => {
      const parsed = parseSchedulePage(SAMPLE_SCHEDULE_HTML, 'https://www.animeworld.so');
      assert.strictEqual(parsed.weekLabel, 'Settimana 1 dic – 7 dic');
      assert.ok(parsed.hero);
      assert.strictEqual(parsed.hero?.id, 'dandadan-sub.123');
      assert.strictEqual(parsed.hero?.title, 'DanDaDan');
      assert.strictEqual(parsed.hero?.episode, 'Ep. 10');
      assert.strictEqual(parsed.hero?.poster, 'https://www.animeworld.so/images/hero-dandadan.jpg');

      assert.strictEqual(parsed.days.length, 2);
      assert.strictEqual(parsed.days[0].dayId, 'lun');
      assert.strictEqual(parsed.days[0].isToday, true);
      assert.strictEqual(parsed.days[0].count, 2);
      assert.strictEqual(parsed.days[0].items[0].isDone, true);
      assert.strictEqual(parsed.days[0].items[0].poster, 'https://www.animeworld.so/images/bleach.jpg');
      assert.strictEqual(parsed.days[0].items[1].isPause, true);
      assert.strictEqual(parsed.days[1].count, 0);

      assert.strictEqual(parsed.unscheduled.length, 1);
      assert.strictEqual(parsed.unscheduled[0].id, 'unscheduled-ova.111');
      assert.strictEqual(parsed.unscheduled[0].tag, 'VARIABILE');
    });

    it('gracefully handles empty or partial schedule HTML without throwing', () => {
      const emptyParsed = parseSchedulePage('<html><body></body></html>', 'https://www.animeworld.so');
      assert.strictEqual(emptyParsed.weekLabel, 'SETTIMANA IN CORSO');
      assert.strictEqual(emptyParsed.hero, undefined);
      assert.deepStrictEqual(emptyParsed.days, []);
      assert.deepStrictEqual(emptyParsed.unscheduled, []);
    });

    it('fetches /schedule and /upcoming in AnimeWorldScraper and caches/falls back in scheduleQueryOptions', async () => {
      const http = AnimeWorldScraper.getHttpClient();
      const origGetPage = http.getPage.bind(http);

      http.getPage = async (url: string) => {
        if (url.includes('/schedule')) return SAMPLE_SCHEDULE_HTML;
        if (url.includes('/upcoming')) {
          return '<div class="film-list"><div class="item"><a class="name" href="/play/future.321">Future Anime</a><img src="/img/f.jpg" /></div></div>';
        }
        return '';
      };

      try {
        const opts = scheduleQueryOptions();
        const data = await (opts.queryFn as () => Promise<any>)();
        assert.strictEqual(data.hero?.id, 'dandadan-sub.123');
        assert.ok(AppStorage.getScheduleData());

        const upcoming = await AnimeWorldScraper.getUpcoming(2);
        assert.strictEqual(upcoming.length, 1);
        assert.strictEqual(upcoming[0].id, 'future.321');

        // Offline fallback returns MMKV cached schedule when fetch throws
        http.getPage = async () => {
          throw new Error('Network offline');
        };
        const cachedData = await (opts.queryFn as () => Promise<any>)();
        assert.strictEqual(cachedData.hero?.id, 'dandadan-sub.123');
      } finally {
        http.getPage = origGetPage;
      }
    });

    it('verifies Palinsesto sidebar entry, route registration, and TV-First ScheduleScreen aligned to Mobile', () => {
      const root = process.cwd();
      const sidebar = fs.readFileSync(path.join(root, 'src/components/tv-sidebar.tsx'), 'utf8');
      const layout = fs.readFileSync(path.join(root, 'src/app/_layout.tsx'), 'utf8');
      const route = fs.readFileSync(path.join(root, 'src/app/schedule.tsx'), 'utf8');
      const screenIndex = fs.readFileSync(path.join(root, 'src/screens/schedule/index.tsx'), 'utf8');
      const appBar = fs.readFileSync(
        path.join(root, 'src/screens/schedule/components/ScheduleAppBar.tsx'),
        'utf8',
      );
      const daysStrip = fs.readFileSync(
        path.join(root, 'src/screens/schedule/components/ScheduleDaysStrip.tsx'),
        'utf8',
      );
      const heroBanner = fs.readFileSync(
        path.join(root, 'src/screens/schedule/components/ScheduleHeroBanner.tsx'),
        'utf8',
      );
      const timelineList = fs.readFileSync(
        path.join(root, 'src/screens/schedule/components/ScheduleTimelineList.tsx'),
        'utf8',
      );
      const skeleton = fs.readFileSync(
        path.join(root, 'src/screens/schedule/components/ScheduleScreenSkeleton.tsx'),
        'utf8',
      );

      assert.ok(sidebar.includes("{ key: 'schedule', label: 'Palinsesto', route: '/schedule'"));
      assert.ok(layout.includes('<Stack.Screen name="schedule" />'));
      assert.ok(route.includes('<ScheduleScreen />'));
      assert.ok(screenIndex.includes('<TVScreen withSidebar'));
      assert.ok(screenIndex.includes('scheduleQueryOptions()'));
      assert.ok(screenIndex.includes('Image.prefetch'));
      assert.ok(screenIndex.includes('IMPOSSIBILE CARICARE IL PALINSESTO'));
      assert.ok(appBar.includes('PALINSESTO') && appBar.includes('weekLabel'));
      assert.ok(daysStrip.includes('autoFocus={idx === autoFocusTargetIndex}'));
      assert.ok(daysStrip.includes('SpatialNavigationScrollView'));
      assert.ok(daysStrip.includes('getContrastTextColor'));
      assert.ok(heroBanner.includes('PROSSIMA USCITA'));
      assert.ok(heroBanner.includes('additionalOffset={1000}'));
      assert.ok(timelineList.includes('NESSUNA USCITA IN PROGRAMMA PER QUESTO GIORNO'));
      assert.ok(skeleton.includes('SkeletonProvider') && skeleton.includes('pointerEvents="none"'));

      for (const comp of [appBar, daysStrip, heroBanner, timelineList, skeleton]) {
        assert.ok(!comp.includes('StyleSheet.create'));
        assert.ok(!/['"]#[0-9a-fA-F]{3,8}['"]|rgba?\(/.test(comp));
      }
    });
  });

  describe('2. Advanced Search Filters, useAnimeSearch Fix & SEARCH_HISTORY Tombstones', () => {
    it('supports multi-genres, genre_mode=and, sort/type/dub/status aliases while preserving legacy behavior', () => {
      const multi = buildFilterQuery({
        genres: ['1', '9'],
        sort: 'popular',
        type: 'tv',
        status: 'ongoing',
        dub: '1',
      });
      assert.ok(multi.includes('genre=1') && multi.includes('genre=9'));
      assert.ok(multi.includes('genre_mode=and'));
      assert.ok(multi.includes('sort=6'));
      assert.ok(multi.includes('type=0'));
      assert.ok(multi.includes('status=0'));
      assert.ok(multi.includes('dub=1'));

      const movieSub = buildFilterQuery({
        type: 'movie',
        status: 'completed',
        sort: 'rating',
        audio: 'sub',
      });
      assert.ok(movieSub.includes('type=4'));
      assert.ok(movieSub.includes('status=1'));
      assert.ok(movieSub.includes('sort=7'));
      assert.ok(movieSub.includes('dub=0'));
    });

    it('fixes useAnimeSearch hasFilter to recognize genres, sort, status, dub, audio, and season', () => {
      const queriesSrc = fs.readFileSync(
        path.join(process.cwd(), 'src/services/queries/anime-queries.ts'),
        'utf8',
      );
      assert.ok(queriesSrc.includes('Array.isArray(filter.genres)'));
      assert.ok(queriesSrc.includes('filter.status !== undefined'));
      assert.ok(queriesSrc.includes('filter.sort !== undefined'));
      assert.ok(queriesSrc.includes('filter.dub !== undefined'));
      assert.ok(queriesSrc.includes('filter.audio !== undefined'));
      assert.ok(queriesSrc.includes('filter.season !== undefined'));
    });

    it('records and deletes SEARCH_HISTORY items with KuroSync tombstones', () => {
      AppStorage.addSearchHistory('Frieren');
      AppStorage.addSearchHistory('Solo Leveling');
      assert.strictEqual(AppStorage.getSearchHistory().length, 2);

      AppStorage.removeSearchHistoryItem('Frieren');
      const remaining = AppStorage.getSearchHistory();
      assert.strictEqual(remaining.length, 1);
      assert.strictEqual(remaining[0].query, 'Solo Leveling');

      const deletions = AppStorage.getObject<Array<{ type: string; key: string }>>(
        StorageKeys.SYNC_PENDING_DELETIONS,
      );
      assert.ok(
        Array.isArray(deletions) &&
          deletions.some((d) => d.type === 'search_history' && d.key === 'Frieren'),
        'removeSearchHistoryItem must record search_history tombstone for KuroSync',
      );
    });

    it('omits FILTRI / SearchFiltersModal on TV while wiring SearchHistoryChips cleanly', () => {
      const root = process.cwd();
      const searchIndex = fs.readFileSync(path.join(root, 'src/screens/search/index.tsx'), 'utf8');
      const keyboard = fs.readFileSync(
        path.join(root, 'src/screens/search/components/SearchVirtualKeyboard.tsx'),
        'utf8',
      );
      const historyChips = fs.readFileSync(
        path.join(root, 'src/screens/search/components/SearchHistoryChips.tsx'),
        'utf8',
      );

      assert.ok(!keyboard.includes('FILTRI'));
      assert.ok(!keyboard.includes('onOpenFilters'));
      assert.ok(!searchIndex.includes('SearchFiltersModal'));
      assert.ok(
        !fs.existsSync(path.join(root, 'src/screens/search/components/SearchFiltersModal.tsx')),
        'SearchFiltersModal.tsx must be removed on TV',
      );
      assert.ok(
        !fs.existsSync(path.join(root, 'src/screens/search/components/search-filter-options.ts')),
        'search-filter-options.ts must be removed on TV',
      );
      assert.ok(searchIndex.includes('<SearchHistoryChips'));
      assert.ok(searchIndex.includes('AppStorage.addSearchHistory'));

      assert.ok(historyChips.includes('onLongSelect'));
      assert.ok(historyChips.includes('TVConfirmModal'));
      assert.ok(historyChips.includes('AppStorage.removeSearchHistoryItem'));
      assert.ok(!historyChips.includes('StyleSheet.create'));
      assert.ok(!/['"]#[0-9a-fA-F]{3,8}['"]|rgba?\(/.test(historyChips));
    });
  });

  describe('3. Selective Removal Tombstone-Safe & AGENTS Static Audit', () => {
    it('wires onLongSelect + TVConfirmModal on Home, Favorites, History, and Detail cleanly', () => {
      const root = process.cwd();
      const animeCard = fs.readFileSync(path.join(root, 'src/components/anime-card.tsx'), 'utf8');
      const cwRow = fs.readFileSync(
        path.join(root, 'src/screens/home/components/HomeContinueWatchingRow.tsx'),
        'utf8',
      );
      const home = fs.readFileSync(path.join(root, 'src/screens/home/index.tsx'), 'utf8');
      const favorites = fs.readFileSync(path.join(root, 'src/screens/favorites/index.tsx'), 'utf8');
      const history = fs.readFileSync(path.join(root, 'src/screens/history/index.tsx'), 'utf8');
      const detail = fs.readFileSync(path.join(root, 'src/screens/detail/index.tsx'), 'utf8');
      const heroPanel = fs.readFileSync(
        path.join(root, 'src/screens/detail/components/DetailHeroPanel.tsx'),
        'utf8',
      );

      assert.ok(animeCard.includes('onLongSelect?:'));
      assert.ok(cwRow.includes('onLongSelect={onRemove'));
      assert.ok(home.includes('<TVConfirmModal') && home.includes('AppStorage.removeContinueWatching'));
      assert.ok(
        favorites.includes('onLongSelect={setFavoriteToRemove}') &&
          favorites.includes('<TVConfirmModal') &&
          favorites.includes('AppStorage.removeFavorite'),
      );
      assert.ok(
        history.includes('onLongSelect={() => setHistoryToRemove(item)}') &&
          history.includes('<TVConfirmModal') &&
          history.includes('AppStorage.removeWatchHistoryItem'),
      );
      assert.ok(
        heroPanel.includes('<Trash') &&
          detail.includes('<TVConfirmModal') &&
          detail.includes('AppStorage.removeWatchHistoryItem(animeId)') &&
          detail.includes('AppStorage.removeContinueWatching(animeId)'),
      );
    });

    it('records tombstones on selective removal runtime paths', () => {
      AppStorage.toggleFavorite({
        id: 'rem-fav.1',
        title: 'Removable Favorite',
        thumbnail: '',
        link: '/play/rem-fav.1',
        genres: [],
      });
      AppStorage.removeFavorite('rem-fav.1');

      AppStorage.saveWatchProgress({
        animeId: 'rem-hist.2',
        animeTitle: 'Removable History',
        thumbnail: '',
        episodeId: 'ep-1',
        episodeNumber: 1,
        currentTime: 100,
        duration: 1400,
      });
      AppStorage.removeWatchHistoryItem('rem-hist.2', 'ep-1', 1);
      AppStorage.removeContinueWatching('rem-hist.2');

      const deletions =
        AppStorage.getObject<Array<{ type: string; key: string }>>(
          StorageKeys.SYNC_PENDING_DELETIONS,
        ) || [];

      assert.ok(deletions.some((d) => d.type === 'favorite' && d.key === 'rem-fav.1'));
      assert.ok(deletions.some((d) => d.type === 'watch_history' && d.key.startsWith('rem-hist.2')));
      assert.ok(deletions.some((d) => d.type === 'continue_watching' && d.key === 'rem-hist.2'));
    });

    it('passes AGENTS static audit: zero Alert.alert, zero node:* in src/, single BackHandler in tv-screen.tsx, no theme keys', () => {
      const srcRoot = path.resolve(process.cwd(), 'src');
      const allFiles: string[] = [];
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) allFiles.push(full);
        }
      };
      walk(srcRoot);

      for (const file of allFiles) {
        const rel = path.relative(srcRoot, file);
        const content = fs.readFileSync(file, 'utf8');
        assert.ok(!content.includes('Alert.alert('), `Alert.alert forbidden in ${rel}`);
        assert.ok(!/from\s+['"]node:/.test(content), `node:* import forbidden in ${rel}`);
        if (rel !== path.join('components', 'tv-screen.tsx')) {
          assert.ok(
            !content.includes('BackHandler.addEventListener'),
            `Autonomous BackHandler forbidden outside tv-screen.tsx (found in ${rel})`,
          );
        }
      }

      const scheduleFiles = [
        'src/screens/schedule/index.tsx',
        'src/screens/schedule/components/ScheduleAppBar.tsx',
        'src/screens/schedule/components/ScheduleDaysStrip.tsx',
        'src/screens/schedule/components/ScheduleHeroBanner.tsx',
        'src/screens/schedule/components/ScheduleTimelineList.tsx',
        'src/screens/schedule/components/ScheduleScreenSkeleton.tsx',
        'src/screens/settings/components/MalSection.tsx',
        'src/screens/search/components/SearchHistoryChips.tsx',
      ];
      for (const f of scheduleFiles) {
        const content = fs.readFileSync(path.resolve(process.cwd(), f), 'utf8');
        assert.ok(!content.includes('themeRevision') && !content.includes('${rt.themeName}'), `${f} must not use theme keys`);
      }
    });
  });
});
