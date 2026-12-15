import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import type { AxiosRequestConfig, AxiosResponse } from 'axios';
import { AppStorage, StorageKeys } from '../src/services/storage';
import { scraperConfig, CANDIDATE_TLDS } from '../src/services/scraper/config';
import { HttpClient } from '../src/services/scraper/http-client';
import { parseSearchPage } from '../src/services/scraper/parsers/search.parser';
import { parseDetailPage } from '../src/services/scraper/parsers/detail.parser';
import {
  evaluatePlaybackStall,
  resolvePauseTransitionState,
  shouldSwallowSelectForManualReload,
} from '../src/screens/player/playback-state';

const readSrc = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');

describe('Sub-phase P0.1: Alignment, Security, Storage, Scraper & Player Watchdog', () => {
  beforeEach(() => {
    AppStorage.clearAll();
    scraperConfig.setTld('so');
  });

  afterEach(() => {
    AppStorage.clearAll();
    scraperConfig.setTld('so');
  });

  describe('1. Android Security, Manifest, Config Plugin & Key Pipeline', () => {
    it('should harden allowBackup=false and configure network_security_config cleanly', () => {
      const appJson = JSON.parse(readSrc('app.json'));
      assert.strictEqual(appJson.expo.android.allowBackup, false);

      const manifestXml = readSrc('android/app/src/main/AndroidManifest.xml');
      assert.ok(manifestXml.includes('android:allowBackup="false"'));
      assert.ok(manifestXml.includes('android:networkSecurityConfig="@xml/network_security_config"'));

      const nscXml = readSrc('android/app/src/main/res/xml/network_security_config.xml');
      assert.ok(nscXml.includes('cleartextTrafficPermitted="true"'));
      assert.ok(nscXml.includes('<certificates src="system"'));

      const pluginSrc = readSrc('plugins/withTVOrientation.js');
      assert.ok(pluginSrc.includes("mainApplication.$['android:allowBackup'] = 'false'"));
      assert.ok(
        pluginSrc.includes("mainApplication.$['android:networkSecurityConfig'] = '@xml/network_security_config'"),
      );
      assert.ok(pluginSrc.includes('withDangerousMod'));
      assert.ok(pluginSrc.includes("'network_security_config.xml'"));
    });

    it('should support onLongSelect on TVFocusable and cleanup OTA update check in _layout.tsx', () => {
      const focusableSrc = readSrc('src/components/tv-focusable.tsx');
      assert.ok(focusableSrc.includes('onLongSelect?: () => void'));
      assert.ok(focusableSrc.includes('onLongSelect={onLongSelect}'));

      const layoutSrc = readSrc('src/app/_layout.tsx');
      assert.ok(layoutSrc.includes('longSelect: Directions.LONG_ENTER'));
      assert.ok(layoutSrc.includes('__kurotvHwKeySubscription?.remove?.()'));
      assert.ok(layoutSrc.includes('let isMounted = true;') && layoutSrc.includes('if (!isMounted) return;'));
    });

    it('should export displayNames cleanly on HomeSkeleton and SearchResultsSkeleton', () => {
      assert.ok(readSrc('src/screens/home/components/HomeSkeleton.tsx').includes("HomeSkeleton.displayName = 'HomeSkeleton'"));
      assert.ok(
        readSrc('src/screens/search/components/SearchResultsSkeleton.tsx').includes(
          "SearchResultsSkeleton.displayName = 'SearchResultsSkeleton'",
        ),
      );
    });
  });

  describe('2. MMKV v4 Storage Extensions, Anti-Resurrection & Listeners', () => {
    it('should preserve MMKV v4 API (createMMKV and storage.remove) and define sync/MAL StorageKeys', () => {
      const storageSrc = readSrc('src/services/storage/index.ts');
      assert.ok(storageSrc.includes('createMMKV'));
      assert.ok(storageSrc.includes('storage.remove('));

      for (const keyName of [
        'SEARCH_HISTORY',
        'SCHEDULE_DATA',
        'SYNC_SERVER_URL',
        'SYNC_DEVICE_TOKEN',
        'SYNC_KNOWN_TOMBSTONES',
        'SYNC_PENDING_MUTATIONS',
        'SYNC_PENDING_DELETIONS',
        'MAL_CLIENT_ID',
        'MAL_WATCHED_HIGHWATER',
      ] as const) {
        assert.ok(keyName in StorageKeys, `StorageKeys must define ${keyName}`);
      }
    });

    it('should support HistoryRetentionDays = -1 disabling reads and writes without wiping', () => {
      AppStorage.saveWatchProgress({
        animeId: 'one-piece',
        animeTitle: 'One Piece',
        episodeId: 'ep1',
        episodeNumber: 1,
        currentTime: 300,
        duration: 1400,
      });
      assert.strictEqual(AppStorage.getWatchHistory().length, 1);
      assert.strictEqual(AppStorage.getContinueWatching().length, 1);

      AppStorage.setHistoryRetentionDays(-1);
      assert.strictEqual(AppStorage.isHistoryEnabled(), false);
      assert.deepStrictEqual(AppStorage.getWatchHistory(), []);
      assert.deepStrictEqual(AppStorage.getContinueWatching(), []);
      assert.strictEqual(AppStorage.getWatchProgress('one-piece', 1), undefined);
      assert.strictEqual(AppStorage.getLatestAnimeProgress('one-piece'), undefined);

      // Writes are skipped when retentionDays === -1
      const skipped = AppStorage.saveWatchProgress({
        animeId: 'bleach',
        animeTitle: 'Bleach',
        episodeId: 'ep2',
        episodeNumber: 2,
        currentTime: 200,
        duration: 1400,
      });
      assert.strictEqual(skipped, null);

      // Re-enabling history shows previously preserved items (bleach was not saved)
      AppStorage.setHistoryRetentionDays(90);
      assert.strictEqual(AppStorage.isHistoryEnabled(), true);
      assert.strictEqual(AppStorage.getWatchHistory().length, 1);
      assert.strictEqual(AppStorage.getWatchHistory()[0].animeId, 'one-piece');
    });

    it('should NOT resurrect Continue Watching entries from Watch History after removal', () => {
      AppStorage.saveWatchProgress({
        animeId: 'jujutsu-kaisen',
        animeTitle: 'Jujutsu Kaisen',
        episodeId: 'ep3',
        episodeNumber: 3,
        currentTime: 400,
        duration: 1400,
      });
      assert.strictEqual(AppStorage.getContinueWatching().length, 1);

      // Remove from Continue Watching while Watch History still retains the entry
      AppStorage.removeContinueWatching('jujutsu-kaisen');
      assert.strictEqual(AppStorage.getWatchHistory().length, 1);
      assert.deepStrictEqual(AppStorage.getContinueWatching(), []);
    });

    it('should clear stale customDomain when setTld is invoked and normalize bare hostname on setCustomDomain', () => {
      AppStorage.setCustomDomain('https://animeworld.it/');
      assert.strictEqual(AppStorage.getCustomDomain(), 'animeworld.it');
      assert.strictEqual(AppStorage.getTld(), 'animeworld.it');

      AppStorage.setTld('ac');
      assert.strictEqual(AppStorage.getTld(), 'ac');
      assert.strictEqual(AppStorage.getCustomDomain(), undefined);
      assert.strictEqual(scraperConfig.getTld(), 'ac');

      // Remote sync clearing customDomain alongside new tld must update both tld and scraperConfig
      AppStorage.setCustomDomain('animeworld.it');
      const synced = AppStorage.saveSettings({ customDomain: '', tld: 'tv' }, true);
      assert.strictEqual(synced.customDomain, undefined);
      assert.strictEqual(synced.tld, 'tv');
      assert.strictEqual(scraperConfig.getTld(), 'tv');

      // Clearing customDomain alone must revert to default TLD instead of leaving custom hostname in tld
      AppStorage.setCustomDomain('animeworld.it');
      const cleared = AppStorage.saveSettings({ customDomain: '' }, true);
      assert.strictEqual(cleared.customDomain, undefined);
      assert.strictEqual(cleared.tld, 'so');
      assert.strictEqual(scraperConfig.getTld(), 'so');
    });

    it('should honor endingThresholdSeconds in saveWatchProgress (including 0 without || 90 bug) and handle ongoing/concluded', () => {
      // With endingThreshold = 0 ("Solo a fine video"), 85s remaining (< 90% percentage) must NOT complete early
      AppStorage.setEndingThreshold(0);
      const resAtZero = AppStorage.saveWatchProgress({
        animeId: 'dandadan',
        animeTitle: 'Dandadan',
        episodeId: 'ep1',
        episodeNumber: 1,
        totalEpisodes: 12,
        currentTime: 515,
        duration: 600, // 86% < 90%, 85s remaining
      });
      assert.ok(resAtZero);
      assert.strictEqual(resAtZero.isCompleted, false);

      // With endingThreshold = 90, 85s remaining completes even at 86% and removes concluded series from Continue Watching
      AppStorage.setEndingThreshold(90);
      const resAt90 = AppStorage.saveWatchProgress({
        animeId: 'dandadan',
        animeTitle: 'Dandadan',
        episodeId: 'ep12',
        episodeNumber: 12,
        totalEpisodes: 12,
        currentTime: 515,
        duration: 600,
      });
      assert.ok(resAt90);
      assert.strictEqual(resAt90.isCompleted, true);
      assert.strictEqual(AppStorage.getContinueWatching().some((c) => c.animeId === 'dandadan'), false);
      assert.ok(AppStorage.getPendingSyncDeletions().some((d) => d.type === 'continue_watching' && d.key === 'dandadan'));

      // Ongoing series with totalEpisodes='?' keeps Continue Watching with isCaughtUp=true on final available ep
      AppStorage.saveWatchProgress({
        animeId: 'sakamoto-days',
        animeTitle: 'Sakamoto Days',
        episodeId: 'ep10',
        episodeNumber: 10,
        totalEpisodes: '?',
        isOngoing: true,
        currentTime: 1380,
        duration: 1400,
      });
      const cw = AppStorage.getContinueWatching().find((c) => c.animeId === 'sakamoto-days');
      assert.ok(cw);
      assert.strictEqual(cw.isCaughtUp, true);
      assert.strictEqual(AppStorage.getMalWatchedHighwaterForAnime('sakamoto-days'), 10);

      const latestCaughtUp = AppStorage.getLatestAnimeProgress('sakamoto-days');
      assert.ok(latestCaughtUp);
      assert.strictEqual(latestCaughtUp.isCompleted, true);

      // Episode 0 support in nextEpisode / updateContinueWatchingEpisode
      AppStorage.saveWatchProgress({
        animeId: 'zero-test',
        animeTitle: 'Zero Test',
        episodeId: 'ep-pre',
        episodeNumber: -1,
        currentTime: 500,
        duration: 520,
        nextEpisode: { id: 'ep0', number: 0 },
      });
      const zeroCw = AppStorage.getContinueWatching().find((c) => c.animeId === 'zero-test');
      assert.ok(zeroCw);
      assert.strictEqual(zeroCw.episodeNumber, 0);
    });

    it('should pruneOldProgress safely while keeping active Continue Watching progress intact', () => {
      AppStorage.saveWatchProgress({
        animeId: 'active-show',
        animeTitle: 'Active Show',
        episodeId: 'ep1',
        episodeNumber: 1,
        currentTime: 500,
        duration: 1400,
      });

      const oldTime = Date.now() - 90 * 24 * 60 * 60 * 1000;
      AppStorage.setObject(`${StorageKeys.WATCH_PROGRESS_PREFIX}old-show.1`, {
        animeId: 'old-show',
        animeTitle: 'Old Show',
        thumbnail: '',
        episodeId: 'ep1',
        episodeNumber: 1,
        currentTime: 1400,
        duration: 1400,
        percentage: 100,
        isCompleted: true,
        updatedAt: oldTime,
      });

      const removed = AppStorage.pruneOldProgress(200, 60);
      assert.strictEqual(removed, 1);
      assert.ok(AppStorage.getWatchProgress('active-show', 1));
      assert.strictEqual(AppStorage.getObject(`${StorageKeys.WATCH_PROGRESS_PREFIX}old-show.1`), null);
    });

    it('should enforce tombstone anti-resurrection, profile-scoped timestamps, search history & reactive listeners', () => {
      let storageCount = 0;
      let lastMutation: { type: string; key?: string } | null = null;
      const unsubStorage = AppStorage.addStorageListener(() => {
        storageCount++;
      });
      const unsubMutation = AppStorage.addMutationListener((type, key) => {
        lastMutation = { type, key };
      });

      const deletedAt = 2000;
      AppStorage.recordSyncDeletion('favorite', 'chainsaw-man', deletedAt);
      // Older or equal mutation must NOT override tombstone
      AppStorage.recordSyncMutation('favorites', {
        id: 'chainsaw-man',
        title: 'Chainsaw Man',
        updatedAt: 1500,
      });
      assert.strictEqual(AppStorage.getPendingSyncMutations().favorites, undefined);
      assert.deepStrictEqual(lastMutation, { type: 'favorite', key: 'chainsaw-man' });

      // Newer legitimate re-addition clears tombstone and queues mutation
      AppStorage.recordSyncMutation('favorites', {
        id: 'chainsaw-man',
        title: 'Chainsaw Man',
        updatedAt: 3000,
      });
      assert.strictEqual(AppStorage.getPendingSyncMutations().favorites?.length, 1);
      assert.strictEqual(AppStorage.getKnownTombstones().length, 0);

      // Profile-scoped sync timestamp & MAL scoping
      AppStorage.setProfileLastSyncTimestamp('profile-a', 12345);
      assert.strictEqual(AppStorage.getProfileLastSyncTimestamp('profile-a'), 12345);
      assert.strictEqual(AppStorage.getProfileLastSyncTimestamp('profile-b'), 0);

      AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, 'tok');
      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, 'https://sync.example');
      AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, 'profile-a');
      assert.strictEqual(AppStorage.getMalScopedStorageKey(StorageKeys.MAL_SETTINGS), `${StorageKeys.MAL_SETTINGS}.p.profile-a`);

      // Search history prefix collapse
      AppStorage.addSearchHistory('ONE');
      AppStorage.addSearchHistory('ONE PIECE');
      assert.deepStrictEqual(
        AppStorage.getSearchHistory().map((s) => s.query),
        ['ONE PIECE'],
      );

      AppStorage.notifyStorageChanged();
      assert.ok(storageCount >= 1);
      unsubStorage();
      unsubMutation();
    });
  });

  describe('3. Scraper TLD Failover & Parser Fixes', () => {
    it('should expose CANDIDATE_TLDS and alternative mirror helpers', () => {
      assert.deepStrictEqual([...CANDIDATE_TLDS], ['so', 'ac', 'tv']);
      assert.deepStrictEqual(scraperConfig.getAlternativeTlds('so'), ['ac', 'tv']);
      assert.deepStrictEqual(scraperConfig.getAlternativeTlds('.AC'), ['so', 'tv']);
    });

    it('should automatically fail over from .so to .ac on HTTP 502/503/504 or timeout, and skip failover when aborted', async () => {
      const client = new HttpClient();
      const requestedUrls: string[] = [];

      (client as any).client.request = async (config: AxiosRequestConfig) => {
        const url = config.url || '';
        requestedUrls.push(url);
        if (url.includes('animeworld.so')) {
          const err: any = new Error('Bad Gateway');
          err.response = { status: 502, headers: {}, data: '' };
          throw err;
        }
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: '<html>OK Mirror AC</html>',
        };
      };

      const res = await client.getPage('https://www.animeworld.so/search?keyword=test');
      assert.ok(res.includes('OK Mirror AC'));
      assert.strictEqual(scraperConfig.getTld(), 'ac');
      assert.deepStrictEqual(requestedUrls, [
        'https://www.animeworld.so/search?keyword=test',
        'https://www.animeworld.ac/search?keyword=test',
      ]);

      // Timeout error triggers failover back to .so/.tv
      scraperConfig.setTld('so');
      const controller = new AbortController();
      controller.abort();
      const abortedUrls: string[] = [];
      (client as any).client.request = async (config: AxiosRequestConfig) => {
        abortedUrls.push(config.url || '');
        const err: any = new Error('timeout of 15000ms exceeded');
        err.code = 'ECONNABORTED';
        throw err;
      };
      await assert.rejects(
        () => client.request('https://www.animeworld.so/', { signal: controller.signal }),
      );
      assert.strictEqual(abortedUrls.length, 1, 'Aborted request must not try alternative TLDs');

      // DNS/TCP error codes (ENOTFOUND, ECONNREFUSED) trigger failover, while ERR_CANCELED does not
      scraperConfig.setTld('so');
      const dnsUrls: string[] = [];
      (client as any).client.request = async (config: AxiosRequestConfig) => {
        const url = config.url || '';
        dnsUrls.push(url);
        if (url.includes('animeworld.so')) {
          const err: any = new Error('getaddrinfo ENOTFOUND www.animeworld.so');
          err.code = 'ENOTFOUND';
          throw err;
        }
        return { status: 200, statusText: 'OK', headers: {}, config, data: '<html>DNS OK</html>' };
      };
      const dnsRes = await client.getPage('https://www.animeworld.so/');
      assert.ok(dnsRes.includes('DNS OK'));
      assert.strictEqual(dnsUrls.length, 2);

      scraperConfig.setTld('so');
      const canceledUrls: string[] = [];
      (client as any).client.request = async (config: AxiosRequestConfig) => {
        canceledUrls.push(config.url || '');
        const err: any = new Error('canceled');
        err.code = 'ERR_CANCELED';
        err.name = 'CanceledError';
        throw err;
      };
      await assert.rejects(() => client.getPage('https://www.animeworld.so/'));
      assert.strictEqual(canceledUrls.length, 1);
    });

    it('should race alternative mirrors via hedgedFailover when primary stalls and gate concurrent requests via single-flight', async () => {
      const client = new HttpClient();
      scraperConfig.setTld('so');
      AppStorage.clearLastWorkingTld();

      const requestedOrder: string[] = [];
      let primaryAborted = false;

      (client as any).client.request = (config: AxiosRequestConfig) => {
        const url = config.url || '';
        requestedOrder.push(url);
        const signal = config.signal as AbortSignal | undefined;

        if (url.includes('animeworld.so')) {
          return new Promise((_resolve, reject) => {
            const onAbort = () => {
              primaryAborted = true;
              const err: any = new Error('canceled');
              err.name = 'CanceledError';
              err.code = 'ERR_CANCELED';
              reject(err);
            };
            if (signal?.aborted) {
              onAbort();
              return;
            }
            signal?.addEventListener('abort', onAbort, { once: true });
          });
        }

        if (url.includes('animeworld.ac')) {
          return new Promise((resolve) => {
            setTimeout(() => {
              resolve({
                status: 200,
                statusText: 'OK',
                headers: {},
                config,
                data: '<div class="swiper-slide">Hedged AC Winner</div>',
              } as AxiosResponse);
            }, 15);
          });
        }

        return new Promise((resolve) => {
          setTimeout(() => {
            resolve({
              status: 200,
              statusText: 'OK',
              headers: {},
              config,
              data: '<div class="swiper-slide">TV Slower</div>',
            } as AxiosResponse);
          }, 80);
        });
      };

      // Launch Home hedged discovery + concurrent secondary detail request simultaneously
      const homePromise = client.getPage('https://www.animeworld.so/', undefined, undefined, {
        hedgedFailover: true,
        hedgedDelayMs: 35,
        singleFlightMirror: true,
      });
      const detailPromise = client.getPage('https://www.animeworld.so/play/frieren');

      const [homeHtml, detailHtml] = await Promise.all([homePromise, detailPromise]);

      assert.ok(homeHtml.includes('Hedged AC Winner'), 'Winning hedged mirror AC must resolve Home');
      assert.ok(detailHtml.includes('Hedged AC Winner'), 'Secondary call must wait on single-flight and route directly to AC');
      assert.strictEqual(primaryAborted, true, 'Stalled primary request must be aborted once AC wins');
      assert.strictEqual(scraperConfig.getTld(), 'ac');
      assert.strictEqual(AppStorage.getLastWorkingTld(), 'ac');
      // Secondary detail call must go directly to animeworld.ac, never animeworld.so
      const detailCalls = requestedOrder.filter((u) => u.includes('/play/frieren'));
      assert.deepStrictEqual(detailCalls, ['https://www.animeworld.ac/play/frieren']);

      AppStorage.clearLastWorkingTld();
      scraperConfig.setTld('so');
    });

    it('should parse main catalog .film-listnext > .item while strictly excluding sidebar widgets', () => {
      const html = `
        <html><body>
          <div id="main">
            <div class="film-listnext">
              <div class="item">
                <a class="poster" href="/play/frieren.111"><img data-src="/img/frieren.jpg" /></a>
                <a class="name" href="/play/frieren.111">Frieren</a>
                <div class="ep">Ep 28</div>
              </div>
            </div>
          </div>
          <aside>
            <div class="widget ranking">
              <div class="item"><a class="name" href="/play/sidebar-top.222">Sidebar Top Anime</a></div>
            </div>
            <div class="widget simple-film-list">
              <div class="item"><a class="name" href="/play/sidebar-hot.333">Sidebar Hot Anime</a></div>
            </div>
          </aside>
          <div class="sidebar">
            <div class="film-list"><div class="item"><a class="name" href="/play/sidebar-rel.444">Sidebar Rel</a></div></div>
          </div>
        </body></html>
      `;
      const result = parseSearchPage(html, 'https://www.animeworld.so');
      assert.strictEqual(result.items.length, 1);
      assert.strictEqual(result.items[0].title, 'Frieren');
      assert.strictEqual(result.items[0].id, 'frieren.111');
    });

    it('should preserve "?" in totalEpisodes, never mark ongoing 12/? as isFinal, and restrict dd index fallback to dtElements.length === 0', () => {
      const ongoingHtml = `
        <html><body>
          <h2 class="title">Solo Leveling</h2>
          <div class="widget info"><div class="info"><div class="row">
            <dl class="meta">
              <dt>Stato:</dt><dd>In corso</dd>
              <dt>Episodi:</dt><dd>12/?</dd>
            </dl>
          </div></div></div>
          <div class="server" data-name="9">
            <a data-id="ep12" href="/play/solo-leveling.123/ep12">12</a>
          </div>
        </body></html>
      `;
      const ongoingDetail = parseDetailPage(
        ongoingHtml,
        'https://www.animeworld.so/play/solo-leveling.123',
        'https://www.animeworld.so',
      );
      assert.strictEqual(ongoingDetail.status, 'In corso');
      assert.strictEqual(ongoingDetail.totalEpisodes, '?');
      assert.strictEqual(ongoingDetail.episodes[0].isFinal, false);
      // With dtElements present (and no Categoria dt), fallback must NOT map dd[0] ("In corso") to category!
      assert.strictEqual(ongoingDetail.category, undefined);

      const noDtHtml = `
        <html><body>
          <h2 class="title">Legacy Markup Anime</h2>
          <div class="widget info"><div class="info"><div class="row">
            <dl class="meta">
              <dd>TV</dd><dd>ITA</dd><dd>2025</dd><dd>Inverno</dd>
              <dd>Studio Test</dd><dd>Azione</dd><dd>8.5</dd><dd>24 min</dd><dd>??</dd>
            </dl>
          </div></div></div>
        </body></html>
      `;
      const noDtDetail = parseDetailPage(
        noDtHtml,
        'https://www.animeworld.so/play/legacy.456',
        'https://www.animeworld.so',
      );
      assert.strictEqual(noDtDetail.category, 'TV');
      assert.strictEqual(noDtDetail.totalEpisodes, '??');
    });
  });

  describe('4. UI Confirm Modal, Focus Hygiene & Player Lifecycle Integration', () => {
    it('should render TVConfirmModal with SpatialNavigationRoot, readable check icon contrast, safe cancel autoFocus, and zero autonomous BackHandler', () => {
      const modalSrc = readSrc('src/components/tv-confirm-modal.tsx');
      assert.ok(modalSrc.includes('<SpatialNavigationRoot isActive={visible}>'));
      assert.ok(modalSrc.includes('autoFocus'));
      assert.ok(modalSrc.includes('isDanger ? theme.colors.error : theme.colors.text'));
      assert.ok(!modalSrc.includes('BackHandler'));
      assert.ok(!modalSrc.includes('addEventListener'));
      assert.ok(readSrc('src/components/index.ts').includes("export * from './tv-confirm-modal'"));
    });

    it('should wire TVConfirmModal and OFF retention in Settings pages without dead themeRevision', () => {
      const settingsHubSrc = readSrc('src/screens/settings/index.tsx');
      const historyPageSrc = readSrc('src/screens/settings/pages/HistoryPage.tsx');
      const aboutPageSrc = readSrc('src/screens/settings/pages/AboutPage.tsx');
      assert.ok(!settingsHubSrc.includes('themeRevision') && !historyPageSrc.includes('themeRevision'));
      assert.ok(historyPageSrc.includes('<TVConfirmModal'));
      assert.ok(historyPageSrc.includes('pendingConfirmAction'));
      assert.ok(historyPageSrc.includes('if (pendingConfirmAction)'));
      assert.ok(aboutPageSrc.includes('<TVConfirmModal'));
      assert.ok(aboutPageSrc.includes('pendingConfirmAction'));

      const retentionSrc = readSrc('src/screens/settings/components/RetentionSection.tsx');
      assert.ok(retentionSrc.includes("days: -1, title: 'OFF'"));
    });

    it('should enforce static key="history-list" in HistoryScreen and reactive storage listeners in Home/Favorites/History', () => {
      const historySrc = readSrc('src/screens/history/index.tsx');
      assert.ok(historySrc.includes('key="history-list"'));
      assert.ok(!historySrc.includes('key={`history-list-${history.length}`}'));
      assert.ok(historySrc.includes('AppStorage.addStorageListener'));

      assert.ok(readSrc('src/screens/home/index.tsx').includes('AppStorage.addStorageListener'));
      assert.ok(readSrc('src/screens/favorites/index.tsx').includes('AppStorage.addStorageListener'));
    });

    it('should wire playback-state watchdog, 500ms interval, DeviceEventEmitter keys, totalEpisodes/isOngoing, and ErrorOverlay onBack in PlayerScreen', () => {
      const playerSrc = readSrc('src/screens/player/index.tsx');
      assert.ok(playerSrc.includes("from './playback-state'"));
      assert.ok(playerSrc.includes('evaluatePlaybackStall('));
      assert.ok(playerSrc.includes('resolvePlayingChangeState('));
      assert.ok(playerSrc.includes('resolveStatusChangeState('));
      assert.ok(playerSrc.includes('syncPlayerSnapshot('));
      assert.ok(playerSrc.includes('AppState.addEventListener'));
      assert.ok(playerSrc.includes('pendingPauseConfirmTimerRef'));
      assert.ok(playerSrc.includes('resumeSeekGuardRef'));
      assert.ok(playerSrc.includes('onAudioBecomingNoisy={handleAudioBecomingNoisy}'));
      assert.ok(playerSrc.includes('if (osdVisible && !hasError)'));
      assert.ok(playerSrc.includes('setInterval(') && playerSrc.includes('500'));
      assert.ok(playerSrc.includes('RICARICA STREAM'));
      assert.ok(!playerSrc.includes('useTVEventHandler'));
      assert.ok(playerSrc.includes("DeviceEventEmitter.addListener('onHWKeyEvent'"));
      assert.ok(playerSrc.includes('onPlaybackStateChanged={handlePlaybackStateChanged}'));
      assert.ok(playerSrc.includes('onLoadStart={handleLoadStart}'));
      assert.ok(playerSrc.includes('isOngoing:'));
      assert.ok(playerSrc.includes('onBack={() => handleBackAction()}'));
    });

    it('should clear showManualReload on pause/noisy/OSD playPause, sync showManualReloadRef synchronously, and allow OK to unpause without flashing RICARICA STREAM', () => {
      // 1. Runtime state-machine verification for pause/resume + select guard
      const onPause = resolvePauseTransitionState({ paused: true, hasEnded: false });
      assert.deepStrictEqual(onPause, {
        paused: true,
        userWantsPlayback: false,
        isBuffering: false,
        showManualReload: false,
        shouldResetSoftKick: true,
        shouldResetAdvanceTimestamp: false,
      });

      const onResume = resolvePauseTransitionState({ paused: false, hasEnded: false });
      assert.deepStrictEqual(onResume, {
        paused: false,
        userWantsPlayback: true,
        isBuffering: false,
        showManualReload: false,
        shouldResetSoftKick: true,
        shouldResetAdvanceTimestamp: true,
      });

      const onPausedAfterEnd = resolvePauseTransitionState({ paused: false, hasEnded: true });
      assert.strictEqual(onPausedAfterEnd.userWantsPlayback, false);
      assert.strictEqual(onPausedAfterEnd.shouldResetAdvanceTimestamp, false);

      // Select is swallowed ONLY when unpaused manual reload is active or same-tick reload suppression is set
      assert.strictEqual(
        shouldSwallowSelectForManualReload({
          showManualReload: true,
          paused: false,
          hasError: false,
          suppressNextSelectPause: false,
        }),
        true,
      );
      assert.strictEqual(
        shouldSwallowSelectForManualReload({
          showManualReload: true,
          paused: true,
          hasError: false,
          suppressNextSelectPause: false,
        }),
        false,
      );
      assert.strictEqual(
        shouldSwallowSelectForManualReload({
          showManualReload: false,
          paused: true,
          hasError: false,
          suppressNextSelectPause: false,
        }),
        false,
      );
      assert.strictEqual(
        shouldSwallowSelectForManualReload({
          showManualReload: false,
          paused: false,
          hasError: false,
          suppressNextSelectPause: true,
        }),
        true,
      );

      // 2. PlayerScreen source wiring verification
      const playerSrc = readSrc('src/screens/player/index.tsx');
      assert.ok(playerSrc.includes('resolvePauseTransitionState('));
      assert.ok(playerSrc.includes('shouldSwallowSelectForManualReload('));
      assert.ok(playerSrc.includes('showManualReloadRef.current = next;'));
      assert.ok(playerSrc.includes('const handleManualReload = useCallback(() => {'));
      assert.ok(playerSrc.includes('suppressNextSelectPauseRef.current = true;'));
      assert.ok(playerSrc.includes('setManualReloadVisible(false);'));
      assert.ok(playerSrc.includes('const handleAudioBecomingNoisy = () => {\n    applyPausedState(true);\n  };'));
      assert.ok(!playerSrc.includes('if (showManualReloadRef.current && !hasError)'));

      // Verify OSD onPlayPause, hardware playPause, and OK select all go through togglePaused()
      const toggleMatches = playerSrc.match(/togglePaused\(\)/g) ?? [];
      assert.ok(toggleMatches.length >= 4, 'Expected hardware playPause (x2), OK select, and OSD onPlayPause to use togglePaused()');

      // 3. End-to-end state-machine cycle: 6s stall -> pause -> OK unpause -> immediate watchdog tick does NOT flash RICARICA STREAM
      const stallAt6s = evaluatePlaybackStall({
        time: 120,
        duration: 1400,
        lastAdvanceTime: 120,
        lastAdvanceTimestamp: 1000,
        now: 7500,
        userWantsPlayback: true,
        hasEnded: false,
        isScrubbing: false,
        playerPlaying: false,
        playerStatus: 'loading',
        isBuffering: true,
        softKickAttempted: true,
        reloadAttempts: 0,
      });
      assert.strictEqual(stallAt6s.showManualReload, true);

      const pausedState = resolvePauseTransitionState({ paused: true, hasEnded: false });
      assert.strictEqual(pausedState.showManualReload, false);
      assert.strictEqual(pausedState.isBuffering, false);
      assert.strictEqual(
        shouldSwallowSelectForManualReload({
          showManualReload: pausedState.showManualReload,
          paused: pausedState.paused,
          hasError: false,
          suppressNextSelectPause: false,
        }),
        false,
      );

      const resumedState = resolvePauseTransitionState({ paused: false, hasEnded: false });
      assert.strictEqual(resumedState.shouldResetAdvanceTimestamp, true);
      const resetTimestamp = 15000;
      const immediatelyAfterUnpause = evaluatePlaybackStall({
        time: 120,
        duration: 1400,
        lastAdvanceTime: 120,
        lastAdvanceTimestamp: resetTimestamp,
        now: resetTimestamp + 500,
        userWantsPlayback: resumedState.userWantsPlayback,
        hasEnded: false,
        isScrubbing: false,
        playerPlaying: false,
        playerStatus: 'loading',
        isBuffering: resumedState.isBuffering,
        softKickAttempted: false,
        reloadAttempts: 0,
      });
      assert.strictEqual(immediatelyAfterUnpause.showManualReload, false);
      assert.strictEqual(immediatelyAfterUnpause.nextIsBuffering, false);

      // 4. Buffering overlay visibility parity, handleRetry finally timestamp reset, and handleErrorRetry unpause
      assert.ok(
        playerSrc.includes('((isBuffering || showManualReload) && !paused)'),
        'bufferingOverlay must stay mounted whenever showManualReload is true and unpaused',
      );
      assert.ok(
        playerSrc.includes('} finally {\n      lastAdvanceTimestampRef.current = Date.now();\n      setPlayerRetryKey((k) => k + 1);\n      setIsRetrying(false);'),
        'handleRetry must refresh lastAdvanceTimestampRef in finally before unmounting retrying spinner',
      );
      assert.ok(
        playerSrc.includes('if (pausedRef.current) {\n      applyPausedState(false);\n    }\n    void handleRetry();'),
        'handleErrorRetry must clear paused state before retrying playback',
      );
    });
  });
});
