import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_MAL_SETTINGS,
  MAX_MAL_WATCHING_THRESHOLD_EPISODES,
  MIN_MAL_WATCHING_THRESHOLD_EPISODES,
  normalizeMalSettings,
} from '../src/services/sync/types';
import { mergeLocalAndRemote } from '../src/services/sync/merge';
import {
  AppStorage,
  StorageKeys,
  getMalSettings,
  getMalSettingsSyncRecordForScope,
  hasConfiguredMalSettings,
  saveMalSettings,
  SyncManager,
} from '../src/services';
import {
  chunkMalRows,
  filterMalEntries,
  formatMalSyncTime,
  formatProposalTransition,
  getMalCardSyncHint,
  getMalGridLayout,
  sortMalEntries,
} from '../src/screens/mal/helpers';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function connectSyncProfile(profileId = 'prof-mal-1', profileName = 'Profilo Test'): void {
  AppStorage.setString(StorageKeys.SYNC_SERVER_URL, 'https://sync.test');
  AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, 'tok-mal-1');
  AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, profileId);
  AppStorage.setString(StorageKeys.SYNC_PROFILE_NAME, profileName);
  AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, true);
}

describe('MAL Settings Synchronization & TV Screen', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    AppStorage.clearAll();
    SyncManager.cancelAutoSync();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    SyncManager.cancelAutoSync();
    AppStorage.clearAll();
  });

  describe('1. Normalization & Sync Merge', () => {
    it('normalizes missing, partial, invalid, and out-of-range malSettings values', () => {
      assert.deepEqual(normalizeMalSettings(undefined), DEFAULT_MAL_SETTINGS);

      const clampedLow = normalizeMalSettings({
        autoSyncMode: 'invalid' as any,
        autoSyncOnComplete: false,
        watchingThresholdEnabled: true,
        watchingThresholdEpisodes: -5,
        audioPreference: 'invalid' as any,
      });
      assert.equal(clampedLow.autoSyncMode, 'off');
      assert.equal(clampedLow.autoSyncOnComplete, false);
      assert.equal(clampedLow.watchingThresholdEnabled, true);
      assert.equal(
        clampedLow.watchingThresholdEpisodes,
        MIN_MAL_WATCHING_THRESHOLD_EPISODES,
      );
      assert.equal(clampedLow.audioPreference, 'ask');

      const clampedHigh = normalizeMalSettings({
        autoSyncMode: 'episodes',
        watchingThresholdEpisodes: 99.7,
        audioPreference: 'ita',
      });
      assert.equal(clampedHigh.autoSyncMode, 'episodes');
      assert.equal(
        clampedHigh.watchingThresholdEpisodes,
        MAX_MAL_WATCHING_THRESHOLD_EPISODES,
      );
      assert.equal(clampedHigh.audioPreference, 'ita');

      const thresholdAlias = normalizeMalSettings({
        autoSyncMode: 'threshold',
        watchingThresholdEnabled: 'false' as any,
        watchingThresholdEpisodes: '3' as any,
      });
      assert.equal(thresholdAlias.autoSyncMode, 'episodes');
      assert.equal(thresholdAlias.autoSyncOnComplete, true);
      assert.equal(thresholdAlias.watchingThresholdEnabled, false);
      assert.equal(thresholdAlias.watchingThresholdEpisodes, 3);
    });

    it('merges remote sharedSettings.malSettings cleanly without fabricating absent keys', () => {
      const emptyLocal = {
        favorites: [],
        continueWatching: [],
        watchHistory: [],
        watchProgress: [],
        searchHistory: [],
      };
      const noMalMerged = mergeLocalAndRemote(
        {
          ...emptyLocal,
          sharedSettings: { autoplayNext: true, updatedAt: 1000 },
        },
        {
          serverTime: 2000,
          deltas: {
            ...emptyLocal,
            sharedSettings: { autoplayNext: false, updatedAt: 2000 },
          },
          tombstones: [],
        },
      );
      assert.equal('malSettings' in noMalMerged.state.sharedSettings, false);

      const remoteWinsMerged = mergeLocalAndRemote(
        {
          ...emptyLocal,
          sharedSettings: {
            updatedAt: 1000,
            malSettings: {
              autoSyncMode: 'off',
              autoSyncOnComplete: true,
              watchingThresholdEnabled: false,
              watchingThresholdEpisodes: 2,
              audioPreference: 'ask',
            },
          },
        },
        {
          serverTime: 5000,
          deltas: {
            ...emptyLocal,
            sharedSettings: {
              updatedAt: 5000,
              malSettings: {
                autoSyncMode: 'episodes',
                autoSyncOnComplete: false,
                watchingThresholdEnabled: true,
                watchingThresholdEpisodes: 35,
                audioPreference: 'sub',
              },
            },
          },
          tombstones: [],
        },
      );

      assert.deepEqual(remoteWinsMerged.state.sharedSettings.malSettings, {
        autoSyncMode: 'episodes',
        autoSyncOnComplete: true,
        watchingThresholdEnabled: true,
        watchingThresholdEpisodes: MAX_MAL_WATCHING_THRESHOLD_EPISODES,
        audioPreference: 'sub',
      });
    });
  });

  describe('2. Scoped Persistence & SyncManager End-to-End', () => {
    it('tracks hasConfiguredMalSettings per scope and suppresses sync mutation when isRemoteSync=true', () => {
      connectSyncProfile('prof-a', 'Profilo A');

      assert.equal(hasConfiguredMalSettings('prof-a'), false);
      assert.equal(getMalSettingsSyncRecordForScope('prof-a'), null);

      saveMalSettings(
        {
          autoSyncMode: 'episodes',
          watchingThresholdEnabled: true,
          watchingThresholdEpisodes: 4,
          audioPreference: 'ita',
        },
        'prof-a',
        true,
      );

      assert.equal(hasConfiguredMalSettings('prof-a'), true);
      assert.equal(AppStorage.getPendingSyncMutations().sharedSettings, undefined);

      saveMalSettings(
        {
          autoSyncMode: 'completed_only',
          audioPreference: 'sub',
        },
        'prof-a',
        false,
      );

      const pending = AppStorage.getPendingSyncMutations().sharedSettings;
      assert.ok(pending?.malSettings, 'Local user edit should mark sharedSettings.malSettings dirty');
      assert.equal(pending?.malSettings?.autoSyncMode, 'completed_only');
      assert.equal(pending?.malSettings?.audioPreference, 'sub');
    });

    it('adopts remote malSettings during performFullSync before applying Rule 32 malAuth default', async () => {
      connectSyncProfile('prof-remote', 'Remoto');
      let pushedPayload: any = null;

      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/api/sync/pull')) {
          return jsonResponse({
            serverTime: 10000,
            deltas: {
              favorites: [],
              continueWatching: [],
              watchHistory: [],
              watchProgress: [],
              searchHistory: [],
              malAuth: {
                accessToken: 'acc-1',
                refreshToken: 'ref-1',
                expiresAt: Date.now() + 3600_000,
                tokenType: 'Bearer',
                username: 'kuro_user',
                updatedAt: 9000,
              },
              sharedSettings: {
                updatedAt: 9000,
                malSettings: {
                  autoSyncMode: 'completed_only',
                  autoSyncOnComplete: true,
                  watchingThresholdEnabled: true,
                  watchingThresholdEpisodes: 6,
                  audioPreference: 'ita',
                },
              },
            },
            tombstones: [],
          });
        }
        if (url.includes('/api/sync/push')) {
          pushedPayload = JSON.parse(String(init?.body ?? '{}'));
          return jsonResponse({ ok: true, serverTime: 10001 });
        }
        return jsonResponse({ ok: true, serverTime: 10001 });
      }) as typeof fetch;

      const syncRes = await SyncManager.performFullSync();
      assert.equal(syncRes.ok, true);

      const applied = getMalSettings();
      assert.equal(
        applied.autoSyncMode,
        'completed_only',
        'Remote malSettings must NOT be overwritten by TV default episodes mode',
      );
      assert.equal(applied.autoSyncOnComplete, true);
      assert.equal(applied.watchingThresholdEnabled, true);
      assert.equal(applied.watchingThresholdEpisodes, 6);
      assert.equal(applied.audioPreference, 'ita');
      assert.equal(AppStorage.getPendingSyncMutations().sharedSettings, undefined);
      assert.equal(pushedPayload?.sharedSettings?.malSettings?.autoSyncMode, 'completed_only');
    });

    it('preserves TV Rule 32 episodes default when inheriting malAuth without remote malSettings', async () => {
      connectSyncProfile('prof-legacy-mal', 'Legacy');

      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/sync/pull')) {
          return jsonResponse({
            serverTime: 20000,
            deltas: {
              favorites: [],
              continueWatching: [],
              watchHistory: [],
              watchProgress: [],
              searchHistory: [],
              malAuth: {
                accessToken: 'acc-2',
                refreshToken: 'ref-2',
                expiresAt: Date.now() + 3600_000,
                tokenType: 'Bearer',
                username: 'legacy_user',
                updatedAt: 19000,
              },
              sharedSettings: {
                updatedAt: 19000,
              },
            },
            tombstones: [],
          });
        }
        return jsonResponse({ ok: true, serverTime: 20001 });
      }) as typeof fetch;

      const syncRes = await SyncManager.performFullSync();
      assert.equal(syncRes.ok, true);

      const applied = getMalSettings();
      assert.equal(applied.autoSyncMode, 'episodes');
    });

    it('pushes local malSettings edits on performFullSync and restores target profile malSettings on switchProfile', async () => {
      connectSyncProfile('prof-push', 'Push Profile');
      saveMalSettings(
        {
          autoSyncMode: 'episodes',
          watchingThresholdEnabled: true,
          watchingThresholdEpisodes: 3,
          audioPreference: 'sub',
        },
        'prof-push',
        false,
      );

      let pushedSharedSettings: any = null;

      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/api/sync/pull')) {
          return jsonResponse({
            serverTime: 30000,
            deltas: {
              favorites: [],
              continueWatching: [],
              watchHistory: [],
              watchProgress: [],
              searchHistory: [],
              sharedSettings: { updatedAt: 1000 },
            },
            tombstones: [],
          });
        }
        if (url.includes('/api/sync/push')) {
          const body = JSON.parse(String(init?.body ?? '{}'));
          pushedSharedSettings = body.sharedSettings;
          return jsonResponse({ ok: true, serverTime: 30001 });
        }
        if (url.endsWith('/api/auth/switch-profile')) {
          return jsonResponse({
            ok: true,
            profile: { id: 'prof-target', name: 'Target', avatarColor: '#ffffff' },
          });
        }
        return jsonResponse({ ok: true, serverTime: 30002 });
      }) as typeof fetch;

      const synced = await SyncManager.performFullSync();
      assert.equal(synced.ok, true);
      assert.deepEqual(pushedSharedSettings?.malSettings, {
        autoSyncMode: 'episodes',
        autoSyncOnComplete: true,
        watchingThresholdEnabled: true,
        watchingThresholdEpisodes: 3,
        audioPreference: 'sub',
      });

      // Now switch to another profile whose pull payload has different malSettings
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/switch-profile')) {
          return jsonResponse({
            ok: true,
            profile: { id: 'prof-target', name: 'Target', avatarColor: '#ffffff' },
          });
        }
        if (url.includes('/api/sync/pull')) {
          return jsonResponse({
            serverTime: 40000,
            deltas: {
              favorites: [],
              continueWatching: [],
              watchHistory: [],
              watchProgress: [],
              searchHistory: [],
              sharedSettings: {
                updatedAt: 39000,
                malSettings: {
                  autoSyncMode: 'off',
                  autoSyncOnComplete: false,
                  watchingThresholdEnabled: false,
                  watchingThresholdEpisodes: 1,
                  audioPreference: 'ita',
                },
              },
            },
            tombstones: [],
          });
        }
        return jsonResponse({ ok: true, serverTime: 40001 });
      }) as typeof fetch;

      const switched = await SyncManager.switchProfile('prof-target', 'Target');
      assert.equal(switched, true);

      const targetSettings = getMalSettings();
      assert.equal(targetSettings.autoSyncMode, 'off');
      assert.equal(targetSettings.audioPreference, 'ita');
      assert.equal(targetSettings.autoSyncOnComplete, false);
      assert.equal(AppStorage.getPendingSyncMutations().sharedSettings, undefined);
    });
  });

  describe('3. MAL Helpers & Pure Logic', () => {
    const sampleEntries = [
      {
        malId: 1,
        title: 'Attack on Titan',
        status: 'watching' as const,
        score: 9,
        watchedEpisodes: 12,
        numEpisodes: 25,
        updatedAt: '2026-01-10T10:00:00Z',
        alternativeTitles: { en: 'Shingeki no Kyojin', synonyms: ['AoT'] },
      },
      {
        malId: 2,
        title: 'Frieren',
        status: 'watching' as const,
        score: 10,
        watchedEpisodes: 20,
        numEpisodes: 28,
        updatedAt: '2026-02-01T10:00:00Z',
      },
      {
        malId: 3,
        title: 'Bocchi the Rock!',
        status: 'watching' as const,
        score: 8,
        watchedEpisodes: 5,
        numEpisodes: 12,
        updatedAt: '2026-01-20T10:00:00Z',
      },
    ];

    it('filters entries by main title, alternativeTitles.en, and synonyms', () => {
      assert.equal(filterMalEntries(sampleEntries, '').length, 3);
      assert.deepEqual(
        filterMalEntries(sampleEntries, 'kyojin').map((e) => e.malId),
        [1],
      );
      assert.deepEqual(
        filterMalEntries(sampleEntries, 'aot').map((e) => e.malId),
        [1],
      );
    });

    it('sorts entries accurately by recent, title, and score', () => {
      assert.deepEqual(
        sortMalEntries(sampleEntries, 'recent').map((e) => e.malId),
        [2, 3, 1],
      );
      assert.deepEqual(
        sortMalEntries(sampleEntries, 'title').map((e) => e.malId),
        [1, 3, 2],
      );
      assert.deepEqual(
        sortMalEntries(sampleEntries, 'score').map((e) => e.malId),
        [2, 1, 3],
      );
    });

    it('computes single-column TV list layout (1 title per row) across widths and chunks cleanly', () => {
      const tvLayout = getMalGridLayout(960);
      assert.equal(tvLayout.numColumns, 1);
      assert.equal(chunkMalRows(sampleEntries, tvLayout.numColumns).length, 3);

      const narrowLayout = getMalGridLayout(640);
      assert.equal(narrowLayout.numColumns, 1);
      assert.equal(chunkMalRows(sampleEntries, narrowLayout.numColumns).length, 3);

      const pagedLayout = getMalGridLayout(960, 16, true);
      assert.equal(pagedLayout.numColumns, 1);
      assert.ok(pagedLayout.cellWidth < getMalGridLayout(960, 16, false).cellWidth);
    });

    it('formats sync hints, proposal transitions, and sync timestamps', () => {
      assert.equal(formatMalSyncTime(null), 'MAI');

      const aheadHint = getMalCardSyncHint(
        sampleEntries[0],
        {
          malId: 1,
          primaryAnimeId: 'aot-sub',
          candidateAnimeIds: ['aot-sub'],
          title: 'Attack on Titan',
          updatedAt: 1,
        },
        { animeId: 'aot-sub', malId: 1, title: 'Attack on Titan', audio: 'sub', updatedAt: 1 },
        15,
      );
      assert.equal(aheadHint.tone, 'ahead');
      assert.equal(aheadHint.label, 'APP +3 EP');

      const transition = formatProposalTransition({
        malId: 1,
        animeId: 'aot-sub',
        animeIds: ['aot-sub'],
        title: 'Attack on Titan',
        currentMalStatus: 'watching',
        currentMalEpisodes: 12,
        targetStatus: 'completed',
        targetEpisodes: 25,
        totalEpisodes: 25,
        reason: 'complete_series',
        selected: true,
      });
      assert.equal(transition, '12 -> 25 EP • COMPLETATO');
    });
  });

  describe('4. TVSidebar MAL Section & Screen Architecture Contracts', () => {
    it('exports MalIcon cleanly and wires conditional MyAnimeList sidebar entry when connected', () => {
      const iconsSrc = fs.readFileSync(
        path.join(ROOT_DIR, 'src/components/theme-icons.tsx'),
        'utf8',
      );
      const sidebarSrc = fs.readFileSync(
        path.join(ROOT_DIR, 'src/components/tv-sidebar.tsx'),
        'utf8',
      );

      assert.ok(iconsSrc.includes('export const MalIcon'), 'MalIcon must be exported from theme-icons.tsx');
      assert.ok(sidebarSrc.includes("route: '/mal'"), 'TVSidebar must define /mal route');
      assert.ok(sidebarSrc.includes("label: 'MyAnimeList'"), 'TVSidebar must label item MyAnimeList');
      assert.ok(sidebarSrc.includes('isMalConnected'), 'TVSidebar must gate MyAnimeList item on connection state');
      assert.ok(sidebarSrc.includes('MalAuthService.addAuthListener'), 'TVSidebar must listen to MAL auth changes');
      assert.ok(sidebarSrc.includes('addMalDataListener'), 'TVSidebar must listen to MAL data changes');
      assert.ok(sidebarSrc.includes('malStatusDot'), 'TVSidebar must show status dot on MAL icon');
    });

    it('registers /mal route properly while keeping mal-list.tsx deleted', () => {
      const malRoutePath = path.join(ROOT_DIR, 'src/app/mal.tsx');
      const deprecatedRoutePath = path.join(ROOT_DIR, 'src/app/mal-list.tsx');
      const layoutSrc = fs.readFileSync(
        path.join(ROOT_DIR, 'src/app/_layout.tsx'),
        'utf8',
      );
      const screensIndexSrc = fs.readFileSync(
        path.join(ROOT_DIR, 'src/screens/index.ts'),
        'utf8',
      );

      assert.ok(fs.existsSync(malRoutePath), 'src/app/mal.tsx must exist');
      assert.equal(fs.existsSync(deprecatedRoutePath), false, 'src/app/mal-list.tsx must remain removed');
      assert.ok(layoutSrc.includes('<Stack.Screen name="mal" />'), 'Stack must register mal screen');
      assert.ok(screensIndexSrc.includes("export * from './mal'"), 'screens/index.ts must export ./mal');
    });

    it('enforces read-only single-column list and AGENTS.md Leanback, Unistyles, Focus & BackHandler rules across src/screens/mal/*', () => {
      const malDir = path.join(ROOT_DIR, 'src/screens/mal');
      assert.equal(
        fs.existsSync(path.join(malDir, 'components/MalEntryModal.tsx')),
        false,
        'MAL list items must remain read-only without MalEntryModal',
      );

      const files = [
        path.join(malDir, 'index.tsx'),
        path.join(malDir, 'helpers.ts'),
        path.join(malDir, 'mal.styles.ts'),
        ...fs
          .readdirSync(path.join(malDir, 'components'))
          .filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))
          .map((f) => path.join(malDir, 'components', f)),
      ];

      const indexSrc = fs.readFileSync(path.join(malDir, 'index.tsx'), 'utf8');
      const stylesSrc = fs.readFileSync(path.join(malDir, 'mal.styles.ts'), 'utf8');
      const cardSrc = fs.readFileSync(path.join(malDir, 'components/MalAnimeCard.tsx'), 'utf8');

      assert.ok(indexSrc.includes('<TVScreen withSidebar onBack={handleBack}'));
      assert.ok(indexSrc.includes('pendingPaginationFocus'));
      assert.ok(stylesSrc.includes('minHeight: 124'), 'Rule 4 listRowWrapper headroom >= 121 required');
      assert.ok(stylesSrc.includes("width: '100%'"), 'Row card outer must specify explicit full width');
      assert.ok(stylesSrc.includes('height: 112'), 'Row card outer must specify explicit height for TVFocusable');
      assert.ok(stylesSrc.includes('noOuterBorderFocused'), 'Rule 8 outer border suppression required');
      assert.equal(cardSrc.includes('PencilSimple'), false, 'Read-only card must not render edit button');

      const gridSrc = fs.readFileSync(path.join(malDir, 'components/MalAnimeGrid.tsx'), 'utf8');
      assert.ok(
        gridSrc.includes('malStyles.resultsOuterContainer') &&
          gridSrc.includes('malStyles.pageRail') &&
          gridSrc.includes('key="mal-results-outer"') &&
          gridSrc.includes('pendingPaginationFocus') &&
          gridSrc.includes('prevButtonRef') &&
          gridSrc.includes('nextButtonRef') &&
          gridSrc.includes('PREC') &&
          gridSrc.includes('SUCC'),
        'MalAnimeGrid must implement Search-style right vertical page rail with focus retention',
      );

      for (const file of files) {
        const content = fs.readFileSync(file, 'utf8');
        assert.equal(content.includes('updateAnimeListStatus'), false, `${file} must keep list entries read-only`);
        assert.equal(content.includes('deleteAnimeListEntry'), false, `${file} must keep list entries read-only`);
        assert.equal(content.includes('FlashList'), false, `${file} must never use FlashList`);
        assert.equal(content.includes('FlatList'), false, `${file} must never use FlatList`);
        assert.equal(content.includes('Alert.alert'), false, `${file} must never use Alert.alert`);
        assert.equal(content.includes('BackHandler'), false, `${file} must delegate Back to TVScreen`);
        assert.equal(content.includes('rgba('), false, `${file} must use theme/hexToRgba tokens, not raw rgba(`);
        assert.equal(content.includes('themeRevision'), false, `${file} must never use themeRevision in JSX keys`);
        assert.equal(content.includes('rt.themeName'), false, `${file} must never use rt.themeName in JSX keys`);
        if (file !== path.join(malDir, 'mal.styles.ts')) {
          assert.equal(content.includes('StyleSheet.create'), false, `${file} must keep styles in mal.styles.ts`);
        }
      }

      const diffModalSrc = fs.readFileSync(
        path.join(malDir, 'components/MalSyncDiffModal.tsx'),
        'utf8',
      );
      assert.ok(
        diffModalSrc.includes('RIMUOVI') &&
          diffModalSrc.includes('onRemoveFromSync') &&
          diffModalSrc.includes('keepEpisodesUpTo') &&
          diffModalSrc.includes('RIMUOVI DALLA CODA SYNC'),
        'MalSyncDiffModal must expose RIMUOVI button next to IGNORA with confirmation modal',
      );
      assert.ok(
        indexSrc.includes('handleRemoveFromSync') &&
          indexSrc.includes('MalSyncService.removeFromSyncQueue'),
        'MalScreen must wire handleRemoveFromSync to MalSyncService.removeFromSyncQueue',
      );
    });
  });
});
