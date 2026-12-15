import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { chunkEpisodes } from '../src/screens/detail/helpers';
import type { Episode } from '../src/types';

describe('Spatial Navigation & Remote D-Pad (Requirement R2)', () => {
  const layoutPath = path.resolve(process.cwd(), 'src/app/_layout.tsx');
  const searchPath = path.resolve(process.cwd(), 'src/screens/search/index.tsx');

  const readSearchContent = () => {
    const dir = path.resolve(process.cwd(), 'src/screens/search');
    const files = [
      'index.tsx',
      'helpers.ts',
      'search.styles.ts',
      'components/SearchVirtualKeyboard.tsx',
      'components/SearchResultsGrid.tsx',
      'components/SearchSuggestions.tsx',
    ];
    return files.map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8')).join('\n');
  };

  describe('Native Key Mapping in Root Layout (src/app/_layout.tsx)', () => {
    it('should configure nativeKeyMapping with standard, dpad, and long-press repeat keys', () => {
      assert.ok(fs.existsSync(layoutPath), '_layout.tsx must exist');
      const content = fs.readFileSync(layoutPath, 'utf8');

      // Verify nativeKeyMapping object declaration
      assert.ok(
        content.includes('const nativeKeyMapping: Record<string, Directions> = {'),
        'nativeKeyMapping should be declared with typed Directions record',
      );

      // Verify standard directional keys
      assert.ok(content.includes('up: Directions.UP'), 'mapping must include up');
      assert.ok(content.includes('down: Directions.DOWN'), 'mapping must include down');
      assert.ok(content.includes('left: Directions.LEFT'), 'mapping must include left');
      assert.ok(content.includes('right: Directions.RIGHT'), 'mapping must include right');
      assert.ok(content.includes('select: Directions.ENTER'), 'mapping must include select');
      assert.ok(content.includes('enter: Directions.ENTER'), 'mapping must include enter');

      // Verify dpad-prefixed directional keys
      assert.ok(content.includes('dpadUp: Directions.UP'), 'mapping must include dpadUp');
      assert.ok(content.includes('dpadDown: Directions.DOWN'), 'mapping must include dpadDown');
      assert.ok(content.includes('dpadLeft: Directions.LEFT'), 'mapping must include dpadLeft');
      assert.ok(content.includes('dpadRight: Directions.RIGHT'), 'mapping must include dpadRight');
      assert.ok(content.includes('dpadCenter: Directions.ENTER'), 'mapping must include dpadCenter');

      // Verify long-press repeat keys for key-hold continuous navigation
      assert.ok(content.includes('longUp: Directions.UP'), 'mapping must include longUp');
      assert.ok(content.includes('longDown: Directions.DOWN'), 'mapping must include longDown');
      assert.ok(content.includes('longLeft: Directions.LEFT'), 'mapping must include longLeft');
      assert.ok(content.includes('longRight: Directions.RIGHT'), 'mapping must include longRight');
      assert.ok(
        content.includes('longSelect: Directions.LONG_ENTER'),
        'mapping must include longSelect mapped to Directions.LONG_ENTER',
      );
    });
  });

  describe('ACTION_DOWN / ACTION_UP Event Pipeline & Remote Control Configuration', () => {
    it('should handle ACTION_DOWN (0) immediately and selectively deduplicate ACTION_UP (1) without indiscriminate clear()', () => {
      const content = fs.readFileSync(layoutPath, 'utf8');

      // Verify DeviceEventEmitter listener
      assert.ok(
        content.includes("DeviceEventEmitter.addListener('onHWKeyEvent'"),
        "Must register 'onHWKeyEvent' listener on DeviceEventEmitter",
      );

      // Verify ACTION_DOWN (0) adds event to activeDownKeys immediately
      assert.ok(
        content.includes('action === 0') && content.includes('activeDownKeys.add(eventType)'),
        'ACTION_DOWN (0) must immediately register activeDownKeys for zero-latency reaction',
      );

      // Verify ACTION_UP (1) selectively removes eventType
      assert.ok(
        content.includes('action === 1'),
        'Must handle ACTION_UP (1) for release deduplication',
      );
      assert.ok(
        content.includes('activeDownKeys.has(eventType)') &&
          content.includes('activeDownKeys.delete(eventType)'),
        'ACTION_UP (1) must selectively delete specific eventType from activeDownKeys',
      );

      // Verify NO activeDownKeys.clear() is performed inside onHWKeyEvent handler
      const hwKeyHandlerMatch = content.match(
        /DeviceEventEmitter\.addListener\('onHWKeyEvent'[\s\S]*?\n\s*\}\);/,
      );
      assert.ok(hwKeyHandlerMatch, 'Should locate onHWKeyEvent listener block');
      assert.ok(
        !hwKeyHandlerMatch[0].includes('activeDownKeys.clear()'),
        'onHWKeyEvent must not use activeDownKeys.clear() which breaks concurrent key tracking',
      );

      // Verify active subscriber invocation
      assert.ok(
        content.includes('const dir = nativeKeyMapping[eventType];'),
        'Must resolve direction from nativeKeyMapping',
      );
      assert.ok(
        content.includes('activeSubscriber(dir)'),
        'Must invoke active subscriber callback with mapped direction',
      );
    });

    it('should configure SpatialNavigation remote control with subscriber registration and cleanup', () => {
      const content = fs.readFileSync(layoutPath, 'utf8');

      assert.ok(
        content.includes('SpatialNavigation.configureRemoteControl({'),
        'Must call SpatialNavigation.configureRemoteControl',
      );
      assert.ok(
        content.includes('remoteControlSubscriber: (callback) => {'),
        'Must define remoteControlSubscriber callback',
      );
      assert.ok(
        content.includes('subscribers.push(callback)'),
        'Must register callback in subscribers list for native platforms',
      );
      assert.ok(
        content.includes('remoteControlUnsubscriber: (subscriber) => {'),
        'Must define remoteControlUnsubscriber callback',
      );
      assert.ok(
        content.includes('subscribers.splice(index, 1)'),
        'Must remove subscriber on cleanup',
      );
    });
  });

  describe('2D Search Results Row Chunking & Spatial Hierarchy (src/screens/search/index.tsx)', () => {
    it('should chunk search results into responsive 2D rows (3 cols on 960dp) for spatial navigation', () => {
      assert.ok(fs.existsSync(searchPath), 'search/index.tsx must exist');
      const content = readSearchContent();

      assert.ok(
        content.includes('chunkSearchRows(items, numColumns)'),
        'Search results must chunk dynamically using chunkSearchRows(items, numColumns)',
      );
      assert.ok(
        content.includes('items.slice(i, i + safeCols)'),
        'chunkSearchRows must slice items into balanced rows',
      );
    });

    it('should structure search UI with nested vertical and horizontal SpatialNavigationView trees', () => {
      const content = readSearchContent();

      // Outer container
      assert.ok(
        content.includes('<SpatialNavigationView direction="horizontal" style={styles.container}>'),
        'Search root container must be horizontal SpatialNavigationView',
      );

      // Left keyboard column: vertical containing horizontal rows
      assert.ok(
        content.includes('<SpatialNavigationView direction="vertical" style={styles.keyboardColumn}>'),
        'Keyboard column must be vertical SpatialNavigationView',
      );
      assert.ok(
        content.includes('<SpatialNavigationView direction="vertical" style={styles.keyboardContainer}>'),
        'Keyboard grid must be vertical SpatialNavigationView',
      );
      assert.ok(
        content.includes('direction="horizontal"') && content.includes('styles.keyRow'),
        'Keyboard keys must be grouped into horizontal rows',
      );

      // Right results column: vertical containing horizontal rows with alignInGrid
      assert.ok(
        content.includes('<SpatialNavigationView direction="vertical" style={styles.resultsColumn}>'),
        'Results column must be vertical SpatialNavigationView',
      );
      assert.ok(
        content.includes('<SpatialNavigationView direction="vertical" alignInGrid style={styles.resultsGrid}>'),
        'Results grid must be vertical SpatialNavigationView with alignInGrid',
      );
      assert.ok(
        content.includes('direction="horizontal"') && content.includes('style={styles.resultsRow}'),
        'Results cards must be grouped into horizontal rows',
      );
    });
  });

  describe('Episode List 2D Chunking via Genuine chunkEpisodes Helper', () => {
    it('should chunk empty, null, or undefined episode lists into empty array', () => {
      assert.deepStrictEqual(chunkEpisodes([]), []);
      assert.deepStrictEqual(chunkEpisodes(undefined), []);
      assert.deepStrictEqual(chunkEpisodes(null), []);
    });

    it('should chunk flat list of episodes into batches of 25 with accurate labels and range indices', () => {
      const mockEpisodes: Episode[] = Array.from({ length: 60 }, (_, i) => ({
        id: `ep-${i + 1}`,
        number: i + 1,
        title: `Episodio ${i + 1}`,
      }));

      const batches = chunkEpisodes(mockEpisodes, 25);
      assert.strictEqual(batches.length, 3);

      // Batch 1: 1 - 25
      assert.strictEqual(batches[0].label, '1 - 25');
      assert.strictEqual(batches[0].startIndex, 0);
      assert.strictEqual(batches[0].endIndex, 24);
      assert.strictEqual(batches[0].episodes.length, 25);
      assert.strictEqual(batches[0].episodes[0].number, 1);
      assert.strictEqual(batches[0].episodes[24].number, 25);

      // Batch 2: 26 - 50
      assert.strictEqual(batches[1].label, '26 - 50');
      assert.strictEqual(batches[1].startIndex, 25);
      assert.strictEqual(batches[1].endIndex, 49);
      assert.strictEqual(batches[1].episodes.length, 25);
      assert.strictEqual(batches[1].episodes[0].number, 26);
      assert.strictEqual(batches[1].episodes[24].number, 50);

      // Batch 3: 51 - 60
      assert.strictEqual(batches[2].label, '51 - 60');
      assert.strictEqual(batches[2].startIndex, 50);
      assert.strictEqual(batches[2].endIndex, 59);
      assert.strictEqual(batches[2].episodes.length, 10);
      assert.strictEqual(batches[2].episodes[0].number, 51);
      assert.strictEqual(batches[2].episodes[9].number, 60);
    });

    it('should format single-episode batches with single episode label', () => {
      const singleEpisode: Episode[] = [
        {
          id: 'movie-1',
          number: 1,
          title: 'Film Completo',
        },
      ];

      const batches = chunkEpisodes(singleEpisode, 25);
      assert.strictEqual(batches.length, 1);
      assert.strictEqual(batches[0].label, 'Episodio 1');
      assert.strictEqual(batches[0].episodes.length, 1);
    });
  });

  describe('TVSidebar Spatial Focus & Brand Geometry', () => {
    const sidebarPath = path.resolve(process.cwd(), 'src/components/tv-sidebar.tsx');

    it('should verify TVSidebar redirects focus to active route item when returning from content', () => {
      assert.ok(fs.existsSync(sidebarPath), 'tv-sidebar.tsx must exist');
      const content = fs.readFileSync(sidebarPath, 'utf8');

      // Spatial navigation focusable nodes and refs
      assert.ok(
        content.includes('<SpatialNavigationFocusableView'),
        'TVSidebar must use SpatialNavigationFocusableView',
      );
      assert.ok(
        content.includes('itemRefs.current[index] = node'),
        'TVSidebar must maintain node refs for directional focus redirection',
      );

      // Return-to-active-index logic
      assert.ok(
        content.includes('if (focusedIndex === null && index !== activeIndex)'),
        'TVSidebar must detect when returning to sidebar from content with index !== activeIndex',
      );
      assert.ok(
        content.includes('itemRefs.current[activeIndex]?.focus()'),
        'TVSidebar must redirect focus to active index node',
      );
    });

    it('should verify TVSidebar top Profile Selector geometry aligns with menu nav items and supports TVScreen quick modals', () => {
      const content = fs.readFileSync(sidebarPath, 'utf8');

      assert.ok(
        content.includes('profileItem: {\n    flexDirection: \'row\',\n    alignItems: \'center\',\n    height: 48,\n    paddingLeft: 9,\n    marginHorizontal: 8,'),
        'profileItem must have height 48, paddingLeft 9, and marginHorizontal 8 matching navItem marginHorizontal 8',
      );
      assert.ok(
        content.includes('navItem: {\n    flexDirection: \'row\',\n    alignItems: \'center\',\n    height: 42,\n    paddingLeft: 20,\n    marginHorizontal: 8,'),
        'navItem must have compact height 42, paddingLeft 20, and marginHorizontal 8',
      );
      assert.ok(
        content.includes('const isProfileFocused =\n                  isFocused && isExpanded && focusedIndex === PROFILE_INDEX;'),
        'isProfileFocused must only highlight when both focused and expanded to prevent ghost focus rings',
      );
      assert.ok(
        !content.includes('rgba('),
        'TVSidebar styles must not use hardcoded rgba strings',
      );

      const tvScreenPath = path.resolve(process.cwd(), 'src/components/tv-screen.tsx');
      const tvScreenContent = fs.readFileSync(tvScreenPath, 'utf8');
      assert.ok(
        tvScreenContent.includes('SyncProfileSwitcherModal') &&
          tvScreenContent.includes('TvPairingModal') &&
          tvScreenContent.includes('SyncMasterLoginModal') &&
          tvScreenContent.includes('if (activeProfileModalRef.current)'),
        'TVScreen must wire SyncProfileSwitcherModal, TvPairingModal, SyncMasterLoginModal, and centralized Back dismissal',
      );
    });

    it('should verify TVSidebar icons are horizontally centered when closed with marginLeft: -10 and active route card only shows when expanded', () => {
      const content = fs.readFileSync(sidebarPath, 'utf8');

      // Centered at 36px (72 / 2) with marginHorizontal: 8, borderWidth: 2, paddingLeft: 20, width: 32, marginLeft: -10
      assert.ok(
        content.includes('iconContainer: {\n    width: 32,\n    marginLeft: -10,'),
        'iconContainer must specify marginLeft: -10 to achieve horizontal centering at 36px',
      );

      // navItemRouteActive must only be applied when expanded to avoid sticky highlighted card look when closed
      assert.ok(
        content.includes('isRouteActive && isExpanded && styles.navItemRouteActive'),
        'navItemRouteActive must only be applied when isExpanded is true',
      );

      // navItemFocused must only be applied when item is focused AND expanded to avoid focus ring on closed sidebar
      assert.ok(
        content.includes('isItemFocused && styles.navItemFocused') ||
          content.includes('isFocused && isExpanded && styles.navItemFocused'),
        'navItemFocused must only be applied when both focused and expanded to prevent ghost focus rings',
      );

      // handleItemSelect should dispatch key right to return focus to page content when re-selecting active route
      assert.ok(
        content.includes("eventType: 'right'") && content.includes("'ArrowRight'"),
        'handleItemSelect must dispatch right key to forward spatial focus back to page content',
      );

      // TVFocusable imperative autoFocus test
      const focusablePath = path.resolve(process.cwd(), 'src/components/tv-focusable.tsx');
      assert.ok(fs.existsSync(focusablePath), 'tv-focusable.tsx must exist');
      const focusableContent = fs.readFileSync(focusablePath, 'utf8');

      assert.ok(
        focusableContent.includes('nodeRef.current?.focus()'),
        'TVFocusable must imperatively call focus() on mount when autoFocus is true to reclaim focus from TVSidebar',
      );

      // HomeScreen loading state must provide autoFocus on partial ContinueWatchingRow or HomeLoadingStatusBar so TVSidebar Home button is never focused on boot
      const homePath = path.resolve(process.cwd(), 'src/screens/home/index.tsx');
      assert.ok(fs.existsSync(homePath), 'home/index.tsx must exist');
      const homeContent = fs.readFileSync(homePath, 'utf8');
      assert.ok(
        homeContent.includes('if (showLoadingSkeleton)') &&
          homeContent.includes('autoFocusActions={continueWatching.length === 0}') &&
          homeContent.includes('autoFocusFirst'),
        'HomeScreen must guard loading state with autoFocus on ContinueWatchingRow or HomeLoadingStatusBar to prevent focus trap on TVSidebar',
      );
    });
  });
});
