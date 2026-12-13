import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Lrud } from '@bam.tech/lrud';
import {
  AppStorage,
  MalAuthService,
  MalSyncService,
  StorageKeys,
  applyRemoteMalAuthRecordForScope,
  saveMalSettings,
} from '../src/services';

const root = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

describe('P1.3 & P1.4 Review: Real LRUD Spatial Navigation, Edge Cases & Contracts', () => {
  beforeEach(() => {
    AppStorage.clearAll();
    MalSyncService.handleSyncScopeChanged();
  });

  describe('1. ScheduleScreen LRUD Tree Integrity & Rule 4 Headroom', () => {
    it('maintains top-to-bottom LRUD order across AppBar -> DaysStrip -> dynamic Hero + TimelineList', () => {
      const lrud = new Lrud();
      lrud.registerNode('root', { orientation: 'vertical' });
      lrud.registerNode('schedule-root', { parent: 'root', orientation: 'vertical' });
      lrud.registerNode('app-bar', { parent: 'schedule-root', orientation: 'horizontal' });
      lrud.registerNode('back-btn', { parent: 'app-bar', isFocusable: true });
      lrud.registerNode('refresh-btn', { parent: 'app-bar', isFocusable: true });

      lrud.registerNode('days-strip', { parent: 'schedule-root', orientation: 'horizontal' });
      lrud.registerNode('day-0', { parent: 'days-strip', isFocusable: true });
      lrud.registerNode('day-1', { parent: 'days-strip', isFocusable: true });
      lrud.registerNode('day-2', { parent: 'days-strip', isFocusable: true });

      const mountBody = (opts: { showHero: boolean; itemsCount: number }, bodyKey: string) => {
        lrud.registerNode(bodyKey, { parent: 'schedule-root', orientation: 'vertical' });
        if (opts.showHero) {
          lrud.registerNode(`${bodyKey}-hero`, { parent: bodyKey, isFocusable: true });
        }
        for (let i = 0; i < opts.itemsCount; i++) {
          lrud.registerNode(`${bodyKey}-t${i}`, { parent: bodyKey, isFocusable: true });
        }
      };

      // Day 0 is Today: shows Hero + Timeline items
      mountBody({ showHero: true, itemsCount: 2 }, 'schedule-body-lun-hero-items');
      lrud.assignFocus('day-0');
      assert.equal(lrud.getCurrentFocusNode()?.id, 'day-0');

      // Move UP to AppBar (back <-> refresh) and DOWN back to day-0
      lrud.handleKeyEvent({ direction: 'up' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'back-btn');
      lrud.handleKeyEvent({ direction: 'right' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'refresh-btn');
      lrud.handleKeyEvent({ direction: 'down' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'day-0');

      // Move DOWN into Hero -> Timeline items -> back UP to day-0
      lrud.handleKeyEvent({ direction: 'down' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'schedule-body-lun-hero-items-hero');
      lrud.handleKeyEvent({ direction: 'down' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'schedule-body-lun-hero-items-t0');
      lrud.handleKeyEvent({ direction: 'down' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'schedule-body-lun-hero-items-t1');
      lrud.handleKeyEvent({ direction: 'up' });
      lrud.handleKeyEvent({ direction: 'up' });
      lrud.handleKeyEvent({ direction: 'up' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'day-0');

      // Switch to Day 1 (empty day, no hero): day-1 stays focused, DOWN has no trap
      lrud.handleKeyEvent({ direction: 'right' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'day-1');
      lrud.unregisterNode('schedule-body-lun-hero-items');
      mountBody({ showHero: false, itemsCount: 0 }, 'schedule-body-mar-nohero-empty');
      assert.equal(lrud.getCurrentFocusNode()?.id, 'day-1');

      // Switch to Day 2 (populated day, no hero): DOWN from day-2 lands directly on t0
      lrud.handleKeyEvent({ direction: 'right' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'day-2');
      lrud.unregisterNode('schedule-body-mar-nohero-empty');
      mountBody({ showHero: false, itemsCount: 2 }, 'schedule-body-mer-nohero-items');
      lrud.handleKeyEvent({ direction: 'down' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'schedule-body-mer-nohero-items-t0');
      lrud.handleKeyEvent({ direction: 'down' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'schedule-body-mer-nohero-items-t1');
      lrud.handleKeyEvent({ direction: 'up' });
      lrud.handleKeyEvent({ direction: 'up' });
      assert.equal(lrud.getCurrentFocusNode()?.id, 'day-2');
    });

    it('satisfies Rule 4 headroom on ScheduleAppBar, ScheduleDaysStrip, ScheduleHeroBanner, and Timeline rows', () => {
      const stylesSrc = readSrc('src/screens/schedule/schedule.styles.ts');
      const indexSrc = readSrc('src/screens/schedule/index.tsx');

      const appBarRowMin = Number(
        stylesSrc.match(/appBarRow:\s*\{[\s\S]*?minHeight:\s*(\d+)/)?.[1] ?? 0,
      );
      const backBtnHeight = Number(
        stylesSrc.match(/backBtnFocusable:\s*\{[\s\S]*?height:\s*(\d+)/)?.[1] ?? 0,
      );
      assert.ok(
        appBarRowMin >= backBtnHeight * 1.05 + 6,
        `appBarRow minHeight (${appBarRowMin}) must satisfy >= ${backBtnHeight * 1.05 + 6}`,
      );

      const dayRowMinHeight = Number(
        stylesSrc.match(/daySelectorRow:\s*\{[\s\S]*?minHeight:\s*(\d+)/)?.[1] ?? 0,
      );
      const dayTabHeight = Number(
        stylesSrc.match(/dayTabFocusable:\s*\{[\s\S]*?height:\s*(\d+)/)?.[1] ?? 0,
      );
      const dayRowPaddingV = Number(
        stylesSrc.match(/daySelectorRow:\s*\{[\s\S]*?paddingVertical:\s*(\d+)/)?.[1] ?? 0,
      );
      assert.ok(
        dayRowMinHeight >= dayTabHeight * 1.05 + dayRowPaddingV * 2 + 6,
        `daySelectorRow minHeight (${dayRowMinHeight}) must satisfy >= ${dayTabHeight * 1.05 + dayRowPaddingV * 2 + 6}`,
      );

      const heroWrapperMin = Number(
        stylesSrc.match(/heroWrapper:\s*\{[\s\S]*?minHeight:\s*(\d+)/)?.[1] ?? 0,
      );
      const heroFocusMin = Number(
        stylesSrc.match(/heroFocusable:\s*\{[\s\S]*?minHeight:\s*(\d+)/)?.[1] ?? 0,
      );
      assert.ok(
        heroWrapperMin >= heroFocusMin * 1.03 + 6,
        `heroWrapper minHeight (${heroWrapperMin}) must satisfy >= ${heroFocusMin * 1.03 + 6}`,
      );

      const rowWrapperMin = Number(
        stylesSrc.match(/scheduleRowWrapper:\s*\{[\s\S]*?minHeight:\s*(\d+)/)?.[1] ?? 0,
      );
      const cardFocusMin = Number(
        stylesSrc.match(/cardFocusable:\s*\{[\s\S]*?minHeight:\s*(\d+)/)?.[1] ?? 0,
      );
      assert.ok(
        rowWrapperMin >= cardFocusMin * 1.02 + 6,
        `scheduleRowWrapper minHeight (${rowWrapperMin}) must satisfy >= ${cardFocusMin * 1.02 + 6}`,
      );

      assert.ok(
        stylesSrc.includes('fontFamily: theme.typography.fontFamily'),
        'schedule.styles.ts must propagate monospace fontFamily',
      );
      assert.ok(
        stylesSrc.includes('theme.colors.surfaceGlass') && stylesSrc.includes('theme.colors.borderSubtle'),
        'schedule.styles.ts must use surfaceGlass and borderSubtle',
      );
      assert.ok(
        indexSrc.includes('key={`schedule-body-'),
        'ScheduleScreen must wrap Hero + Timeline in a dynamically keyed vertical container',
      );
      assert.ok(
        indexSrc.includes('Boolean(heroItem) && Boolean(activeDay?.isToday || !activeDay)'),
        'ScheduleScreen must conditionally render Hero only for active today or missing activeDay',
      );
      assert.ok(
        indexSrc.includes('<ScheduleScreenSkeleton />'),
        'ScheduleScreen must render ScheduleScreenSkeleton while loading without cache',
      );
    });
  });

  describe('2. Search & MalSection Rule 4 Headroom & No-Wrap Contracts', () => {
    it('enforces Rule 4 headroom on search rows and no flexWrap on MalSection horizontal controls', () => {
      const stylesSrc = readSrc('src/screens/search/search.styles.ts');

      // Verify Rule 4 headroom on search rows and no flexWrap on MalSection horizontal controls
      const barRowMin = Number(stylesSrc.match(/searchBarRow:\s*\{[\s\S]*?minHeight:\s*(\d+)/)?.[1] ?? 0);
      const histRowMin = Number(stylesSrc.match(/historyRowWrapper:\s*\{[\s\S]*?minHeight:\s*(\d+)/)?.[1] ?? 0);
      const histHeaderMin = Number(stylesSrc.match(/historyHeaderRow:\s*\{[\s\S]*?minHeight:\s*(\d+)/)?.[1] ?? 0);
      assert.ok(barRowMin >= 53, `searchBarRow minHeight (${barRowMin}) must satisfy Rule 4 >= 53`);
      assert.ok(histRowMin >= 52, `historyRowWrapper minHeight (${histRowMin}) must satisfy Rule 4 >= 52`);
      assert.ok(histHeaderMin >= 44, `historyHeaderRow minHeight (${histHeaderMin}) must satisfy Rule 4 >= 44`);

      const settingsStylesSrc = readSrc('src/screens/settings/settings.styles.ts');
      const malRowBlock = settingsStylesSrc.match(/malControlsRow:\s*\{[\s\S]*?\}/)?.[0] ?? '';
      assert.ok(
        malRowBlock.includes('flexWrap: "nowrap"') || malRowBlock.includes("flexWrap: 'nowrap'"),
        'malControlsRow must enforce flexWrap: nowrap inside horizontal LRUD row',
      );
    });
  });

  describe('3. SearchScreen Essential UI & Modal-Aware Back Contracts', () => {
    it('wires modal-aware onBack on TVScreen across Detail, Search, Home, Favorites, and History', () => {
      const detailSrc = readSrc('src/screens/detail/index.tsx');
      const searchSrc = readSrc('src/screens/search/index.tsx');
      const homeSrc = readSrc('src/screens/home/index.tsx');
      const favSrc = readSrc('src/screens/favorites/index.tsx');
      const histSrc = readSrc('src/screens/history/index.tsx');

      assert.ok(detailSrc.includes('if (isRemoveProgressConfirmOpen)'));
      assert.ok(
        detailSrc.includes('useIsFocused') &&
          detailSrc.includes('AppStorage.addStorageListener') &&
          detailSrc.includes('AppStorage.addMutationListener'),
        'DetailScreen must reactively refresh historyRevision on focus and storage/mutation updates',
      );
      assert.ok(
        searchSrc.includes('isHistoryConfirmOpen') &&
          searchSrc.includes('() => setHistoryConfirmModal(null)') &&
          !searchSrc.includes('SearchFiltersModal') &&
          !searchSrc.includes('filtersModalVisible'),
        'SearchScreen onBack must dismiss SearchHistoryChips confirm modal and omit SearchFiltersModal on TV',
      );
      assert.ok(homeSrc.includes('itemToRemove ? () => setItemToRemove(null)'));
      assert.ok(favSrc.includes('favoriteToRemove ? () => setFavoriteToRemove(null)'));
      assert.ok(histSrc.includes('historyToRemove ? () => setHistoryToRemove(null)'));
    });
  });

  describe('4. P1.3 Foreground Flush Ordering & AppStorage Reset Cleanup', () => {
    it('sequences MalSyncService.flushPendingUpdates AFTER SyncManager.pullDelta resolves on foreground', async () => {
      const events: string[] = [];
      let isConnected = true;

      const mockPullDelta = async () => {
        events.push('pullDelta:start');
        await Promise.resolve();
        // Simulate remote revocation pulled from KuroSync
        isConnected = false;
        events.push('pullDelta:revoked');
      };

      const flushMalIfConnected = async () => {
        events.push(`checkConnected:${isConnected}`);
        if (isConnected) {
          events.push('flush:called');
        }
      };

      await mockPullDelta()
        .catch(() => {})
        .finally(() => flushMalIfConnected());

      assert.deepEqual(events, ['pullDelta:start', 'pullDelta:revoked', 'checkConnected:false']);

      // Now test newly inherited session on pullDelta
      const events2: string[] = [];
      let connected2 = false;
      const mockPullDeltaLink = async () => {
        events2.push('pullDelta:start');
        await Promise.resolve();
        connected2 = true;
        events2.push('pullDelta:linked');
      };
      await mockPullDeltaLink()
        .catch(() => {})
        .finally(async () => {
          if (connected2) {
            events2.push('flush:called');
          }
        });
      assert.deepEqual(events2, ['pullDelta:start', 'pullDelta:linked', 'flush:called']);

      // Verify _layout.tsx actually chains pullDelta().catch(...).finally(flushMalIfConnected)
      const layoutSrc = readSrc('src/app/_layout.tsx');
      assert.ok(
        layoutSrc.includes('SyncManager.pullDelta()') &&
          layoutSrc.includes('.finally(flushMalIfConnected)'),
        '_layout.tsx must chain foreground MAL flush after SyncManager.pullDelta() settles',
      );
    });

    it('clears MAL state on AppStorage.clearAll() and MalSection subscribes to storage listener', () => {
      AppStorage.setString(StorageKeys.SYNC_SERVER_URL, 'https://sync.example.com');
      AppStorage.setString(StorageKeys.SYNC_DEVICE_TOKEN, 'sync-jwt-token');
      AppStorage.setString(StorageKeys.SYNC_DEVICE_ID, 'dev-tv-1');
      AppStorage.setBoolean(StorageKeys.SYNC_IS_ENABLED, true);
      AppStorage.setString(StorageKeys.SYNC_PROFILE_ID, 'prof-review-reset');
      AppStorage.setString(StorageKeys.SYNC_PROFILE_NAME, 'Salotto');

      applyRemoteMalAuthRecordForScope('prof-review-reset', {
        profileId: 'prof-review-reset',
        clientId: 'clientid1234567890abcdef',
        accessToken: 'tok-reset',
        refreshToken: 'ref-reset',
        expiresAt: Date.now() + 3_600_000,
        tokenType: 'Bearer',
        username: 'Tester',
        userId: 42,
        updatedAt: 1000,
      });
      saveMalSettings({ autoSyncMode: 'completed_only', watchingThresholdEpisodes: 5 }, 'prof-review-reset');
      assert.equal(MalAuthService.isConnected(), true);

      let storageListenerFired = false;
      const unsub = AppStorage.addStorageListener(() => {
        storageListenerFired = true;
      });
      AppStorage.clearAll();
      unsub();

      assert.equal(storageListenerFired, true);
      assert.equal(MalAuthService.isConnected(), false);

      const malSectionSrc = readSrc('src/screens/settings/components/MalSection.tsx');
      assert.ok(
        malSectionSrc.includes('AppStorage.addStorageListener') &&
          malSectionSrc.includes('MalAuthService.getStatus()') &&
          malSectionSrc.includes('MalSyncService.handleSyncScopeChanged()'),
        'MalSection must subscribe to AppStorage.addStorageListener to refresh and reset memory on Reset Dati App',
      );
    });
  });
});
