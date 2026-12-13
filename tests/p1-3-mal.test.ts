import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import axios from 'axios';
import {
  AppStorage,
  StorageKeys,
  MalAuthService,
  MalAuthError,
  MalClient,
  MalSyncService,
  SyncManager,
  AnimeWorldScraper,
  getMalSettings,
  saveMalSettings,
  hasConfiguredMalSettings,
  applyRemoteMalAuthRecordForScope,
  getMalAuthSyncRecordForScope,
  registerMalSyncManagerBridge,
  recordAnimeMalMapping,
  getMappedMalIdForAnime,
  parsePositiveTotalEpisodes,
  shouldRevokeMalSessionOnRefreshError,
  setMalScraperAdapterForTest,
} from '../src/services';
import type { AnimeDetail } from '../src/types';

function createMockProfileStorage(profileId = 'prof-tv-1') {
  AppStorage.setString(StorageKeys.SYNC_SERVER_URL, 'https://sync.example.com');
  AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, 'sync-jwt-token');
  AppStorage.setString(StorageKeys.SYNC_DEVICE_ID, 'dev-tv-1');
  AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, true);
  AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, profileId);
  AppStorage.setString(StorageKeys.SYNC_PROFILE_NAME, 'Salotto');
}

describe('P1.3 — MyAnimeList Inherited via KuroSync & Player Auto-Sync', () => {
  beforeEach(() => {
    AppStorage.clearAll();
    MalAuthService.setHttpClientForTest(null);
    MalClient.setAxiosInstanceForTest(null);
    MalSyncService.clearSessionAutoSyncCacheForTest();
    setMalScraperAdapterForTest(null);
  });

  afterEach(() => {
    MalAuthService.setHttpClientForTest(null);
    MalClient.setAxiosInstanceForTest(null);
    MalSyncService.clearSessionAutoSyncCacheForTest();
    setMalScraperAdapterForTest(null);
    AppStorage.clearAll();
  });

  it('purges expo-web-browser and browser OAuth login helpers from src/services/mal/', () => {
    const malDir = path.resolve(process.cwd(), 'src/services/mal');
    const files = fs.readdirSync(malDir).filter((f) => f.endsWith('.ts'));
    assert.ok(files.includes('auth.ts'));
    assert.ok(files.includes('config.ts'));
    assert.ok(files.includes('client.ts'));
    assert.ok(files.includes('sync.ts'));
    assert.ok(files.includes('id-map-store.ts'));
    assert.ok(files.includes('mapper.ts'));

    for (const file of files) {
      const src = fs.readFileSync(path.join(malDir, file), 'utf8');
      assert.ok(
        !src.includes('expo-web-browser') && !src.includes('openAuthSessionAsync'),
        `${file} must not import expo-web-browser or open browser OAuth`,
      );
      assert.ok(
        !src.includes('startLogin('),
        `${file} must not expose startLogin browser OAuth flow on Android TV`,
      );
    }
  });

  it('initializes autoSyncMode = episodes by default on valid remote malAuth inheritance without overwriting manual settings', () => {
    createMockProfileStorage('prof-mal-init');

    assert.strictEqual(hasConfiguredMalSettings('prof-mal-init'), false);

    const changed = applyRemoteMalAuthRecordForScope('prof-mal-init', {
      profileId: 'prof-mal-init',
      clientId: 'clientid1234567890abcdef',
      accessToken: 'mal-access-1',
      refreshToken: 'mal-refresh-1',
      expiresAt: Date.now() + 3600_000,
      tokenType: 'Bearer',
      username: 'OtakuTV',
      userId: 777,
      updatedAt: 1000,
    });

    assert.strictEqual(changed, true);
    assert.strictEqual(hasConfiguredMalSettings('prof-mal-init'), true);
    assert.strictEqual(getMalSettings('prof-mal-init').autoSyncMode, 'episodes');
    assert.strictEqual(getMalSettings('prof-mal-init').autoSyncOnComplete, true);
    assert.strictEqual(MalAuthService.isConnected(), true);
    assert.strictEqual(MalAuthService.getStatus().username, 'OtakuTV');

    // User manually changes setting to completed_only -> subsequent remote malAuth updates must NOT overwrite it
    saveMalSettings({ autoSyncMode: 'completed_only' }, 'prof-mal-init');
    applyRemoteMalAuthRecordForScope('prof-mal-init', {
      profileId: 'prof-mal-init',
      clientId: 'clientid1234567890abcdef',
      accessToken: 'mal-access-2',
      refreshToken: 'mal-refresh-2',
      expiresAt: Date.now() + 7200_000,
      tokenType: 'Bearer',
      username: 'OtakuTV',
      userId: 777,
      updatedAt: 2000,
    });
    assert.strictEqual(getMalSettings('prof-mal-init').autoSyncMode, 'completed_only');

    // Also verify SyncManager fallback initializes 'episodes' on unconfigured secondary scope
    const scope2 = 'prof-fallback-scope';
    const switchedChanged = applyRemoteMalAuthRecordForScope(scope2, {
      profileId: scope2,
      clientId: 'clientid1234567890abcdef',
      accessToken: 'acc2',
      refreshToken: 'ref2',
      expiresAt: Date.now() + 3600_000,
      tokenType: 'Bearer',
      username: 'SecondUser',
      updatedAt: Date.now(),
    });
    assert.strictEqual(switchedChanged, true);
    assert.strictEqual(getMalSettings(scope2).autoSyncMode, 'episodes');
  });

  it('wires MAL bridge into SyncManager, initializes episodes on performFullSync deltas.malAuth, and resets runtime caches on scope switch', async () => {
    registerMalSyncManagerBridge();
    createMockProfileStorage('prof-bridge-1');

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string) => {
      const target = String(url);
      if (target.includes('/pull')) {
        return new Response(
          JSON.stringify({
            ok: true,
            serverTime: 10000,
            profileId: 'prof-bridge-1',
            deltas: {
              settings: null,
              favorites: [],
              continueWatching: [],
              watchHistory: [],
              watchProgress: [],
              searchHistory: [],
              deletions: [],
              malAuth: {
                profileId: 'prof-bridge-1',
                clientId: 'clientid1234567890abcdef',
                accessToken: 'acc-sync-pull',
                refreshToken: 'ref-sync-pull',
                expiresAt: Date.now() + 3600_000,
                tokenType: 'Bearer',
                username: 'SyncPulledUser',
                userId: 888,
                updatedAt: 9999,
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({ ok: true, serverTime: 10001, accepted: 0 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    try {
      const syncRes = await SyncManager.performFullSync();
      assert.strictEqual(syncRes.ok, true);

      const record = getMalAuthSyncRecordForScope('prof-bridge-1');
      assert.ok(record);
      assert.strictEqual(record?.profileId, 'prof-bridge-1');
      assert.strictEqual(record?.username, 'SyncPulledUser');
      assert.strictEqual(getMalSettings('prof-bridge-1').autoSyncMode, 'episodes');

      // Manual setting stays intact across future pulls
      saveMalSettings({ autoSyncMode: 'off' }, 'prof-bridge-1');
      await SyncManager.performFullSync();
      assert.strictEqual(getMalSettings('prof-bridge-1').autoSyncMode, 'off');

      // Switch scope ID cleanly
      AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, 'prof-bridge-2');
      assert.strictEqual(MalAuthService.isConnected(), false);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('refreshes MAL tokens cleanly, revokes only on 400 invalid_grant/401/403, and preserves session on network/5xx errors', async () => {
    createMockProfileStorage('prof-refresh');
    applyRemoteMalAuthRecordForScope('prof-refresh', {
      profileId: 'prof-refresh',
      clientId: 'clientid1234567890abcdef',
      accessToken: 'expired-token',
      refreshToken: 'valid-refresh',
      expiresAt: Date.now() - 5000,
      tokenType: 'Bearer',
      username: 'RefreshUser',
      updatedAt: Date.now(),
    });

    assert.strictEqual(shouldRevokeMalSessionOnRefreshError(401), true);
    assert.strictEqual(shouldRevokeMalSessionOnRefreshError(403), true);
    assert.strictEqual(shouldRevokeMalSessionOnRefreshError(400, 'invalid_grant'), true);
    assert.strictEqual(shouldRevokeMalSessionOnRefreshError(500), false);
    assert.strictEqual(shouldRevokeMalSessionOnRefreshError(429), false);

    // Transient 503 preserves session
    const mockErrHttp = axios.create();
    mockErrHttp.post = async () => {
      throw { response: { status: 503, data: { error: 'service_unavailable' } } };
    };
    MalAuthService.setHttpClientForTest(mockErrHttp);

    await assert.rejects(
      () => MalAuthService.getValidAccessToken(),
      (err: unknown) => err instanceof MalAuthError && err.isRevoked === false,
    );
    assert.strictEqual(MalAuthService.isConnected(), true);

    // Successful token refresh persists new accessToken
    const mockOkHttp = axios.create();
    mockOkHttp.post = async () =>
      ({
        data: {
          access_token: 'fresh-token-123',
          refresh_token: 'fresh-refresh-456',
          expires_in: 3600,
          token_type: 'Bearer',
        },
      }) as any;
    MalAuthService.setHttpClientForTest(mockOkHttp);

    const token = await MalAuthService.getValidAccessToken();
    assert.strictEqual(token, 'fresh-token-123');
    assert.strictEqual(MalAuthService.getSession()?.refreshToken, 'fresh-refresh-456');

    // Invalid grant wipes session cleanly
    const mockRevokeHttp = axios.create();
    mockRevokeHttp.post = async () => {
      throw { response: { status: 400, data: { error: 'invalid_grant' } } };
    };
    MalAuthService.setHttpClientForTest(mockRevokeHttp);

    await assert.rejects(
      () => MalAuthService.getValidAccessToken(true),
      (err: unknown) => err instanceof MalAuthError && err.isRevoked === true,
    );
    assert.strictEqual(MalAuthService.isConnected(), false);
  });

  it('strictly records MAL IDs from AnimeDetail without leaking anilistId and wires passive hook in AnimeWorldScraper', async () => {
    const detailWithoutMal: AnimeDetail = {
      id: 'no-mal-anime.999',
      title: 'No MAL Anime',
      thumbnail: '',
      link: 'https://www.animeworld.so/play/no-mal-anime.999',
      synopsis: 'Test',
      genres: [],
      episodes: [],
      servers: [],
      anilistId: 123456,
      malId: undefined,
    };
    recordAnimeMalMapping(detailWithoutMal);
    assert.strictEqual(getMappedMalIdForAnime('no-mal-anime.999'), null);

    assert.strictEqual(parsePositiveTotalEpisodes('12/24'), 24);
    assert.strictEqual(parsePositiveTotalEpisodes('12/?'), null);

    // Passive mapping on AnimeWorldScraper.getAnimeDetail
    const fakeClient = AnimeWorldScraper.getHttpClient();
    const origGetPage = fakeClient.getPage.bind(fakeClient);
    fakeClient.getPage = async () => `
      <html><body>
        <div class="info">
          <h1 class="title">Frieren</h1>
          <dl class="meta"><dt>Episodi:</dt><dd>28</dd><dt>Stato:</dt><dd>Finito</dd></dl>
          <a href="https://myanimelist.net/anime/52991" id="mal-button">MAL</a>
          <a href="https://anilist.co/anime/154587" id="anilist-button">AniList</a>
        </div>
        <div class="server active" data-name="9"><ul><li class="episode"><a data-episode-num="1" data-id="ep1" href="/play/frieren.abc/ep1">1</a></li></ul></div>
      </body></html>
    `;
    try {
      const parsed = await AnimeWorldScraper.getAnimeDetail('frieren.abc');
      assert.strictEqual(parsed.malId, 52991);
      assert.strictEqual(getMappedMalIdForAnime('frieren.abc'), 52991);
    } finally {
      fakeClient.getPage = origGetPage;
    }
  });

  it('auto-syncs episodes, enforces watching threshold and completed_only mode, queues offline failures, and flushes pending queue', async () => {
    createMockProfileStorage('prof-autosync');
    applyRemoteMalAuthRecordForScope('prof-autosync', {
      profileId: 'prof-autosync',
      clientId: 'clientid1234567890abcdef',
      accessToken: 'valid-access',
      refreshToken: 'valid-refresh',
      expiresAt: Date.now() + 3600_000,
      tokenType: 'Bearer',
      username: 'AutoSyncUser',
      updatedAt: Date.now(),
    });

    const patchCalls: Array<{ url: string; data: string }> = [];
    const mockClient = axios.create();
    mockClient.request = async (cfg: any) => {
      patchCalls.push({ url: cfg.url, data: String(cfg.data || '') });
      return {
        data: {
          status: cfg.data.includes('status=completed') ? 'completed' : 'watching',
          num_episodes_watched: 5,
          score: 0,
        },
      } as any;
    };
    MalClient.setAxiosInstanceForTest(mockClient);

    // 1. Default inherited mode is 'episodes'
    const res1 = await MalSyncService.enqueueOrAutoSyncEpisode({
      animeId: 'solo-leveling.abc',
      malId: 52299,
      episodeNumber: 1,
      title: 'Solo Leveling',
      totalEpisodes: 12,
      isOngoingSeries: false,
    });
    assert.strictEqual(res1.status, 'synced');
    assert.strictEqual(res1.targetStatus, 'watching');
    assert.strictEqual(res1.targetEpisodes, 1);

    // 2. Same episode is deduped within session
    const dedup = await MalSyncService.enqueueOrAutoSyncEpisode({
      animeId: 'solo-leveling.abc',
      malId: 52299,
      episodeNumber: 1,
      title: 'Solo Leveling',
      totalEpisodes: 12,
    });
    assert.strictEqual(dedup.status, 'deduped');

    // 3. Watching threshold blocks ep 2 on a new uncached anime when threshold=3
    saveMalSettings({ watchingThresholdEnabled: true, watchingThresholdEpisodes: 3 }, 'prof-autosync');
    const below = await MalSyncService.enqueueOrAutoSyncEpisode({
      animeId: 'dandadan.xyz',
      malId: 57334,
      episodeNumber: 2,
      title: 'DanDaDan',
      totalEpisodes: 12,
    });
    assert.strictEqual(below.status, 'below_watching_threshold');

    // 4. completed_only skips partial ep and syncs final ep as completed
    saveMalSettings({ autoSyncMode: 'completed_only', watchingThresholdEnabled: false }, 'prof-autosync');
    const skippedPartial = await MalSyncService.enqueueOrAutoSyncEpisode({
      animeId: 'dandadan.xyz',
      malId: 57334,
      episodeNumber: 4,
      title: 'DanDaDan',
      totalEpisodes: 12,
    });
    assert.strictEqual(skippedPartial.status, 'skipped_completed_only');

    const finalEp = await MalSyncService.enqueueOrAutoSyncEpisode({
      animeId: 'dandadan.xyz',
      malId: 57334,
      episodeNumber: 12,
      title: 'DanDaDan',
      totalEpisodes: 12,
      isOngoingSeries: false,
    });
    assert.strictEqual(finalEp.status, 'synced');
    assert.strictEqual(finalEp.targetStatus, 'completed');
    assert.strictEqual(finalEp.targetEpisodes, 12);

    // 5. Offline 5xx failure queues to MAL_PENDING_UPDATES and flushes on recovery
    saveMalSettings({ autoSyncMode: 'episodes' }, 'prof-autosync');
    const failingClient = axios.create();
    failingClient.request = async () => {
      throw { response: { status: 503, data: { error: 'temporarily_unavailable' } }, message: '503' };
    };
    MalClient.setAxiosInstanceForTest(failingClient);

    const queued = await MalSyncService.enqueueOrAutoSyncEpisode({
      animeId: 'one-piece.xyz',
      malId: 21,
      episodeNumber: 1100,
      title: 'One Piece',
      totalEpisodes: '?',
      isOngoingSeries: true,
    });
    assert.strictEqual(queued.status, 'queued');
    assert.strictEqual(MalSyncService.getPendingUpdatesCount(), 1);
    assert.strictEqual(MalAuthService.isConnected(), true);

    MalClient.setAxiosInstanceForTest(mockClient);
    const flushed = await MalSyncService.flushPendingUpdates();
    assert.strictEqual(flushed.flushed, 1);
    assert.strictEqual(flushed.remaining, 0);
    assert.strictEqual(MalSyncService.getPendingUpdatesCount(), 0);
    assert.ok(patchCalls.length >= 3);
  });

  it('isolates pureMalIdRef in PlayerScreen, flushes pending updates on foreground in _layout.tsx, and verifies MalSection UI', () => {
    const root = process.cwd();
    const playerSrc = fs.readFileSync(path.join(root, 'src/screens/player/index.tsx'), 'utf8');
    const layoutSrc = fs.readFileSync(path.join(root, 'src/app/_layout.tsx'), 'utf8');
    const malPageSrc = fs.readFileSync(path.join(root, 'src/screens/settings/pages/MalPage.tsx'), 'utf8');
    const malSectionSrc = fs.readFileSync(
      path.join(root, 'src/screens/settings/components/MalSection.tsx'),
      'utf8',
    );

    // Player separates pureMalIdRef (animeDetail.malId only) from effectiveMalId (AniSkip only)
    assert.ok(playerSrc.includes('pureMalIdRef'));
    assert.ok(playerSrc.includes('animeDetail.malId'));
    assert.ok(playerSrc.includes('MalSyncService.enqueueOrAutoSyncEpisode'));
    assert.ok(playerSrc.includes('useAniSkipTimes({\n    malId: effectiveMalId'));

    // Layout flushes MAL queue when active / after startup sync
    assert.ok(layoutSrc.includes('MalSyncService.flushPendingUpdates()'));

    // MalPage wires <MalSection key="mal" ... />
    assert.ok(malPageSrc.includes('<MalSection'));
    assert.ok(malPageSrc.includes('key="mal"'));

    // MalSection exposes 3 modes, watching threshold, pending counter, SINCRONIZZA CODA, and no StyleSheet.create / hex colors
    assert.ok(!malSectionSrc.includes('StyleSheet.create'));
    assert.ok(!/['"]#[0-9a-fA-F]{3,8}['"]|rgba?\(/.test(malSectionSrc));
    assert.ok(malSectionSrc.includes("'off'") || malSectionSrc.includes('"off"'));
    assert.ok(malSectionSrc.includes("'episodes'") || malSectionSrc.includes('"episodes"'));
    assert.ok(malSectionSrc.includes("'completed_only'") || malSectionSrc.includes('"completed_only"'));
    assert.ok(malSectionSrc.includes('watchingThresholdEnabled'));
    assert.ok(malSectionSrc.includes('SINCRONIZZA CODA'));
    assert.ok(malSectionSrc.includes('getPendingUpdatesCount'));
  });
});
