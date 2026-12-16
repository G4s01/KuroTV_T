import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  MOUSE_SCROLL_EVENT,
  MOUSE_BUTTON_EVENT,
  POINTER_DRAG_THRESHOLD_PX,
  MOUSE_WHEEL_STEP_PX,
  extractPointerButton,
  isPrimaryMouseClick,
  isSecondaryMouseClick,
  isMousePointerEvent,
  hasExceededDragThreshold,
  computeWheelDeltaPx,
  selectTargetScrollContainer,
  clampScrollTarget,
} from '../src/services';

const ROOT_DIR = process.cwd();
const readRel = (relPath: string): string =>
  fs.readFileSync(path.resolve(ROOT_DIR, relPath), 'utf8');

describe('Complete Mouse & Pointer Support (Phase 2)', () => {
  describe('1. Pure Pointer & Mouse Scroll Helpers (src/services/pointer)', () => {
    it('exports canonical event channel names and constants', () => {
      assert.strictEqual(MOUSE_SCROLL_EVENT, 'onMouseScrollEvent');
      assert.strictEqual(MOUSE_BUTTON_EVENT, 'onMouseButtonEvent');
      assert.strictEqual(POINTER_DRAG_THRESHOLD_PX, 12);
      assert.strictEqual(MOUSE_WHEEL_STEP_PX, 110);
    });

    it('detects primary, secondary, and mouse pointer types safely', () => {
      assert.strictEqual(extractPointerButton({ nativeEvent: { button: 0 } }), 0);
      assert.strictEqual(extractPointerButton({ nativeEvent: { button: 2 } }), 2);
      assert.strictEqual(extractPointerButton(null), 0);

      assert.strictEqual(isPrimaryMouseClick({ nativeEvent: { button: 0 } }), true);
      assert.strictEqual(isPrimaryMouseClick({ nativeEvent: { button: 2 } }), false);
      assert.strictEqual(isSecondaryMouseClick({ nativeEvent: { button: 2 } }), true);
      assert.strictEqual(isSecondaryMouseClick({ nativeEvent: { button: 0 } }), false);

      assert.strictEqual(isMousePointerEvent({ nativeEvent: { pointerType: 'mouse' } }), true);
      assert.strictEqual(isMousePointerEvent({ nativeEvent: { pointerType: 'touch' } }), false);
    });

    it('enforces the 12px drag threshold to prevent accidental click triggers', () => {
      assert.strictEqual(hasExceededDragThreshold(100, 100, 108, 106), false);
      assert.strictEqual(hasExceededDragThreshold(100, 100, 112, 100), false);
      assert.strictEqual(hasExceededDragThreshold(100, 100, 113, 100), true);
      assert.strictEqual(hasExceededDragThreshold(100, 100, 100, 120), true);
      assert.strictEqual(hasExceededDragThreshold(Number.NaN, 0, 10, 10), false);
    });

    it('converts vertical, horizontal, and Shift+wheel scroll deltas correctly', () => {
      // Android AXIS_VSCROLL > 0 means scroll UP (negative Y delta)
      assert.deepStrictEqual(computeWheelDeltaPx({ vScroll: 1, hScroll: 0 }), {
        axis: 'vertical',
        deltaPx: -MOUSE_WHEEL_STEP_PX,
      });
      assert.deepStrictEqual(computeWheelDeltaPx({ vScroll: -2, hScroll: 0 }), {
        axis: 'vertical',
        deltaPx: 2 * MOUSE_WHEEL_STEP_PX,
      });
      assert.deepStrictEqual(computeWheelDeltaPx({ vScroll: -1, hScroll: 0, shiftKey: true }), {
        axis: 'horizontal',
        deltaPx: MOUSE_WHEEL_STEP_PX,
      });
      assert.deepStrictEqual(computeWheelDeltaPx({ vScroll: 0, hScroll: 1 }), {
        axis: 'horizontal',
        deltaPx: MOUSE_WHEEL_STEP_PX,
      });
      assert.strictEqual(computeWheelDeltaPx({ vScroll: 0, hScroll: 0 }), null);
    });

    it('selects deepest hovered scroll container for axis and falls back to horizontal when no vertical is hovered', () => {
      const pageV = { id: 'page-v', horizontal: false, enabled: true };
      const rowH = { id: 'row-h', horizontal: true, enabled: true };
      const drawerH = { id: 'drawer-h', horizontal: true, enabled: true };

      // Vertical scroll over nested [pageV, rowH] picks pageV
      assert.strictEqual(selectTargetScrollContainer([pageV, rowH], 'vertical')?.id, 'page-v');
      // Shift+wheel / horizontal scroll picks deepest horizontal container
      assert.strictEqual(selectTargetScrollContainer([pageV, rowH], 'horizontal')?.id, 'row-h');
      // Vertical scroll over purely horizontal overlay (PlayerEpisodesDrawer) falls back to drawerH
      assert.strictEqual(selectTargetScrollContainer([drawerH], 'vertical')?.id, 'drawer-h');
      // Disabled containers are ignored
      assert.strictEqual(
        selectTargetScrollContainer([{ id: 'disabled', horizontal: true, enabled: false }], 'horizontal'),
        null,
      );
    });

    it('clamps scroll targets cleanly between 0 and maxScroll', () => {
      assert.strictEqual(clampScrollTarget(-40, 500), 0);
      assert.strictEqual(clampScrollTarget(220, 500), 220);
      assert.strictEqual(clampScrollTarget(680, 500), 500);
      assert.strictEqual(clampScrollTarget(150, null), 150);
    });
  });

  describe('2. Native Android & Config Plugin Pointer Contracts', () => {
    it('enables ReactFeatureFlags.dispatchPointerEvents in withTVOrientation.js and MainApplication.kt', () => {
      const pluginSrc = readRel('plugins/withTVOrientation.js');
      const mainAppSrc = readRel('android/app/src/main/java/com/kurotv/app/MainApplication.kt');

      for (const src of [pluginSrc, mainAppSrc]) {
        assert.match(src, /ReactFeatureFlags\.dispatchPointerEvents\s*=\s*true/);
        const flagIdx = src.indexOf('ReactFeatureFlags.dispatchPointerEvents = true');
        const loadIdx = src.indexOf('loadReactNative(this)');
        assert.ok(flagIdx !== -1 && loadIdx !== -1 && flagIdx < loadIdx);
      }
    });

    it('forwards ACTION_SCROLL and mouse BUTTON_BACK in MainActivity.kt synced with plugin', () => {
      const pluginSrc = readRel('plugins/withTVOrientation.js');
      const mainActivitySrc = readRel('android/app/src/main/java/com/kurotv/app/MainActivity.kt');

      for (const src of [pluginSrc, mainActivitySrc]) {
        assert.match(src, /override fun dispatchGenericMotionEvent\(/);
        assert.match(src, /MotionEvent\.ACTION_SCROLL/);
        assert.match(src, /MotionEvent\.BUTTON_BACK/);
        assert.match(src, /emitMouseScrollEvent/);
        assert.match(src, /emitMouseButtonEvent/);
      }
    });
  });

  describe('3. UI Components & Spatial Scroll Containers Contracts', () => {
    it('keeps BackHandler centralized exclusively in TVScreen while adding pointer/mouse-back handlers', () => {
      const screenSrc = readRel('src/components/tv-screen.tsx');
      const focusableSrc = readRel('src/components/tv-focusable.tsx');

      assert.match(screenSrc, /MOUSE_BUTTON_EVENT/);
      assert.match(screenSrc, /onPointerMoveCapture/);
      assert.match(screenSrc, /isSecondaryMouseClick/);

      assert.match(focusableSrc, /usePointerDevice/);
      assert.match(focusableSrc, /onPointerEnter/);
      assert.match(focusableSrc, /onPointerDown/);
      assert.match(focusableSrc, /hasExceededDragThreshold/);
      assert.match(focusableSrc, /onLongSelect/);
    });

    it('updates TVSidebar for non-snapping hover focus, expand/collapse hover, and scroll wheel', () => {
      const sidebarSrc = readRel('src/components/tv-sidebar.tsx');
      assert.match(sidebarSrc, /deviceTypeRef\.current === 'remoteKeys'/);
      assert.match(sidebarSrc, /useMouseWheelScroll/);
      assert.match(sidebarSrc, /onPointerLeave/);
      assert.match(sidebarSrc, /isPointerHovering/);
    });

    it('enforces pointer-only hover arrows and Unistyles tokens in TVMouseScrollArea', () => {
      const areaSrc = readRel('src/components/tv-mouse-scroll-area.tsx');
      assert.match(areaSrc, /deviceType === 'remotePointer'/);
      assert.match(areaSrc, /CaretLeft/);
      assert.match(areaSrc, /CaretRight/);
      assert.doesNotMatch(areaSrc, /#[0-9a-fA-F]{3,8}\b/);
      assert.doesNotMatch(areaSrc, /rgba\s*\(/);
    });

    it('wraps every SpatialNavigationScrollView in TVMouseScrollArea across screens while preserving JSX tag', () => {
      const files = [
        'src/screens/home/index.tsx',
        'src/screens/home/components/HomeCarouselRow.tsx',
        'src/screens/home/components/HomeContinueWatchingRow.tsx',
        'src/screens/home/components/HomeHero.tsx',
        'src/screens/detail/components/DetailHeroPanel.tsx',
        'src/screens/detail/components/DetailEpisodesGrid.tsx',
        'src/screens/search/index.tsx',
        'src/screens/search/components/SearchResultsGrid.tsx',
        'src/screens/search/components/SearchSuggestions.tsx',
        'src/screens/search/components/SearchVoiceAlternatives.tsx',
        'src/screens/schedule/index.tsx',
        'src/screens/schedule/components/ScheduleDaysStrip.tsx',
        'src/screens/upcoming/index.tsx',
        'src/screens/favorites/index.tsx',
        'src/screens/history/index.tsx',
        'src/screens/mal/components/MalAnimeGrid.tsx',
        'src/screens/settings/index.tsx',
        'src/screens/settings/components/SettingsSubPageShell.tsx',
        'src/screens/settings/components/KuroSyncProfileStrip.tsx',
        'src/screens/player/components/PlayerEpisodesDrawer.tsx',
      ];
      for (const file of files) {
        const src = readRel(file);
        assert.match(src, /TVMouseScrollArea/, `${file} must import/use TVMouseScrollArea`);
        assert.match(src, /<SpatialNavigationScrollView/, `${file} must preserve literal <SpatialNavigationScrollView`);
      }
    });

    it('enables player surface click, timeline seek, card hover/click, and drawer/quick-controls close without violating existing invariants', () => {
      const playerSrc = readRel('src/screens/player/index.tsx');
      const osdSrc = readRel('src/screens/player/components/PlayerOSDControls.tsx');
      const epCardSrc = readRel('src/screens/player/components/PlayerEpisodeCard.tsx');
      const drawerSrc = readRel('src/screens/player/components/PlayerEpisodesDrawer.tsx');
      const quickSrc = readRel('src/screens/player/components/PlayerQuickControls.tsx');

      assert.match(playerSrc, /handleDirectSeekToTime/);
      assert.match(playerSrc, /handleUserPointerActivity/);
      assert.match(osdSrc, /onSeekToTime/);
      assert.match(osdSrc, /timelineTrackHitArea/);
      assert.match(epCardSrc, /onPointerEnter/);
      assert.match(epCardSrc, /onClick/);
      assert.match(drawerSrc, /drawerCloseIconBtn/);
      assert.match(drawerSrc, /Pressable/);
      assert.match(quickSrc, /PREMI GIÙ PER CHIUDERE/);
      assert.match(quickSrc, /onPress=\{onClose\}/);
    });
  });
});
