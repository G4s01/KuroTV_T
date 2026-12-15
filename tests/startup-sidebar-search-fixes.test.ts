import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Startup Loading, Sidebar Active Route & Manual Search Bar Fixes', () => {
  const sidebarPath = path.resolve(process.cwd(), 'src/components/tv-sidebar.tsx');
  const homeIndexPath = path.resolve(process.cwd(), 'src/screens/home/index.tsx');
  const homeStylesPath = path.resolve(process.cwd(), 'src/screens/home/home.styles.ts');
  const searchIndexPath = path.resolve(process.cwd(), 'src/screens/search/index.tsx');
  const keyboardPath = path.resolve(process.cwd(), 'src/screens/search/components/SearchVirtualKeyboard.tsx');
  const searchStylesPath = path.resolve(process.cwd(), 'src/screens/search/search.styles.ts');
  const suggestionsPath = path.resolve(process.cwd(), 'src/screens/search/components/SearchSuggestions.tsx');

  describe('1. TVSidebar Active Route Matching & Transient Focus Flash Prevention', () => {
    it('should verify tv-sidebar.tsx exists and uses cleanPath and index === activeIndex for active status', () => {
      assert.ok(fs.existsSync(sidebarPath), 'tv-sidebar.tsx must exist');
      const content = fs.readFileSync(sidebarPath, 'utf8');

      // Verify cleanPath normalization
      assert.ok(
        content.includes("const cleanPath = (pathname || '').replace(/\\/$/, '') || '/';"),
        'TVSidebar must normalize pathname removing trailing slashes',
      );

      // Verify strict route matching
      assert.ok(
        content.includes("cleanPath === '/' || cleanPath === '/index'"),
        'Home route must match / or /index only',
      );
      assert.ok(
        content.includes("cleanPath === item.route || cleanPath.startsWith(item.route + '/')"),
        'Subroutes must match item.route exactly or with sub-path prefix',
      );

      // Verify single source of truth for active route
      assert.ok(
        content.includes('const isRouteActive = index === activeIndex;'),
        'Only the item whose index matches activeIndex may be marked isRouteActive',
      );
    });

    it('should verify route matching algorithm strictly isolates Home from other routes', () => {
      const SIDEBAR_ITEMS = [
        { key: 'home', label: 'Home', route: '/' },
        { key: 'search', label: 'Cerca', route: '/search' },
        { key: 'favorites', label: 'Preferiti', route: '/favorites' },
        { key: 'history', label: 'Cronologia', route: '/history' },
        { key: 'settings', label: 'Impostazioni', route: '/settings' },
      ];

      const getActiveIndex = (pathname: string | undefined) => {
        const cleanPath = (pathname || '').replace(/\/$/, '') || '/';
        const idx = SIDEBAR_ITEMS.findIndex((item) => {
          if (item.route === '/') {
            return cleanPath === '/' || cleanPath === '/index';
          }
          return cleanPath === item.route || cleanPath.startsWith(item.route + '/');
        });
        return idx >= 0 ? idx : 0;
      };

      // Test routes
      assert.strictEqual(getActiveIndex('/'), 0, 'Root path must activate Home (0)');
      assert.strictEqual(getActiveIndex('/index'), 0, '/index must activate Home (0)');
      assert.strictEqual(getActiveIndex(''), 0, 'Empty path defaults to Home (0)');
      assert.strictEqual(getActiveIndex(undefined), 0, 'Undefined path defaults to Home (0)');

      assert.strictEqual(getActiveIndex('/search'), 1, '/search must activate Search (1)');
      assert.strictEqual(getActiveIndex('/search/'), 1, '/search/ must activate Search (1)');
      assert.strictEqual(getActiveIndex('/favorites'), 2, '/favorites must activate Favorites (2)');
      assert.strictEqual(getActiveIndex('/favorites/'), 2, '/favorites/ must activate Favorites (2)');
      assert.strictEqual(getActiveIndex('/history'), 3, '/history must activate History (3)');
      assert.strictEqual(getActiveIndex('/history/'), 3, '/history/ must activate History (3)');
      assert.strictEqual(getActiveIndex('/settings'), 4, '/settings must activate Settings (4)');
      assert.strictEqual(getActiveIndex('/settings/'), 4, '/settings/ must activate Settings (4)');

      // Verify that when on non-home, Home index (0) is NEVER active
      const nonHomeRoutes = ['/search', '/favorites', '/history', '/settings'];
      for (const route of nonHomeRoutes) {
        const activeIdx = getActiveIndex(route);
        assert.notStrictEqual(activeIdx, 0, `When on ${route}, activeIndex must NOT be 0 (Home)`);
        assert.strictEqual(0 === activeIdx, false, `When on ${route}, Home isRouteActive must be false`);
      }
    });

    it('should verify focusTimeoutRef debounces sidebar expansion on transient focus to prevent boot/unmount flash', () => {
      const content = fs.readFileSync(sidebarPath, 'utf8');

      assert.ok(
        content.includes('const focusTimeoutRef = useRef<NodeJS.Timeout | null>(null);'),
        'TVSidebar must define focusTimeoutRef to track opening delay',
      );
      assert.ok(
        content.includes('if (focusedIndex === null) {') &&
          content.includes('focusTimeoutRef.current = setTimeout(() => {') &&
          content.includes('setFocusedIndex(index);'),
        'handleItemFocus must delay setFocusedIndex when expanding from collapsed state',
      );
      assert.ok(
        content.includes('handleItemBlur') &&
          content.includes('if (focusTimeoutRef.current) {') &&
          content.includes('clearTimeout(focusTimeoutRef.current);'),
        'handleItemBlur must cancel pending focusTimeoutRef to abort expansion if blurred within delay',
      );
    });
  });

  describe('2. Startup Home Loading View, Hybrid Partial Loading & Skeleton', () => {
    it('should verify home/index.tsx loading view renders HomeLoadingStatusBar, partial ContinueWatchingRow, and HomeSkeleton', () => {
      assert.ok(fs.existsSync(homeIndexPath), 'home/index.tsx must exist');
      const content = fs.readFileSync(homeIndexPath, 'utf8');
      const statusBarPath = path.resolve(process.cwd(), 'src/screens/home/components/HomeLoadingStatusBar.tsx');
      assert.ok(fs.existsSync(statusBarPath), 'HomeLoadingStatusBar.tsx must exist');
      const statusBarContent = fs.readFileSync(statusBarPath, 'utf8');

      assert.ok(
        content.includes('if (showLoadingSkeleton)'),
        'HomeScreen must handle showLoadingSkeleton loading state',
      );
      assert.ok(
        content.includes('<HomeLoadingStatusBar') &&
          content.includes('<HomeSkeleton') &&
          content.includes('autoFocusFirst'),
        'HomeScreen loading view must render HomeLoadingStatusBar, interactive ContinueWatchingRow, and HomeSkeleton',
      );
      assert.ok(
        statusBarContent.includes('scraperConfig.subscribeMirrorStatus') &&
          statusBarContent.includes('<ActivityIndicator size="small" color={theme.colors.primary} />') &&
          statusBarContent.includes('RIPROVA') &&
          statusBarContent.includes('SORGENTE'),
        'HomeLoadingStatusBar must subscribe to live mirror status and offer RIPROVA / SORGENTE D-Pad actions',
      );
    });

    it('should verify home.styles.ts removes border and shadow artifacts and gives ample headroom to spinner', () => {
      assert.ok(fs.existsSync(homeStylesPath), 'home.styles.ts must exist');
      const content = fs.readFileSync(homeStylesPath, 'utf8');

      // Verify no outer borders or white boxes
      assert.ok(
        content.includes('loadingContainer: {\n    alignItems: "center",\n    justifyContent: "center",\n    borderWidth: 0,'),
        'loadingContainer must have borderWidth: 0',
      );
      assert.ok(
        content.includes('loadingContainerFocused: {\n    borderWidth: 0,\n    borderColor: "transparent",\n    backgroundColor: "transparent",'),
        'loadingContainerFocused must clear border and background',
      );
      assert.ok(
        content.includes('shadowOpacity: 0') && content.includes('elevation: 0'),
        'loadingContainerFocused must clear shadowOpacity and elevation to avoid white rectangular glow',
      );
      assert.ok(
        content.includes('transform: [{ scale: 1 }]'),
        'loadingContainerFocused must define transform scale 1 to prevent focus spring scaling during loading',
      );

      // Verify loadingInner sizing
      assert.ok(
        content.includes('loadingInner: {') &&
          content.includes('minHeight: 120') &&
          content.includes('minWidth: 260') &&
          content.includes('gap: theme.spacing.lg'),
        'loadingInner must define minHeight, minWidth, and gap to prevent cut-off spinner and text collision',
      );
    });
  });

  describe('3. Manual-Only Search Bar Trigger Button & Immediate Execution', () => {
    it('should verify SearchVirtualKeyboard always renders integrated joined CERCA button', () => {
      assert.ok(fs.existsSync(keyboardPath), 'SearchVirtualKeyboard.tsx must exist');
      const content = fs.readFileSync(keyboardPath, 'utf8');

      assert.ok(
        content.includes('styles.searchBarManual'),
        'searchBar must unconditionally apply searchBarManual modifier in manual-only search',
      );
      assert.ok(
        content.includes('styles.searchInputArea'),
        'searchInputArea must wrap input icon and text display',
      );
      assert.ok(
        content.includes('styles.searchBarTrigger') &&
          content.includes('styles.searchBarTriggerText'),
        'SearchVirtualKeyboard must unconditionally render searchBarTrigger button joined to the bar',
      );
      assert.ok(
        content.includes('isFocused && styles.searchBarTriggerFocused') &&
          content.includes('isFocused && styles.searchBarTriggerTextFocused'),
        'searchBarTrigger must provide distinct focused styles',
      );
    });

    it('should verify search.styles.ts defines joined trigger button using design system tokens without hardcoded colors', () => {
      assert.ok(fs.existsSync(searchStylesPath), 'search.styles.ts must exist');
      const content = fs.readFileSync(searchStylesPath, 'utf8');

      assert.ok(
        content.includes('searchBarManual: {'),
        'search.styles.ts must define searchBarManual',
      );
      assert.ok(
        content.includes('searchInputArea: {'),
        'search.styles.ts must define searchInputArea',
      );
      assert.ok(
        content.includes('searchBarTrigger: {') &&
          content.includes('backgroundColor: theme.colors.primary,'),
        'searchBarTrigger must use theme.colors.primary accent',
      );
      assert.ok(
        content.includes('searchBarTriggerFocused: {') &&
          content.includes('backgroundColor: theme.colors.focusRing,'),
        'searchBarTriggerFocused must use theme.colors.focusRing',
      );
      assert.ok(
        content.includes('searchBarTriggerText: {') &&
          content.includes('color: theme.colors.text,'),
        'searchBarTriggerText must use theme.colors.text',
      );
      assert.ok(
        content.includes('searchBarTriggerTextFocused: {') &&
          content.includes('color: theme.colors.background,'),
        'searchBarTriggerTextFocused must use theme.colors.background',
      );
    });

    it('should verify SearchScreen runs strictly in manual mode without debounce or minChars barriers', () => {
      assert.ok(fs.existsSync(searchIndexPath), 'search/index.tsx must exist');
      const content = fs.readFileSync(searchIndexPath, 'utf8');

      assert.ok(
        !content.includes('searchMode') &&
          !content.includes('debounceMs') &&
          !content.includes('minChars'),
        'SearchScreen must not read or branch on removed searchMode, debounceMs, or minChars settings',
      );

      assert.ok(
        content.includes('const target = (explicitQuery ?? query).trim();\n    if (target.length === 0) return;'),
        'handleExecuteSearch must execute for any non-empty query without minChars restriction',
      );

      assert.ok(
        content.includes('{ enabled: activeSearchQuery.length > 0 }'),
        'useAnimeSearch query must be enabled for any non-empty activeSearchQuery',
      );
    });

    it('should verify SearchSuggestions provides local autocomplete without trending preview or minChars/searchMode barriers', () => {
      assert.ok(fs.existsSync(suggestionsPath), 'SearchSuggestions.tsx must exist');
      const content = fs.readFileSync(suggestionsPath, 'utf8');

      assert.ok(
        !content.includes('minChars') && !content.includes('searchMode'),
        'SearchSuggestions must not reference minChars or searchMode',
      );
      assert.ok(
        content.includes('computeLocalAutocompleteSuggestions') &&
          !content.includes('getTrendingDiscoveryItems'),
        'SearchSuggestions must offer instant local autocomplete without trending preview cards before search',
      );
    });
  });
});
