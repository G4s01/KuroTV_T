import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  AppStorage,
  StorageKeys,
  FOUR_HOURS_MS as STORAGE_FOUR_HOURS_MS,
  syncCaughtUpWithHomeList as storageSyncHome,
  syncCaughtUpWithRemote as storageSyncRemote,
} from '../src/services/storage';
import {
  FOUR_HOURS_MS,
  syncCaughtUpWithHomeList,
  syncCaughtUpWithRemote,
} from '../src/services/storage/continue-watching-sync';
import { AnimeWorldScraper } from '../src/services/scraper';
import {
  areContinueWatchingListsEqual,
  extractCaughtUpSyncCandidates,
} from '../src/screens/home/helpers';
import type { AnimeDetail, AnimeItem } from '../src/types';

function makeDetail(overrides: Partial<AnimeDetail> = {}): AnimeDetail {
  return {
    id: 'sakamoto-days',
    title: 'Sakamoto Days',
    thumbnail: 'https://example.com/poster.jpg',
    genres: ['Action'],
    link: '/play/sakamoto-days',
    status: 'Ongoing',
    totalEpisodes: '?',
    episodes: [
      { id: 'ep10', number: 10, dataId: 'd10' },
    ],
    ...overrides,
  };
}

describe('P1.2 Continue Watching IN PARI & Hybrid Sync', () => {
  const originalGetAnimeDetail = AnimeWorldScraper.getAnimeDetail.bind(AnimeWorldScraper);

  beforeEach(() => {
    AppStorage.clearAll();
  });

  afterEach(() => {
    (AnimeWorldScraper as { getAnimeDetail: typeof originalGetAnimeDetail }).getAnimeDetail =
      originalGetAnimeDetail;
  });

  it('should expose FOUR_HOURS_MS and re-export sync helpers from storage index', () => {
    assert.strictEqual(FOUR_HOURS_MS, 4 * 60 * 60 * 1000);
    assert.strictEqual(STORAGE_FOUR_HOURS_MS, FOUR_HOURS_MS);
    assert.strictEqual(storageSyncHome, syncCaughtUpWithHomeList);
    assert.strictEqual(storageSyncRemote, syncCaughtUpWithRemote);
  });

  it('syncCaughtUpWithHomeList returns false when Home list is empty or no item is caught up', async () => {
    assert.strictEqual(await syncCaughtUpWithHomeList([]), false);

    // Non caught-up item (percentage < 90)
    AppStorage.saveWatchProgress({
      animeId: 'frieren',
      animeTitle: 'Frieren',
      episodeId: 'ep5',
      episodeNumber: 5,
      totalEpisodes: 28,
      currentTime: 300,
      duration: 1400,
    });

    const homeItems: AnimeItem[] = [
      {
        id: 'frieren',
        title: 'Frieren',
        thumbnail: 'thumb.jpg',
        genres: [],
        link: '/play/frieren',
        badge: 'Episodio 20',
      },
    ];

    assert.strictEqual(await syncCaughtUpWithHomeList(homeItems), false);
  });

  it('syncCaughtUpWithHomeList ignores same or older episodes without network calls', async () => {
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

    let detailCalls = 0;
    (AnimeWorldScraper as { getAnimeDetail: (id: string) => Promise<AnimeDetail> }).getAnimeDetail =
      async () => {
        detailCalls += 1;
        return makeDetail();
      };

    const updated = await syncCaughtUpWithHomeList([
      {
        id: 'sakamoto-days',
        title: 'Sakamoto Days',
        thumbnail: 'thumb.jpg',
        genres: [],
        link: '/play/sakamoto-days',
        badge: 'Episodio 10',
      },
    ]);

    assert.strictEqual(updated, false);
    assert.strictEqual(detailCalls, 0);
  });

  it('syncCaughtUpWithHomeList promotes caught-up series when a newer episode badge appears', async () => {
    AppStorage.saveWatchProgress({
      animeId: 'other-anime',
      animeTitle: 'Other Anime',
      episodeId: 'ep1',
      episodeNumber: 1,
      totalEpisodes: 12,
      currentTime: 600,
      duration: 1400,
    });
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

    const requestedIds: string[] = [];
    (AnimeWorldScraper as { getAnimeDetail: (id: string) => Promise<AnimeDetail> }).getAnimeDetail =
      async (id: string) => {
        requestedIds.push(id);
        return makeDetail({
          episodes: [
            { id: 'ep10', number: 10, dataId: 'd10' },
            { id: 'ep11', number: 11, dataId: 'd11' },
          ],
        });
      };

    const updated = await syncCaughtUpWithHomeList([
      {
        id: 'different-slug-but-same-title',
        title: '  sakamoto days ',
        thumbnail: 'thumb.jpg',
        genres: [],
        link: '/play/sakamoto-days',
        badge: 'Ep. 11',
      },
    ]);

    assert.strictEqual(updated, true);
    assert.deepStrictEqual(requestedIds, ['sakamoto-days']);

    const cw = AppStorage.getContinueWatching();
    assert.strictEqual(cw[0].animeId, 'sakamoto-days');
    assert.strictEqual(cw[0].episodeNumber, 11);
    assert.strictEqual(cw[0].episodeId, 'ep11');
    assert.strictEqual(cw[0].percentage, 0);
    assert.strictEqual(cw[0].isCaughtUp, false);
  });

  it('syncCaughtUpWithRemote respects 4h throttle unless forced, and promotes new releases', async () => {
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

    let calls = 0;
    let shouldReturnEp11 = false;
    (AnimeWorldScraper as { getAnimeDetail: (id: string) => Promise<AnimeDetail> }).getAnimeDetail =
      async () => {
        calls += 1;
        return makeDetail({
          episodes: shouldReturnEp11
            ? [
                { id: 'ep10', number: 10, dataId: 'd10' },
                { id: 'ep11', number: 11, dataId: 'd11' },
              ]
            : [{ id: 'ep10', number: 10, dataId: 'd10' }],
        });
      };

    // saveWatchProgress initializes lastCheckedAt to updatedAt (~now), so passive check is throttled immediately
    const initialThrottled = await syncCaughtUpWithRemote(false);
    assert.strictEqual(initialThrottled, false);
    assert.strictEqual(calls, 0);

    // Clear lastCheckedAt to simulate a legacy item or expired timestamp -> passive check runs once
    const listWithoutTimestamp = AppStorage.getContinueWatching();
    delete listWithoutTimestamp[0].lastCheckedAt;
    AppStorage.setObject(StorageKeys.CONTINUE_WATCHING, listWithoutTimestamp);

    const first = await syncCaughtUpWithRemote(false);
    assert.strictEqual(first, false);
    assert.strictEqual(calls, 1);

    const afterFirst = AppStorage.getContinueWatching().find((c) => c.animeId === 'sakamoto-days');
    assert.ok(afterFirst?.lastCheckedAt);
    assert.strictEqual(afterFirst.isCaughtUp, true);

    // Subsequent passive check within 4h is throttled
    const second = await syncCaughtUpWithRemote(false);
    assert.strictEqual(second, false);
    assert.strictEqual(calls, 1);

    // Force check bypasses throttle and promotes newly released episode
    shouldReturnEp11 = true;
    const forced = await syncCaughtUpWithRemote(true);
    assert.strictEqual(forced, true);
    assert.strictEqual(calls, 2);

    const promoted = AppStorage.getContinueWatching().find((c) => c.animeId === 'sakamoto-days');
    assert.ok(promoted);
    assert.strictEqual(promoted.episodeNumber, 11);
    assert.strictEqual(promoted.isCaughtUp, false);
    assert.strictEqual(promoted.percentage, 0);
  });

  it('syncCaughtUpWithRemote checks items older than 4h and removes series once concluded', async () => {
    AppStorage.saveWatchProgress({
      animeId: 'solo-leveling-2',
      animeTitle: 'Solo Leveling 2',
      episodeId: 'ep13',
      episodeNumber: 13,
      totalEpisodes: '?',
      isOngoing: true,
      currentTime: 1380,
      duration: 1400,
    });

    // Simulate lastCheckedAt > 4 hours ago
    const rawList = AppStorage.getContinueWatching();
    rawList[0].lastCheckedAt = Date.now() - FOUR_HOURS_MS - 5000;
    AppStorage.setObject(StorageKeys.CONTINUE_WATCHING, rawList);

    (AnimeWorldScraper as { getAnimeDetail: (id: string) => Promise<AnimeDetail> }).getAnimeDetail =
      async () =>
        makeDetail({
          id: 'solo-leveling-2',
          title: 'Solo Leveling 2',
          status: 'Completed',
          totalEpisodes: 13,
          episodes: [{ id: 'ep13', number: 13, dataId: 'd13' }],
        });

    const changed = await syncCaughtUpWithRemote(false);
    assert.strictEqual(changed, true);

    // Removed from Continue Watching and tombstoned for cloud sync
    assert.strictEqual(
      AppStorage.getContinueWatching().some((c) => c.animeId === 'solo-leveling-2'),
      false,
    );
    assert.ok(
      AppStorage.getPendingSyncDeletions().some(
        (d) => d.type === 'continue_watching' && d.key === 'solo-leveling-2',
      ),
    );
  });

  it('Home helpers extract candidates and compare Continue Watching lists accurately', () => {
    const candidates = extractCaughtUpSyncCandidates({
      sliders: [{ id: 's1', title: 'S1', thumbnail: '', genres: [], link: '' }],
      all: [{ id: 'a1', title: 'A1', thumbnail: '', genres: [], link: '' }],
      newAdded: [{ id: 'n1', title: 'N1', thumbnail: '', genres: [], link: '' }],
      trending: [],
      subITA: [],
      dubbed: [],
      ongoing: [],
      upcoming: [],
      upcomingTitle: '',
      topAnime: [],
    });
    assert.deepStrictEqual(
      candidates.map((c) => c.id),
      ['a1', 'n1', 's1'],
    );
    assert.deepStrictEqual(extractCaughtUpSyncCandidates(null), []);

    const itemA = {
      animeId: 'a',
      title: 'A',
      thumbnail: '',
      episodeId: 'ep1',
      episodeNumber: 1,
      position: 100,
      duration: 1400,
      percentage: 7,
      updatedAt: 1000,
      isCaughtUp: true,
      lastCheckedAt: 2000,
      totalEpisodes: '?',
    };
    assert.strictEqual(areContinueWatchingListsEqual([itemA], [{ ...itemA }]), true);
    assert.strictEqual(
      areContinueWatchingListsEqual([itemA], [{ ...itemA, isCaughtUp: false }]),
      false,
    );
    assert.strictEqual(
      areContinueWatchingListsEqual([itemA], [{ ...itemA, lastCheckedAt: 3000 }]),
      false,
    );
  });

  it('HomeContinueWatchingRow and HomeScreen wire IN PARI badge, refresh card, detail navigation, and no watch_history fallback', () => {
    const root = process.cwd();
    const rowCode = fs.readFileSync(
      path.resolve(root, 'src/screens/home/components/HomeContinueWatchingRow.tsx'),
      'utf8',
    );
    const homeCode = fs.readFileSync(path.resolve(root, 'src/screens/home/index.tsx'), 'utf8');
    const homeHelpers = fs.readFileSync(path.resolve(root, 'src/screens/home/helpers.ts'), 'utf8');
    const storageCode = fs.readFileSync(path.resolve(root, 'src/services/storage/index.ts'), 'utf8');

    assert.ok(rowCode.includes('IN PARI'));
    assert.ok(rowCode.includes('variant="success"'));
    assert.ok(rowCode.includes('continueProgressBarCaughtUp'));
    assert.ok(rowCode.includes('VERIFICA USCITE'));
    assert.ok(rowCode.includes('onRefreshCaughtUp'));
    assert.ok(!rowCode.includes('#')); // Zero hardcoded hex colors in TSX

    assert.ok(homeCode.includes('if (item.isCaughtUp)'));
    assert.ok(homeCode.includes('pathname: "/detail"'));
    assert.ok(homeCode.includes('useHomeCaughtUpSync'));
    assert.ok(homeCode.includes('onRefreshCaughtUp={handleRefreshCaughtUp}'));
    assert.ok(homeHelpers.includes('syncCaughtUpWithHomeList'));
    assert.ok(homeHelpers.includes('syncCaughtUpWithRemote'));

    // Guard against restoring watch_history fallback in getContinueWatching
    const cwMethodStart = storageCode.indexOf('getContinueWatching: (): ContinueWatchingItem[] => {');
    const cwMethodEnd = storageCode.indexOf('removeContinueWatching:', cwMethodStart);
    assert.ok(cwMethodStart !== -1 && cwMethodEnd !== -1);
    const cwMethodBody = storageCode.slice(cwMethodStart, cwMethodEnd);
    assert.ok(!cwMethodBody.includes('WATCH_HISTORY'));
  });
});
