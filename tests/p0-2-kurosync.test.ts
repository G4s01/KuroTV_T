import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NativeModules } from 'react-native';

import { AppStorage, StorageKeys } from '../src/services/storage';
import {
  SyncManager,
  KuroSyncClient,
  mergeLocalAndRemote,
  encodeQrCode,
  getDeviceMetadata,
  getDeviceName,
  getDevicePlatform,
  resolveDevicePlatformInfo,
  clearCachedDevicePlatformInfoForTests,
  isSyncAuthError,
  PLAYBACK_SYNC_DEBOUNCE_MS,
  type LocalStorageState,
  type RemotePullResponse,
} from '../src/services/sync';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function collectTsFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(fullPath));
    } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
      files.push(fullPath);
    }
  }
  return files;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('P0.2 KuroSync Core, TV Pairing QR/PIN, Master Login & Profiles', () => {
  const originalFetch = globalThis.fetch;
  const originalKuroDeviceModule = (NativeModules as Record<string, any>).KuroDeviceModule;

  beforeEach(() => {
    SyncManager.stopPeriodicSync();
    SyncManager.cancelAutoSync();
    AppStorage.clearAll();
    clearCachedDevicePlatformInfoForTests();
    delete (NativeModules as Record<string, any>).KuroDeviceModule;
  });

  afterEach(() => {
    SyncManager.stopPeriodicSync();
    SyncManager.cancelAutoSync();
    AppStorage.clearAll();
    clearCachedDevicePlatformInfoForTests();
    globalThis.fetch = originalFetch;
    if (originalKuroDeviceModule === undefined) {
      delete (NativeModules as Record<string, any>).KuroDeviceModule;
    } else {
      (NativeModules as Record<string, any>).KuroDeviceModule = originalKuroDeviceModule;
    }
  });

  // --------------------------------------------------------------------------
  // 1. Native Android TV / Fire TV Device Platform Detection
  // --------------------------------------------------------------------------
  describe('Device Platform Detection (Android TV vs Fire TV)', () => {
    it('exposes getDevicePlatformInfo and Fire TV / Leanback detection in KuroDeviceModule.kt and Expo plugin', () => {
      const kotlinPath = path.join(
        ROOT_DIR,
        'android/app/src/main/java/com/kurotv/app/KuroDeviceModule.kt',
      );
      const pluginPath = path.join(ROOT_DIR, 'plugins/withTVOrientation.js');
      const kotlinSource = fs.readFileSync(kotlinPath, 'utf8');
      const pluginSource = fs.readFileSync(pluginPath, 'utf8');

      for (const content of [kotlinSource, pluginSource]) {
        assert.ok(content.includes('getDevicePlatformInfo'), 'Must define getDevicePlatformInfo');
        assert.ok(content.includes('devicePlatformInfo'), 'Must expose devicePlatformInfo constant');
        assert.ok(content.includes('amazon.hardware.fire_tv'), 'Must check Fire TV system feature');
        assert.ok(content.includes('PackageManager.FEATURE_LEANBACK'), 'Must check Android TV Leanback feature');
        assert.ok(content.includes('"fire-tv"') && content.includes('"android-tv"'));
        assert.ok(content.includes('"tv"'), 'TV app must identify deviceType as tv');
      }
    });

    it('falls back safely to android-tv device metadata without native module', () => {
      const meta = getDeviceMetadata();
      assert.equal(meta.deviceType, 'tv');
      assert.equal(meta.platform, 'android-tv');
      assert.ok(meta.deviceName.length > 0);
      assert.equal(getDevicePlatform(), 'android-tv');
    });

    it('resolves fire-tv metadata cleanly from mocked KuroDeviceModule.getDevicePlatformInfo()', async () => {
      (NativeModules as Record<string, any>).KuroDeviceModule = {
        getDevicePlatformInfo: async () => ({
          manufacturer: 'Amazon',
          brand: 'Amazon',
          model: 'AFTMM',
          isFireTv: true,
          isLeanback: true,
          deviceType: 'tv',
          platform: 'fire-tv',
        }),
      };

      const resolved = await resolveDevicePlatformInfo();
      assert.equal(resolved.isFireTv, true);
      assert.equal(resolved.platform, 'fire-tv');
      assert.equal(resolved.deviceType, 'tv');

      const meta = getDeviceMetadata();
      assert.equal(meta.deviceType, 'tv');
      assert.equal(meta.platform, 'fire-tv');
      assert.equal(getDeviceName(), 'Amazon AFTMM');
    });

    it('resolves android-tv Sony BRAVIA metadata cleanly from native constants', async () => {
      (NativeModules as Record<string, any>).KuroDeviceModule = {
        devicePlatformInfo: {
          manufacturer: 'Sony',
          brand: 'Sony',
          model: 'BRAVIA 4K UR3',
          isFireTv: false,
          isLeanback: true,
          deviceType: 'tv',
          platform: 'android-tv',
        },
      };

      const resolved = await resolveDevicePlatformInfo();
      assert.equal(resolved.platform, 'android-tv');
      assert.equal(getDeviceMetadata().platform, 'android-tv');
      assert.equal(getDeviceName(), 'Sony BRAVIA 4K UR3');
    });
  });

  // --------------------------------------------------------------------------
  // 2. Pure-TS ISO/IEC 18004 QR Encoder
  // --------------------------------------------------------------------------
  describe('Pure-TS QR Encoder (qr-encoder.ts)', () => {
    it('encodes short and long URLs into valid square QR matrices (Versions 1-14)', () => {
      const shortQr = encodeQrCode('https://kurosync.example/tv?code=ABCD12');
      assert.ok(shortQr.version >= 1 && shortQr.version <= 14);
      assert.equal(shortQr.size, shortQr.version * 4 + 17);
      assert.equal(shortQr.modules.length, shortQr.size);
      assert.ok(shortQr.modules.every((row) => row.length === shortQr.size));

      // Verify 7x7 finder patterns at top-left, top-right, and bottom-left corners
      const checkFinder = (startRow: number, startCol: number) => {
        for (let r = 0; r < 7; r++) {
          for (let c = 0; c < 7; c++) {
            const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
            const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
            const expected = onBorder || inCenter;
            assert.equal(
              shortQr.modules[startRow + r][startCol + c],
              expected,
              `Finder mismatch at (${startRow + r}, ${startCol + c})`,
            );
          }
        }
      };

      checkFinder(0, 0);
      checkFinder(0, shortQr.size - 7);
      checkFinder(shortQr.size - 7, 0);

      // Verify ISO/IEC 18004 dark module and row/col 6 timing patterns
      assert.equal(shortQr.modules[shortQr.size - 8][8], true, 'Dark module must be true');
      for (let i = 8; i < shortQr.size - 8; i++) {
        assert.equal(shortQr.modules[6][i], i % 2 === 0, `Horizontal timing mismatch at col ${i}`);
        assert.equal(shortQr.modules[i][6], i % 2 === 0, `Vertical timing mismatch at row ${i}`);
      }

      // Verify long URL uses higher QR version up to V14
      const longUrl = `https://sync.example.workers.dev/tv?code=XYZ987&redirect=${'a'.repeat(180)}`;
      const longQr = encodeQrCode(longUrl);
      assert.ok(longQr.version > shortQr.version && longQr.version <= 14);
      assert.equal(longQr.size, longQr.version * 4 + 17);
    });

    it('generates clean horizontal SVG path runs with custom margin and cell size', () => {
      const qr = encodeQrCode('KURO-TV-PAIR');
      const svgPath = qr.toSvgPath(4, 10);
      assert.ok(svgPath.startsWith('M'));
      assert.ok(svgPath.includes('h'));
      assert.ok(svgPath.includes('v10h-'));
      assert.ok(svgPath.endsWith('Z'));
    });

    it('clamps oversized payloads cleanly to Version 14 without crashing the pairing UI', () => {
      const oversized = encodeQrCode('x'.repeat(400));
      assert.equal(oversized.version, 14);
      assert.equal(oversized.size, 73);
      assert.equal(oversized.modules.length, 73);
      assert.ok(oversized.toSvgPath(3, 10).startsWith('M'));
    });
  });

  // --------------------------------------------------------------------------
  // 3. KuroSyncClient Pairing & Auth Protocol
  // --------------------------------------------------------------------------
  describe('KuroSyncClient HTTP Contracts', () => {
    it('sends POST /api/pair/start and GET /api/pair/status with X-Pair-Secret header', async () => {
      const calls: { url: string; method?: string; headers?: Record<string, string>; body?: string }[] = [];
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({
          url,
          method: init?.method,
          headers: init?.headers as Record<string, string>,
          body: typeof init?.body === 'string' ? init.body : undefined,
        });
        if (url.endsWith('/api/pair/start')) {
          return jsonResponse({
            code: 'AB12CD',
            pairSecret: 'secret-xyz',
            expiresIn: 300,
            verifyUrl: 'https://sync.test/tv?code=AB12CD',
          });
        }
        return jsonResponse({
          status: 'approved',
          deviceId: 'dev-1',
          deviceToken: 'tok-999',
          profileId: 'prof-1',
          profileName: 'Famiglia',
        });
      }) as typeof fetch;

      const client = new KuroSyncClient({ baseUrl: 'https://sync.test/' });
      const start = await client.startTvPairing({
        deviceName: 'Living Room TV',
        deviceType: 'tv',
        platform: 'android-tv',
      });
      assert.equal(start.code, 'AB12CD');
      assert.equal(start.pairSecret, 'secret-xyz');

      const status = await client.pollTvPairing('ab12cd', 'secret-xyz');
      assert.equal(status.status, 'approved');
      assert.equal(client.getDeviceToken(), 'tok-999');

      assert.equal(calls.length, 2);
      assert.equal(calls[0].url, 'https://sync.test/api/pair/start');
      assert.equal(calls[0].method, 'POST');
      assert.deepEqual(JSON.parse(calls[0].body || '{}'), {
        deviceName: 'Living Room TV',
        deviceType: 'tv',
        platform: 'android-tv',
      });

      assert.equal(calls[1].url, 'https://sync.test/api/pair/status?code=AB12CD');
      assert.equal(calls[1].method, 'GET');
      assert.equal(calls[1].headers?.['X-Pair-Secret'], 'secret-xyz');
    });
  });

  // --------------------------------------------------------------------------
  // 4. Deterministic State Merge
  // --------------------------------------------------------------------------
  describe('mergeLocalAndRemote()', () => {
    it('prevents episode regression, propagates isCaughtUp, and respects tombstones', () => {
      const local: LocalStorageState = {
        favorites: [
          {
            id: 'fav-keep',
            title: 'Keep Anime',
            thumbnail: 'a.jpg',
            genres: [],
            link: '/play/fav-keep',
            updatedAt: 2000,
          },
          {
            id: 'fav-del',
            title: 'Delete Anime',
            thumbnail: 'b.jpg',
            genres: [],
            link: '/play/fav-del',
            updatedAt: 1000,
          },
        ],
        continueWatching: [
          {
            animeId: 'one-piece',
            title: 'One Piece',
            thumbnail: 'op.jpg',
            episodeId: 'ep-105',
            episodeNumber: 105,
            position: 420,
            duration: 1400,
            percentage: 30,
            updatedAt: 5000,
            isCaughtUp: true,
          },
          {
            animeId: 'bleach',
            title: 'Bleach',
            thumbnail: 'b.jpg',
            episodeId: 'ep-12',
            episodeNumber: 12,
            position: 300,
            duration: 1400,
            percentage: 21,
            updatedAt: 4000,
          },
        ],
        watchHistory: [],
        watchProgress: [],
        sharedSettings: { autoplayNext: true, updatedAt: 1000 },
        searchHistory: [
          { query: 'naruto', timestamp: 1000 },
          { query: 'frieren', timestamp: 3000 },
        ],
      };

      const remote: RemotePullResponse = {
        serverTime: 9000,
        deltas: {
          favorites: [],
          continueWatching: [
            {
              animeId: 'one-piece',
              title: 'One Piece',
              thumbnail: 'op-old.jpg',
              episodeId: 'ep-99',
              episodeNumber: 99,
              position: 1200,
              duration: 1400,
              percentage: 85,
              updatedAt: 6000,
              isCaughtUp: false,
            },
            {
              animeId: 'bleach',
              title: 'Bleach',
              thumbnail: 'b.jpg',
              episodeId: 'ep-12',
              episodeNumber: 12,
              position: 950,
              duration: 1400,
              percentage: 68,
              updatedAt: 4500,
            },
          ],
          watchHistory: [],
          watchProgress: [],
          sharedSettings: { autoplayNext: false, preferredQuality: '1080p', updatedAt: 6000 },
          searchHistory: [{ query: 'dandadan', timestamp: 7000 }],
        },
        tombstones: [
          { type: 'favorite', key: 'fav-del', deletedAt: 2000 },
          { type: 'search_history', key: 'Naruto', deletedAt: 2000 },
        ],
      };

      const { state } = mergeLocalAndRemote(local, remote);
      assert.deepEqual(
        state.favorites.map((f) => f.id),
        ['fav-keep'],
      );

      const op = state.continueWatching.find((c) => c.animeId === 'one-piece');
      assert.equal(op?.episodeNumber, 105, 'Must not regress episodeNumber from 105 to 99');
      assert.equal(op?.isCaughtUp, true, 'Must maintain local isCaughtUp when local is ahead');

      const bleach = state.continueWatching.find((c) => c.animeId === 'bleach');
      assert.equal(bleach?.position, 950, 'Must preserve further timeline progress on same episode');
      assert.equal(bleach?.percentage, 68);

      assert.equal(state.sharedSettings.autoplayNext, false);
      assert.equal(state.sharedSettings.preferredQuality, '1080p');

      const queries = state.searchHistory.map((s) => s.query);
      assert.ok(!queries.includes('naruto'), 'Case-insensitive tombstone must remove searched query');
      assert.ok(queries.includes('frieren'));
      assert.ok(queries.includes('dandadan'));
    });
  });

  // --------------------------------------------------------------------------
  // 5. SyncManager Pairing, Auth Errors (401/403), Profile Switch & Playback Debounce
  // --------------------------------------------------------------------------
  describe('SyncManager Flows & Edge Cases', () => {
    it('recognizes both 401 and 403 as authentication errors via isSyncAuthError', () => {
      assert.equal(isSyncAuthError('Unauthorized', 401), true);
      assert.equal(isSyncAuthError('Forbidden', 403), true);
      assert.equal(isSyncAuthError('HTTP 403 Forbidden'), true);
      assert.equal(isSyncAuthError('HTTP 401 Unauthorized'), true);
      assert.equal(isSyncAuthError('Gateway Timeout', 504), false);
      assert.equal(isSyncAuthError('Internal Server Error', 500), false);
    });

    it('runs startTvPairing and pollTvPairing through pending -> expired -> consumed -> approved + pullDelta(0)', async () => {
      let pollCallCount = 0;
      let pulledSince: number | null = null;
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/pair/start')) {
          return jsonResponse({
            code: 'TV99AA',
            pairSecret: 'sec-123',
            expiresIn: 180,
            verifyUrl: 'https://sync.test/tv?code=TV99AA',
          });
        }
        if (url.includes('/api/pair/status')) {
          pollCallCount++;
          if (pollCallCount === 1) return jsonResponse({ status: 'pending' });
          if (pollCallCount === 2) return jsonResponse({ status: 'expired' });
          if (pollCallCount === 3) return jsonResponse({ status: 'consumed' });
          return jsonResponse({
            status: 'approved',
            deviceId: 'tv-dev-1',
            deviceToken: 'tok-tv-1',
            profileId: 'prof-tv',
            profileName: 'Salotto',
          });
        }
        if (url.includes('/api/sync/pull')) {
          const parsed = new URL(url);
          pulledSince = Number(parsed.searchParams.get('since'));
          return jsonResponse({
            serverTime: 12345,
            deltas: {
              favorites: [
                {
                  id: 'frieren',
                  title: 'Frieren',
                  thumbnail: 'f.jpg',
                  genres: [],
                  link: '/play/frieren',
                  updatedAt: 5000,
                },
              ],
              continueWatching: [],
              watchHistory: [],
              watchProgress: [],
              sharedSettings: {},
              searchHistory: [],
            },
            tombstones: [],
          });
        }
        if (url.endsWith('/api/sync/push')) {
          return jsonResponse({ ok: true, serverTime: 12346 });
        }
        return jsonResponse({}, 404);
      }) as typeof fetch;

      const startRes = await SyncManager.startTvPairing('https://sync.test');
      assert.equal(startRes.ok, true);
      if (!startRes.ok) throw new Error('expected ok');
      assert.equal(startRes.code, 'TV99AA');

      const pendingRes = await SyncManager.pollTvPairing(startRes.code, startRes.pairSecret);
      assert.equal(pendingRes.status, 'pending');
      assert.equal(pendingRes.ok, true);

      const expiredRes = await SyncManager.pollTvPairing(startRes.code, startRes.pairSecret);
      assert.equal(expiredRes.status, 'expired');
      assert.equal(expiredRes.isExpired, true);

      const consumedRes = await SyncManager.pollTvPairing(startRes.code, startRes.pairSecret);
      assert.equal(consumedRes.status, 'consumed');
      assert.equal(consumedRes.ok, false);

      const approvedRes = await SyncManager.pollTvPairing(startRes.code, startRes.pairSecret);
      assert.equal(approvedRes.ok, true);
      assert.equal(approvedRes.status, 'approved');
      assert.equal(approvedRes.profileId, 'prof-tv');
      assert.equal(pulledSince, 0);
      assert.equal(SyncManager.isConnected(), true);
      assert.equal(AppStorage.getFavorites().length, 1);
      assert.equal(AppStorage.getFavorites()[0].id, 'frieren');
    });

    it('supports skipInitialSync in pollTvPairing so TvPairingModal can show profile selector before initial sync', async () => {
      let pullCalled = false;
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/pair/status')) {
          return jsonResponse({
            status: 'approved',
            deviceId: 'tv-dev-skip',
            deviceToken: 'tok-tv-skip',
            profileId: 'prof-default',
            profileName: 'Principale',
          });
        }
        if (url.includes('/api/sync/pull')) {
          pullCalled = true;
        }
        return jsonResponse({}, 404);
      }) as typeof fetch;

      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, 'https://sync.test');
      const res = await SyncManager.pollTvPairing('TV11BB', 'sec-skip', {
        skipInitialSync: true,
      });

      assert.equal(res.ok, true);
      assert.equal(res.status, 'approved');
      assert.equal(res.profileId, 'prof-default');
      assert.equal(res.profileName, 'Principale');
      assert.equal(SyncManager.isConnected(), true);
      assert.equal(AppStorage.getString(StorageKeys.SYNC_DEVICE_TOKEN), 'tok-tv-skip');
      assert.equal(pullCalled, false, 'pollTvPairing with skipInitialSync must defer initial pull until profile selection');
    });

    it('clears saved token when connectWithToken fails bootstrap sync with 403 Forbidden', async () => {
      globalThis.fetch = (async () =>
        jsonResponse({ error: 'Device token revoked' }, 403)) as typeof fetch;

      const res = await SyncManager.connectWithToken(
        'https://sync.test',
        'bad-token',
        'prof-1',
        'Main',
      );
      assert.equal(res.ok, false);
      assert.equal(SyncManager.isConnected(), false);
      assert.equal(AppStorage.getString(StorageKeys.SYNC_DEVICE_TOKEN), undefined);
    });

    it('lists profiles with master password and performs device login with profile + pullDelta(0)', async () => {
      const requests: { url: string; body?: Record<string, unknown> }[] = [];
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const body =
          typeof init?.body === 'string'
            ? (JSON.parse(init.body) as Record<string, unknown>)
            : undefined;
        requests.push({ url, body });

        if (url.endsWith('/api/auth/profiles')) {
          return jsonResponse({
            profiles: [
              { id: 'p-1', name: 'Principale', isAdmin: true },
              { id: 'p-2', name: 'Ospiti', isAdmin: false },
            ],
          });
        }
        if (url.endsWith('/api/auth/device-login')) {
          return jsonResponse({
            deviceId: 'dev-tv-login',
            deviceToken: 'tok-login-2',
            profile: { id: 'p-2', name: 'Ospiti' },
          });
        }
        if (url.includes('/api/sync/pull')) {
          return jsonResponse({
            serverTime: 8888,
            deltas: {
              favorites: [
                {
                  id: 'steins-gate',
                  title: 'Steins;Gate',
                  thumbnail: 'sg.jpg',
                  genres: [],
                  link: '/play/steins-gate',
                  updatedAt: 4000,
                },
              ],
              continueWatching: [],
              watchHistory: [],
              watchProgress: [],
              sharedSettings: {},
              searchHistory: [],
            },
            tombstones: [],
          });
        }
        return jsonResponse({ ok: true, serverTime: 8889 });
      }) as typeof fetch;

      const profiles = await SyncManager.listProfilesWithPassword('https://sync.test', 'master-pass');
      assert.equal(profiles.length, 2);
      assert.equal(profiles[1].id, 'p-2');

      const loginRes = await SyncManager.loginDeviceWithProfile({
        serverUrl: 'https://sync.test',
        password: 'master-pass',
        profileId: 'p-2',
        profileName: 'Ospiti',
      });
      assert.equal(loginRes.ok, true);
      assert.equal(SyncManager.isConnected(), true);
      assert.equal(AppStorage.getString(StorageKeys.SYNC_PROFILE_ID), 'p-2');
      assert.equal(AppStorage.getString(StorageKeys.SYNC_DEVICE_TOKEN), 'tok-login-2');
      assert.equal(AppStorage.getFavorites()[0]?.id, 'steins-gate');

      const loginReq = requests.find((r) => r.url.endsWith('/api/auth/device-login'));
      assert.equal(loginReq?.body?.deviceType, 'tv');
      assert.equal(loginReq?.body?.platform, 'android-tv');
      assert.equal(loginReq?.body?.profileId, 'p-2');
    });

    it('switches profile with isRemoteSync=true so sharedSettings cause zero spurious push mutations', async () => {
      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, 'https://sync.test');
      AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, 'tok-1');
      AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, 'prof-a');
      AppStorage.setString(StorageKeys.SYNC_PROFILE_NAME, 'Profilo A');
      AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, true);

      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/switch-profile')) {
          return jsonResponse({
            ok: true,
            profile: { id: 'prof-b', name: 'Profilo B', avatarColor: '#ffffff' },
          });
        }
        if (url.includes('/api/sync/pull')) {
          return jsonResponse({
            serverTime: 5555,
            deltas: {
              favorites: [
                {
                  id: 'dandadan',
                  title: 'Dandadan',
                  thumbnail: 'd.jpg',
                  genres: [],
                  link: '/play/dandadan',
                  updatedAt: 5000,
                },
              ],
              continueWatching: [],
              watchHistory: [],
              watchProgress: [],
              sharedSettings: {
                autoplayNext: false,
                preferredQuality: '720p',
                updatedAt: 5000,
              },
              searchHistory: [],
            },
            tombstones: [],
          });
        }
        return jsonResponse({ ok: true, serverTime: 5556 });
      }) as typeof fetch;

      const switched = await SyncManager.switchProfile('prof-b', 'Profilo B');
      assert.equal(switched, true);
      assert.equal(AppStorage.getString(StorageKeys.SYNC_PROFILE_ID), 'prof-b');
      assert.equal(AppStorage.getSettings().preferredQuality, '720p');
      assert.equal(AppStorage.getFavorites()[0]?.id, 'dandadan');

      const pendingMutations = AppStorage.getPendingSyncMutations();
      assert.equal(
        pendingMutations.sharedSettings,
        undefined,
        'Switching profiles must save remote sharedSettings with isRemoteSync=true without recording a dirty mutation',
      );
      SyncManager.cancelAutoSync();
    });

    it('keeps session connected on 503 switchProfileWithRetries errors and disconnects ONLY on 401/403', async () => {
      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, 'https://sync.test');
      AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, 'tok-keep');
      AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, 'prof-a');
      AppStorage.setString(StorageKeys.SYNC_PROFILE_NAME, 'Profilo A');
      AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, true);

      let mode: '503' | '401' = '503';
      let retryCount = 0;
      globalThis.fetch = (async () => {
        if (mode === '503') {
          return jsonResponse({ error: 'Service Temporarily Unavailable' }, 503);
        }
        return jsonResponse({ error: 'Token revoked' }, 401);
      }) as typeof fetch;

      const netFail = await SyncManager.switchProfileWithRetries('prof-b', 'Profilo B', 1, () => {
        retryCount++;
      });
      assert.equal(retryCount, 1);
      assert.equal(netFail.ok, false);
      assert.equal(netFail.wasLoggedOut, false);
      assert.equal(SyncManager.isConnected(), true, 'Must NOT disconnect on transient 503 errors');
      assert.equal(AppStorage.getString(StorageKeys.SYNC_DEVICE_TOKEN), 'tok-keep');

      mode = '401';
      const authFail = await SyncManager.switchProfileWithRetries('prof-b', 'Profilo B', 1);
      assert.equal(authFail.ok, false);
      assert.equal(authFail.wasLoggedOut, true);
      assert.equal(SyncManager.isConnected(), false, 'Must disconnect ONLY on 401/403 auth errors');
      assert.equal(AppStorage.getString(StorageKeys.SYNC_DEVICE_TOKEN), undefined);
    });

    it('debounces playback progress pushes to 45s and flushes immediately on completion or explicit flush', async () => {
      assert.equal(PLAYBACK_SYNC_DEBOUNCE_MS, 45000);

      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, 'https://sync.test');
      AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, 'tok-play');
      AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, 'prof-1');
      AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, true);

      let pushCount = 0;
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/sync/push')) {
          pushCount++;
          return jsonResponse({ ok: true, serverTime: 10000 + pushCount });
        }
        return jsonResponse({
          serverTime: 10000,
          deltas: { favorites: [], continueWatching: [], watchHistory: [], watchProgress: [], sharedSettings: {} },
          tombstones: [],
        });
      }) as typeof fetch;

      await SyncManager.recordPlaybackProgress({
        animeId: 'solo-leveling',
        animeTitle: 'Solo Leveling',
        thumbnail: 'sl.jpg',
        episodeId: 'ep-1',
        episodeNumber: 1,
        currentTime: 25,
        duration: 1400,
      });
      assert.equal(pushCount, 0, 'Initial progress sample should not push before debounce window');

      await SyncManager.recordPlaybackProgress({
        animeId: 'solo-leveling',
        animeTitle: 'Solo Leveling',
        thumbnail: 'sl.jpg',
        episodeId: 'ep-1',
        episodeNumber: 1,
        currentTime: 40,
        duration: 1400,
      });
      assert.equal(pushCount, 0, 'Intermediate sample within 45s should remain debounced');

      // Completion (>= 90% or isCompleted=true) must flush immediately
      await SyncManager.recordPlaybackProgress({
        animeId: 'solo-leveling',
        animeTitle: 'Solo Leveling',
        thumbnail: 'sl.jpg',
        episodeId: 'ep-1',
        episodeNumber: 1,
        currentTime: 1320,
        duration: 1400,
        isCompleted: true,
      });
      assert.equal(pushCount, 1, 'Episode completion must flush immediately to server');

      // Another non-completed sample followed by explicit flushPlaybackProgress()
      await SyncManager.recordPlaybackProgress({
        animeId: 'solo-leveling',
        animeTitle: 'Solo Leveling',
        thumbnail: 'sl.jpg',
        episodeId: 'ep-2',
        episodeNumber: 2,
        currentTime: 120,
        duration: 1400,
      });
      assert.equal(pushCount, 1);

      await SyncManager.flushPlaybackProgress();
      assert.equal(pushCount, 2, 'Explicit flushPlaybackProgress must immediately push pending sample');
    });
  });

  // --------------------------------------------------------------------------
  // 6. TV Architecture, LRUD & AGENTS.md Safety Contracts
  // --------------------------------------------------------------------------
  describe('TV-First Architecture & AGENTS.md Contracts', () => {
    it('ensures zero Alert.alert calls, zero node:* imports in src/, and single BackHandler in TVScreen', () => {
      const srcFiles = collectTsFiles(path.join(ROOT_DIR, 'src'));
      assert.ok(srcFiles.length > 0);

      for (const file of srcFiles) {
        const content = fs.readFileSync(file, 'utf8');
        const rel = path.relative(ROOT_DIR, file);

        assert.ok(!content.includes('Alert.alert'), `${rel} must never call Alert.alert on TV`);
        assert.ok(
          !/from\s+['"]node:/.test(content),
          `${rel} must never import node:* runtime modules`,
        );

        if (rel !== path.normalize('src/components/tv-screen.tsx')) {
          assert.ok(
            !content.includes('BackHandler.addEventListener'),
            `${rel} must not register an independent BackHandler outside TVScreen`,
          );
        }
      }
    });

    it('verifies KuroSync Settings UI follows 3-tier modular styles, QR SVG, and TV modal LRUD isolation', () => {
      const componentsDir = path.join(ROOT_DIR, 'src/screens/settings/components');
      const kuroFiles = [
        'KuroSyncSection.tsx',
        'KuroSyncProfileStrip.tsx',
        'TvPairingModal.tsx',
        'SyncMasterLoginModal.tsx',
        'SyncProfileSwitcherModal.tsx',
      ];

      for (const fname of kuroFiles) {
        const content = fs.readFileSync(path.join(componentsDir, fname), 'utf8');
        assert.ok(
          !content.includes('StyleSheet.create'),
          `${fname} must define Unistyles exclusively in settings.styles.ts`,
        );
        assert.ok(
          !/['"]#[0-9a-fA-F]{3,8}['"]|rgba?\(/.test(content),
          `${fname} must avoid hardcoded hex/rgba UI colors`,
        );
      }

      const pairingSource = fs.readFileSync(path.join(componentsDir, 'TvPairingModal.tsx'), 'utf8');
      assert.ok(pairingSource.includes('<QrCodeSvg'));
      assert.ok(pairingSource.includes('SpatialNavigationRoot'));
      assert.ok(pairingSource.includes('startTvPairing') && pairingSource.includes('pollTvPairing'));
      assert.ok(pairingSource.includes('skipInitialSync: true'));
      assert.ok(pairingSource.includes('"select_profile"') && pairingSource.includes('<KuroSyncProfileStrip'));

      const loginSource = fs.readFileSync(path.join(componentsDir, 'SyncMasterLoginModal.tsx'), 'utf8');
      assert.ok(loginSource.includes('SpatialNavigationRoot'));
      assert.ok(loginSource.includes('listProfilesWithPassword') && loginSource.includes('loginDeviceWithProfile'));

      const switcherSource = fs.readFileSync(
        path.join(componentsDir, 'SyncProfileSwitcherModal.tsx'),
        'utf8',
      );
      assert.ok(switcherSource.includes('SpatialNavigationRoot'));
      assert.ok(switcherSource.includes('switchProfileWithRetries'));

      const sectionSource = fs.readFileSync(path.join(componentsDir, 'KuroSyncSection.tsx'), 'utf8');
      assert.ok(sectionSource.includes('TVConfirmModal'));
      assert.ok(
        sectionSource.includes('"kurosync-connected"') &&
          sectionSource.includes('"kurosync-disconnected"'),
        'KuroSyncSection must use dynamic LRUD container key reflecting syncStatus.isConnected to preserve vertical focus order on disconnect',
      );
      assert.ok(
        sectionSource.includes('focusScale={1.015}'),
        'KuroSyncSection full-width GitHub repo button must bound focusScale so it does not overflow cardSection laterally',
      );

      const qrSvgSource = fs.readFileSync(path.join(ROOT_DIR, 'src/components/qr-code-svg.tsx'), 'utf8');
      assert.ok(qrSvgSource.includes('react-native-svg'));
      assert.ok(qrSvgSource.includes('lightTheme.colors.'));
      assert.ok(!/['"]#[0-9a-fA-F]{3,8}['"]/.test(qrSvgSource));
    });

    it('verifies SettingsScreen, RootLayout, and PlayerScreen P0.2 wiring invariants', () => {
      const syncPageSource = fs.readFileSync(
        path.join(ROOT_DIR, 'src/screens/settings/pages/SyncPage.tsx'),
        'utf8',
      );
      assert.ok(syncPageSource.includes('<KuroSyncSection'));
      assert.ok(syncPageSource.includes('kuroSyncModal'));
      assert.ok(syncPageSource.includes('<MalSyncSummaryCard'));

      const layoutSource = fs.readFileSync(path.join(ROOT_DIR, 'src/app/_layout.tsx'), 'utf8');
      assert.ok(layoutSource.includes('SyncManager.performFullSyncWithRetries'));
      assert.ok(layoutSource.includes('SyncManager.startPeriodicSync(60000)'));
      assert.ok(layoutSource.includes('SyncManager.stopPeriodicSync()'));
      assert.ok(layoutSource.includes('SyncManager.pullDelta()'));
      assert.ok(layoutSource.includes('SyncManager.pushPending(true)'));
      assert.ok(layoutSource.includes('TVConfirmModal'));
      assert.ok(layoutSource.includes('pointerEvents="none"'));

      const playerSource = fs.readFileSync(
        path.join(ROOT_DIR, 'src/screens/player/index.tsx'),
        'utf8',
      );
      assert.ok(playerSource.includes('SyncManager.recordPlaybackProgress'));
      assert.ok(playerSource.includes("nextState === 'background' || nextState === 'inactive'"));
    });
  });
});
