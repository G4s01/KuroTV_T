import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

// Core player utility & algorithm functions mirroring src/screens/player/index.tsx
function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  if (h > 0) {
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }
  return `${pad(m)}:${pad(s)}`;
}

function computeSeekTarget(currentTime: number, delta: number, duration: number): number {
  return Math.max(0, Math.min(duration, currentTime + delta));
}

function computeDisplayTime(currentTime: number, seekAccumulator: number, duration: number): {
  displayTime: number;
  displayRemaining: number;
  progressPercent: number;
} {
  const displayTime = Math.max(0, Math.min(duration, currentTime + seekAccumulator));
  const displayRemaining = duration > 0 ? Math.max(0, duration - displayTime) : 0;
  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0;
  return { displayTime, displayRemaining, progressPercent };
}

function shouldShowSmartEndingBanner(params: {
  endingThreshold: number;
  duration: number;
  currentTime: number;
  seekAccumulator: number;
  hasNextEpisode: boolean;
  endingBannerDismissed: boolean;
  activeOverlay: 'none' | 'episodesDrawer' | 'quickControls';
  hasError: boolean;
  autoCountdown: number | null;
}): boolean {
  const { displayRemaining } = computeDisplayTime(params.currentTime, params.seekAccumulator, params.duration);
  const effectiveThreshold = Math.min(params.endingThreshold, params.duration * 0.35);

  return (
    params.endingThreshold > 0 &&
    params.duration > 45 &&
    displayRemaining <= effectiveThreshold &&
    displayRemaining > 3 &&
    params.hasNextEpisode &&
    !params.endingBannerDismissed &&
    params.activeOverlay === 'none' &&
    !params.hasError &&
    params.autoCountdown === null
  );
}

function shouldAutoResume(params: {
  savedTime: number;
  isCompleted: boolean;
  duration: number;
  restart?: boolean;
}): { resume: boolean; targetTime: number } {
  if (params.restart) {
    return { resume: false, targetTime: 0 };
  }
  if (
    params.savedTime > 5 &&
    !params.isCompleted &&
    params.savedTime < params.duration - 15
  ) {
    return { resume: true, targetTime: params.savedTime };
  }
  return { resume: false, targetTime: 0 };
}

export interface PlayerNavState {
  osdVisible: boolean;
  activeOverlay: 'none' | 'episodesDrawer' | 'quickControls';
}

export function transitionPlayerKey(
  state: PlayerNavState,
  key: 'down' | 'up' | 'back',
): PlayerNavState {
  if (key === 'back') {
    if (state.activeOverlay !== 'none') {
      return { ...state, activeOverlay: 'none' };
    }
    if (state.osdVisible) {
      return { ...state, osdVisible: false };
    }
    return state;
  }

  if (state.activeOverlay === 'episodesDrawer') {
    if (key === 'up') {
      return { activeOverlay: 'none', osdVisible: true };
    }
    return state;
  }

  if (state.activeOverlay === 'quickControls') {
    if (key === 'down') {
      return { activeOverlay: 'none', osdVisible: false };
    }
    return state;
  }

  if (!state.osdVisible) {
    if (key === 'down') {
      return { ...state, osdVisible: true };
    }
    if (key === 'up') {
      return { ...state, activeOverlay: 'quickControls', osdVisible: true };
    }
    return state;
  }

  // state.osdVisible === true
  if (key === 'down') {
    return { ...state, activeOverlay: 'episodesDrawer' };
  }
  if (key === 'up') {
    return { ...state, osdVisible: false };
  }

  return state;
}

const readPlayerContent = () => {
  const dir = path.resolve(process.cwd(), 'src/screens/player');
  const files = [
    'index.tsx',
    'player.styles.ts',
    'components/PlayerOSDControls.tsx',
    'components/PlayerEpisodesDrawer.tsx',
    'components/PlayerQuickControls.tsx',
    'components/PlayerEndingModal.tsx',
    'components/PlayerErrorOverlay.tsx',
  ];
  return files
    .filter((f) => fs.existsSync(path.resolve(dir, f)))
    .map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8'))
    .join('\n');
};

const readDetailContent = () => {
  const dir = path.resolve(process.cwd(), 'src/screens/detail');
  const files = [
    'components/DetailHeroPanel.tsx',
    'components/DetailEpisodesGrid.tsx',
    'components/DetailEpisodeCard.tsx',
    'index.tsx',
    'detail.styles.ts',
  ];
  return files
    .filter((f) => fs.existsSync(path.resolve(dir, f)))
    .map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8'))
    .join('\n');
};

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
  return files
    .filter((f) => fs.existsSync(path.resolve(dir, f)))
    .map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8'))
    .join('\n');
};

describe('Player Core Algorithms & Edge Cases', () => {
  describe('formatTime', () => {
    it('should format mm:ss correctly', () => {
      assert.strictEqual(formatTime(0), '00:00');
      assert.strictEqual(formatTime(65), '01:05');
      assert.strictEqual(formatTime(1440), '24:00');
    });

    it('should format hh:mm:ss for videos longer than 1 hour', () => {
      assert.strictEqual(formatTime(3600), '01:00:00');
      assert.strictEqual(formatTime(3665), '01:01:05');
      assert.strictEqual(formatTime(7200), '02:00:00');
    });

    it('should handle negative, NaN, or boundary seconds gracefully', () => {
      assert.strictEqual(formatTime(-10), '00:00');
      assert.strictEqual(formatTime(NaN), '00:00');
    });
  });

  describe('Real-time Seek Accumulator & Display Time', () => {
    it('should accumulate seek steps and update display time in real time', () => {
      const duration = 1440; // 24m
      let currentTime = 500;
      let accumulator = 0;

      // Click right twice (+20s)
      accumulator += 10;
      accumulator += 10;
      const step1 = computeDisplayTime(currentTime, accumulator, duration);
      assert.strictEqual(step1.displayTime, 520);
      assert.strictEqual(step1.displayRemaining, 920);

      // Click left once (-10s) -> net +10s
      accumulator -= 10;
      const step2 = computeDisplayTime(currentTime, accumulator, duration);
      assert.strictEqual(step2.displayTime, 510);
      assert.strictEqual(step2.displayRemaining, 930);
    });

    it('should clamp seek within [0, duration] boundaries', () => {
      const duration = 1200;
      // Seek backwards past start
      const backward = computeSeekTarget(15, -30, duration);
      assert.strictEqual(backward, 0);

      // Seek forward past duration
      const forward = computeSeekTarget(1180, 50, duration);
      assert.strictEqual(forward, 1200);
    });
  });

  describe('Smart Ending Banner Intelligence', () => {
    it('should show banner during the last 90 seconds of a standard 24-minute anime', () => {
      const show = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1360, // 80s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });

      assert.strictEqual(show, true);
    });

    it('should NOT show banner when more than threshold seconds remain', () => {
      const show = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1200, // 240s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });

      assert.strictEqual(show, false);
    });

    it('should cap ending threshold proportionally on anime shorts to prevent premature triggering', () => {
      // 3-minute anime short (180s): 35% cap is 63 seconds
      const duration = 180;

      // At 75s remaining, 90s would trigger without cap, but with 35% cap (63s) it should NOT trigger
      const at75sRemaining = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration,
        currentTime: 105, // 75s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });
      assert.strictEqual(at75sRemaining, false);

      // At 50s remaining (< 63s), it should trigger correctly
      const at50sRemaining = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration,
        currentTime: 130, // 50s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });
      assert.strictEqual(at50sRemaining, true);
    });

    it('should suppress banner when endingThreshold is 0 (Solo a fine video)', () => {
      const show = shouldShowSmartEndingBanner({
        endingThreshold: 0,
        duration: 1440,
        currentTime: 1400, // 40s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });

      assert.strictEqual(show, false);
    });

    it('should suppress banner in the final 3 seconds to transition to countdown modal', () => {
      const show = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1438, // 2s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });

      assert.strictEqual(show, false);
    });

    it('should suppress banner when dismissed by user for post-credits scenes', () => {
      const show = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1380, // 60s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: true, // User clicked "Rimani qui"
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });

      assert.strictEqual(show, false);
    });

    it('should suppress banner when another overlay is active or error occurred', () => {
      const withDrawer = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1380,
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'episodesDrawer',
        hasError: false,
        autoCountdown: null,
      });
      assert.strictEqual(withDrawer, false);

      const withError = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1380,
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: true,
        autoCountdown: null,
      });
      assert.strictEqual(withError, false);
    });
  });

  describe('Auto-Resume Transparent Logic', () => {
    it('should resume from saved position when valid and uncompleted', () => {
      const res = shouldAutoResume({
        savedTime: 650,
        isCompleted: false,
        duration: 1440,
      });
      assert.strictEqual(res.resume, true);
      assert.strictEqual(res.targetTime, 650);
    });

    it('should NOT resume if episode is marked completed (>90%)', () => {
      const res = shouldAutoResume({
        savedTime: 1350,
        isCompleted: true,
        duration: 1440,
      });
      assert.strictEqual(res.resume, false);
      assert.strictEqual(res.targetTime, 0);
    });

    it('should NOT resume if saved time is 5 seconds or less (start of video)', () => {
      const res = shouldAutoResume({
        savedTime: 4,
        isCompleted: false,
        duration: 1440,
      });
      assert.strictEqual(res.resume, false);
      assert.strictEqual(res.targetTime, 0);
    });

    it('should NOT resume if saved time is within 15 seconds of video end', () => {
      const res = shouldAutoResume({
        savedTime: 1430, // 10s from 1440s
        isCompleted: false,
        duration: 1440,
      });
      assert.strictEqual(res.resume, false);
      assert.strictEqual(res.targetTime, 0);
    });

    it('should bypass auto-resume when restart parameter is true', () => {
      const res = shouldAutoResume({
        savedTime: 650,
        isCompleted: false,
        duration: 1440,
        restart: true,
      });
      assert.strictEqual(res.resume, false);
      assert.strictEqual(res.targetTime, 0);
    });
  });

  describe('Two-Step D-Pad DOWN & OSD State Machine Transitions', () => {
    it('should show timeline on first D-Pad DOWN from clean playback', () => {
      const initial: PlayerNavState = { osdVisible: false, activeOverlay: 'none' };
      const next = transitionPlayerKey(initial, 'down');
      assert.strictEqual(next.osdVisible, true);
      assert.strictEqual(next.activeOverlay, 'none');
    });

    it('should open episodes drawer on second D-Pad DOWN when timeline is already visible', () => {
      const timelineVisible: PlayerNavState = { osdVisible: true, activeOverlay: 'none' };
      const next = transitionPlayerKey(timelineVisible, 'down');
      assert.strictEqual(next.activeOverlay, 'episodesDrawer');
      assert.strictEqual(next.osdVisible, true);
    });

    it('should close episodes drawer and return to timeline on D-Pad UP', () => {
      const drawerOpen: PlayerNavState = { osdVisible: true, activeOverlay: 'episodesDrawer' };
      const next = transitionPlayerKey(drawerOpen, 'up');
      assert.strictEqual(next.activeOverlay, 'none');
      assert.strictEqual(next.osdVisible, true);
    });

    it('should close timeline and return to clean playback on D-Pad UP from timeline', () => {
      const timelineVisible: PlayerNavState = { osdVisible: true, activeOverlay: 'none' };
      const next = transitionPlayerKey(timelineVisible, 'up');
      assert.strictEqual(next.osdVisible, false);
      assert.strictEqual(next.activeOverlay, 'none');
    });

    it('should close timeline on BACK button before exiting player', () => {
      const timelineVisible: PlayerNavState = { osdVisible: true, activeOverlay: 'none' };
      const next = transitionPlayerKey(timelineVisible, 'back');
      assert.strictEqual(next.osdVisible, false);
      assert.strictEqual(next.activeOverlay, 'none');
    });

    it('should close drawer on BACK button returning to clean playback', () => {
      const drawerOpen: PlayerNavState = { osdVisible: true, activeOverlay: 'episodesDrawer' };
      const next = transitionPlayerKey(drawerOpen, 'back');
      assert.strictEqual(next.activeOverlay, 'none');
    });
  });

  describe('Player Remote Key & TVScreen Delegation Architectural Contracts', () => {
    const playerFilePath = path.resolve(process.cwd(), 'src/screens/player/index.tsx');

    it('should start with clean playback (osdVisible initially false)', () => {
      const content = fs.readFileSync(playerFilePath, 'utf8');
      assert.ok(
        content.includes('const [osdVisible, setOsdVisible] = useState<boolean>(false);'),
        'osdVisible must be initialized to false so video starts cleanly',
      );
    });

    it('should delegate hardware and web back key handling exclusively to TVScreen onBack without duplicate listeners', () => {
      const content = fs.readFileSync(playerFilePath, 'utf8');
      assert.ok(
        content.includes('<TVScreen onBack={handleBackAction}'),
        'Player must delegate back key handling to TVScreen onBack',
      );
      assert.ok(
        !content.includes("eventType === 'back'"),
        'handleRemoteKeyEvent must not listen to back key to avoid duplicate invocations with TVScreen BackHandler',
      );
    });

    it('should provide web / desktop emulator keyboard listener for D-pad navigation', () => {
      const content = fs.readFileSync(playerFilePath, 'utf8');
      assert.ok(
        content.includes("Platform.OS === 'web'") &&
          content.includes("e.code === 'ArrowDown'") &&
          content.includes("window.addEventListener('keydown', handleKeyDown)"),
        'Player must support PC / web emulator keyboard events for ArrowDown/Up/Left/Right and Space',
      );
    });
  });

  describe('Detail Screen Showcase & Action Buttons Contracts (src/screens/detail/index.tsx)', () => {
    it('should render icon-only back button without "Torna Indietro" text in showcase header', () => {
      const content = readDetailContent();
      const leftPanelStart = content.indexOf('styles.leftPanel');
      const panelScrollStart = content.indexOf('styles.panelScrollView');
      const headerSection = content.substring(leftPanelStart, panelScrollStart);

      assert.ok(headerSection.includes('<ArrowLeft'), 'Back button must use ArrowLeft icon');
      assert.ok(
        !headerSection.includes('Torna Indietro'),
        'Back button in showcase header must not contain "Torna Indietro" text',
      );
    });

    it('should trigger scroll-to-top when Back button is focused', () => {
      const content = readDetailContent();
      assert.ok(
        content.includes('leftScrollRef.current.scrollTo({ y: 0, animated: true })') ||
        content.includes('scrollRef.current.scrollTo({ y: 0, animated: true })'),
        'Back button onFocus must scroll showcase back to y: 0',
      );
    });

    it('should place TRAILER, PLAY/RESUME, RESTART, and PREFERITO in vertical column next to cover', () => {
      const content = readDetailContent();
      const colStart = content.indexOf('styles.posterActionsColumn');
      const titleStart = content.indexOf('styles.mainTitle');
      assert.ok(colStart !== -1 && titleStart !== -1, 'posterActionsColumn must appear before mainTitle');
      const actionSection = content.substring(colStart, titleStart);

      assert.ok(actionSection.includes('<YoutubeLogo'), 'Action column must contain YoutubeLogo icon');
      assert.ok(actionSection.includes('<Play'), 'Action column must contain Play icon');
      assert.ok(actionSection.includes('<ArrowCounterClockwise'), 'Action column must contain ArrowCounterClockwise restart icon');
      assert.ok(actionSection.includes('<Heart'), 'Action column must contain Heart icon');

      const trailerIdx = actionSection.indexOf('<YoutubeLogo');
      const playIdx = actionSection.indexOf('<Play');
      const restartIdx = actionSection.indexOf('<ArrowCounterClockwise');
      const heartIdx = actionSection.indexOf('<Heart');
      assert.ok(
        trailerIdx < playIdx && playIdx < restartIdx && restartIdx < heartIdx,
        'Column buttons must be ordered: TRAILER -> PLAY/RESUME -> RESTART -> PREFERITO',
      );
    });

    it('should eliminate elevation on posterContainer and set overflow hidden to prevent Android clipping glitches', () => {
      const content = readDetailContent();
      const posterContainerMatch = content.match(/posterContainer:\s*\{[\s\S]*?\}/);
      assert.ok(posterContainerMatch, 'Should find posterContainer style definition');
      assert.ok(
        !posterContainerMatch[0].includes('elevation:'),
        'posterContainer must not use elevation to prevent Android RenderNode clipping leaks',
      );

      const leftPanelMatch = content.match(/leftPanel:\s*\{[\s\S]*?\}/);
      assert.ok(leftPanelMatch, 'Should find leftPanel style definition');
      assert.ok(
        leftPanelMatch[0].includes('overflow: "hidden"') || leftPanelMatch[0].includes("overflow: 'hidden'"),
        'leftPanel must have overflow: hidden to prevent poster from bleeding into header',
      );
    });

    it('should set autoFocus on Cover/Back by default and not on Riproduci button', () => {
      const content = readDetailContent();
      const leftPanelStart = content.indexOf('styles.leftPanel');
      const colStart = content.indexOf('styles.posterActionsColumn');
      const headerSection = content.substring(leftPanelStart, colStart);

      assert.ok(
        headerSection.includes('autoFocus'),
        'Cover/Back in leftPanel must have autoFocus attribute to prevent lost focus on entry',
      );

      // Verify action column buttons do not steal autoFocus
      const titleStart = content.indexOf('styles.mainTitle');
      const actionSection = content.substring(colStart, titleStart);
      assert.ok(
        !actionSection.includes('autoFocus'),
        'Action buttons (Trailer/Play/Restart/Favorite) must not have autoFocus',
      );
    });

    it('should provide expandable synopsis block with toggle button for full plot reading', () => {
      const content = readDetailContent();

      // Verify state exists
      assert.ok(
        content.includes('isSynopsisExpanded'),
        'DetailScreen must maintain isSynopsisExpanded state',
      );

      // Verify toggle button labels
      assert.ok(
        content.includes('Leggi tutta la trama') && content.includes('Mostra meno'),
        'DetailScreen must offer "Leggi tutta la trama" and "Mostra meno" labels',
      );

      // Verify dynamic numberOfLines
      assert.ok(
        content.includes('numberOfLines={isSynopsisExpanded ? undefined : 5}'),
        'Synopsis text must switch between 5 lines and unlimited lines based on isSynopsisExpanded',
      );
    });
  });

  describe('Player Episodes Drawer Minimal Close Button & Up Affordance', () => {
    it('should render minimal icon-only close button with ArrowUp in episodes drawer', () => {
      const content = readPlayerContent();
      const drawerHeaderStart = content.indexOf('styles.drawerHeader');
      const drawerScrollStart = content.indexOf('styles.drawerScrollView');
      const drawerHeaderSection = content.substring(drawerHeaderStart, drawerScrollStart);

      assert.ok(
        drawerHeaderSection.includes('styles.drawerCloseIconBtn'),
        'Drawer header must use minimal styles.drawerCloseIconBtn',
      );
      assert.ok(
        drawerHeaderSection.includes('<ArrowUp'),
        'Drawer header close button must use ArrowUp icon pointing upward to video player',
      );
      assert.ok(
        !drawerHeaderSection.includes('Chiudi'),
        'Drawer header close button must be icon-only without "Chiudi" text',
      );
    });
  });

  describe('Player Timeline Down Arrow & Title Single-Line Scaling', () => {
    it('should render ArrowDown button in bottomControlsRight to open episodes drawer', () => {
      const content = readPlayerContent();
      const rightControlsStart = content.indexOf('styles.bottomControlsRight');
      const hintsStart = content.indexOf('styles.dpadHintsRow');
      const rightSection = content.substring(rightControlsStart, hintsStart);

      assert.ok(
        rightSection.includes('<ArrowDown'),
        'bottomControlsRight must render ArrowDown button',
      );
      assert.ok(
        rightSection.includes("setActiveOverlay('episodesDrawer')"),
        'ArrowDown button must open episodesDrawer overlay on select',
      );
    });

    it('should keep title in single line with adjustsFontSizeToFit and minimumFontScale 0.5', () => {
      const content = readPlayerContent();
      const titlesBoxStart = content.indexOf('styles.titlesBox');
      const timelineStart = content.indexOf('styles.timelineRow');
      const titleSection = content.substring(titlesBoxStart, timelineStart);

      assert.ok(
        titleSection.includes('numberOfLines={1}'),
        'Title must strictly enforce single line with numberOfLines={1}',
      );
      assert.ok(
        titleSection.includes('adjustsFontSizeToFit'),
        'Title must enable adjustsFontSizeToFit to prevent clipping on long titles',
      );
      assert.ok(
        titleSection.includes('minimumFontScale={0.5}'),
        'Title must allow scaling down to 50% so even 90+ character titles fit without truncation',
      );
      assert.ok(
        titleSection.includes('{displayAnimeTitle}'),
        'Header must use displayAnimeTitle with instant fallback before detail fetch finishes',
      );
    });
  });

  describe('Search Screen Responsive Grid Calculation', () => {
    const searchFilePath = path.resolve(process.cwd(), 'src/screens/search/index.tsx');

    it('should calculate responsive card dimensions and 2D row chunking', () => {
      const content = readSearchContent();

      assert.ok(
        content.includes('availableGridWidth'),
        'Search must calculate availableGridWidth dynamically from useWindowDimensions',
      );
      assert.ok(
        content.includes('chunkSearchRows(items, numColumns)'),
        'Search must chunk results dynamically by numColumns for 2D spatial navigation',
      );
      assert.ok(
        content.includes('Math.round(cardWidth * 1.48)'),
        'Search must preserve 1:1.48 poster aspect ratio',
      );
      assert.ok(
        !content.includes('Math.min(300, computed)'),
        'Search must not artificially cap cardWidth at 300 when space is available',
      );
    });

    it('should include anime special characters row in KEYBOARD_ROWS', () => {
      const content = readSearchContent();
      assert.ok(
        content.includes("['-', ':', \"'\", '!', '.', '/']"),
        'Virtual keyboard must include common anime special characters [-, :, \', !, ., /]',
      );
    });

    it('should support direct hardware keyboard typing via onHWKeyEvent and keydown', () => {
      const content = readSearchContent();

      assert.ok(
        content.includes("DeviceEventEmitter.addListener('onHWKeyEvent'"),
        'SearchScreen must listen to onHWKeyEvent on native devices',
      );
      assert.ok(
        content.includes("window.addEventListener('keydown'"),
        'SearchScreen must listen to keydown on web platform',
      );
      assert.ok(
        content.includes('navigationKeys') || content.includes('dpadOrMediaKeys') || content.includes('spatialOrMediaKeys'),
        'SearchScreen must guard navigation and media keys to preserve spatial navigation',
      );
      assert.ok(
        content.includes("eventType === 'delete'") || content.includes("eventType === 'backspace'"),
        'SearchScreen must support Backspace / Delete hardware keys',
      );
      assert.ok(
        content.includes("eventType === 'space'") || content.includes("e.code === 'Space'"),
        'SearchScreen must support Space key from hardware keyboards',
      );
      assert.ok(
        content.includes("e.key === 'Delete'"),
        'SearchScreen must support web Delete key alongside Backspace',
      );
      assert.ok(
        content.includes("'escape'") && content.includes("'tab'") && content.includes("'volumeUp'"),
        'SearchScreen must guard escape, tab, and volume keys against leaking into query',
      );
    });

    it('should satisfy keyboardColumn alignment math and card headroom', () => {
      const content = readSearchContent();

      // Key row width: 6 keys * 44px + 5 gaps * 8px = 304px
      // keyboardColumn width: 340px, paddingHorizontal: 14px -> available: 312px (>= 304px)
      assert.ok(
        content.includes('width: 340') && content.includes('paddingHorizontal: 14'),
        'keyboardColumn must use width: 340 and paddingHorizontal: 14 to match 304px keyboard row without horizontal overflow',
      );
      assert.ok(
        content.includes('minHeight: Math.ceil(cardHeight * 1.05 + 6)'),
        'cardWrapper must provide headroom for 1.05x focus scaling (itemHeight * 1.05 + 6px)',
      );
    });
  });

  describe('Player Title Scaling for Extreme Title Lengths', () => {
    it('should scale titleFontSize from 20px down to 14px for titles longer than 70 characters', () => {
      const content = readPlayerContent();

      assert.ok(
        content.includes('if (len > 70) return 14;') &&
          content.includes('return 20;'),
        'titleFontSize must scale from 20px down to 14px for titles > 70 characters to guarantee single-line fit on 960x540dp',
      );
      assert.ok(
        content.includes('ellipsizeMode="tail"'),
        'animeTitleText must specify ellipsizeMode="tail" to gracefully handle extreme titles',
      );
      assert.ok(
        !content.includes('rgba('),
        'Player screen modules must not contain hardcoded rgba literals',
      );
    });
  });

  describe('Detail Screen Episode Preview & 20-Batching Contracts', () => {
    it('should configure episode batching to 20 episodes per batch', () => {
      const content = readDetailContent();
      assert.ok(
        content.includes('chunkEpisodes(activeEpisodes, 20)'),
        'Detail screen must chunk episodes into batches of 20',
      );
    });

    it('should swap left panel with episodeShowcase on episode hover/focus', () => {
      const content = readDetailContent();
      assert.ok(
        content.includes('focusedEpisode ? ('),
        'Detail screen must conditionally render episodeShowcase when focusedEpisode is truthy',
      );
      assert.ok(
        content.includes('styles.episodeShowcase'),
        'Detail screen must define and use styles.episodeShowcase',
      );
      assert.ok(
        content.includes('styles.episodeThumbContainer'),
        'Detail screen must render enlarged episode thumbnail container',
      );
      assert.ok(
        content.includes('styles.episodeShowcaseTitle'),
        'Detail screen must render episodeShowcaseTitle',
      );
      assert.ok(
        content.includes('styles.episodeShowcaseSynopsis'),
        'Detail screen must render episodeShowcaseSynopsis',
      );
      assert.ok(
        content.includes('onEpisodeFocus') || content.includes('setFocusedEpisode(episode)'),
        'Detail screen episode cards must set focusedEpisode onFocus',
      );
      assert.ok(
        !content.includes('numberOfLines={4}'),
        'episodeShowcaseSynopsis must not clamp text with numberOfLines={4} to ensure full description',
      );
      assert.ok(
        content.includes('numberOfLines={1}'),
        'Detail screen episode showcase title must be strictly on a single line',
      );
    });

    it('should keep posterActionsColumn and externalLinksRow persistently mounted for left spatial navigation', () => {
      const content = readDetailContent();
      assert.ok(
        content.includes('style={styles.posterActionsColumn}') &&
          content.includes('style={styles.externalLinksRow}'),
        'DetailHeroPanel must keep posterActionsColumn and externalLinksRow mounted for LRUD navigation',
      );
      assert.ok(
        !content.includes('backgroundColor: "rgba(0, 0, 0, 0.75)"'),
        'DetailScreen must not use hardcoded rgba in episodeThumbCompletedBadge',
      );
    });
  });

  describe('Player Screen Episode Drawer Preview Showcase Contract', () => {
    it('should render drawerPreviewSection above carousel with thumbnail, title, and synopsis', () => {
      const content = readPlayerContent();
      assert.ok(
        content.includes('styles.drawerPreviewSection'),
        'Player drawer must define and use styles.drawerPreviewSection',
      );
      assert.ok(
        content.includes('styles.drawerPreviewThumbContainer'),
        'Player drawer must render thumbnail container',
      );
      assert.ok(
        content.includes('styles.drawerPreviewTitle'),
        'Player drawer must render episode preview title',
      );
      assert.ok(
        content.includes('styles.drawerPreviewSynopsis'),
        'Player drawer must render episode preview synopsis',
      );
      assert.ok(
        content.includes('setDrawerFocusedEpisode(ep)'),
        'Player drawer episode cards must update focused episode onFocus',
      );
    });

    it('should strictly gate drawer metadata querying and batch to max 20 episodes', () => {
      const content = readPlayerContent();
      assert.ok(
        content.includes("enabled: activeOverlay === 'episodesDrawer'"),
        'Player must only fetch Kitsu drawer metadata when drawer is active',
      );
      assert.ok(
        content.includes("if (activeOverlay !== 'episodesDrawer') return []"),
        'drawerEpisodeNumbers must return empty array when drawer is closed',
      );
      assert.ok(
        (content.includes('anchor - 4') && content.includes('anchor + 4')) ||
          content.includes('Math.floor((targetEpNumber - 1) / 20)'),
        'drawerEpisodeNumbers must compute sliding window for large catalogs',
      );
    });

    it('should prevent concentric double focus rings on drawer episode cards', () => {
      const content = readPlayerContent();
      assert.ok(
        content.includes('focusedStyle={styles.noOuterBorderFocused}'),
        'Player drawer TVFocusable must pass noOuterBorderFocused',
      );
      assert.ok(
        !content.includes("backgroundColor: 'rgba(0, 0, 0, 0.8)'"),
        'Player drawer must use theme token for watchedBadge',
      );
    });

    it('should wrap player error actions in horizontal SpatialNavigationView and wire robust handleRetry', () => {
      const content = readPlayerContent();
      assert.ok(
        content.includes('<SpatialNavigationView direction="vertical" style={styles.errorOverlay}>'),
        'Player error overlay must be wrapped in vertical SpatialNavigationView',
      );
      assert.ok(
        content.includes('<SpatialNavigationView direction="horizontal" style={styles.errorActionsRow}>'),
        'Player error actions must be wrapped in horizontal SpatialNavigationView for D-Pad Left/Right navigation',
      );
      assert.ok(
        content.includes('onSelect={handleRetry}'),
        'Player error retry button must invoke handleRetry',
      );
      assert.ok(
        content.includes('key={`video-player-${playerRetryKey}'),
        'Video component must be keyed with playerRetryKey to force native remount upon retry',
      );
      assert.ok(
        content.includes('invalidateQueries'),
        'Player handleRetry must invalidate animeQueryKeys.video cache to avoid serving stale/failed stream URLs',
      );
      assert.ok(
        content.includes('resolveBestStreamUrl(videoSource)'),
        'Player must resolve activeStreamUrl via resolveBestStreamUrl(videoSource)',
      );
      assert.ok(
        !content.includes('selectedQualityUrl') && !content.includes('getPreferredQuality'),
        'Player must not retain manual selectedQualityUrl or getPreferredQuality selection',
      );
      assert.ok(
        content.includes('activeStreamUrl && !isRetrying'),
        'Player must unmount video during retry to prevent premature crash loops',
      );
    });

    it('should render 16:9 thumbnail cards with gradient overlay and anime cover fallback in detail episode grid', () => {
      const content = readDetailContent();
      assert.ok(
        content.includes('backdropUrl ||') && content.includes('posterUrl ||'),
        'DetailScreen grid must fall back to anime backdropUrl or posterUrl when episode thumbnail is missing',
      );
      assert.ok(
        content.includes('minimumFontScale={0.4}'),
        'DetailScreen showcase title must support minimumFontScale={0.4} for long titles',
      );
      assert.ok(
        content.includes('styles.episodeCardFallback'),
        'DetailScreen must provide episodeCardFallback for episodes without thumbnails',
      );
      assert.ok(
        content.includes('styles.episodeCardGradient'),
        'DetailScreen must render linear gradient overlay for badge contrast',
      );
      assert.ok(
        content.includes('cardHeight'),
        'DetailScreen must dynamically compute cardHeight based on 16:9 ratio',
      );
    });
  });
});


