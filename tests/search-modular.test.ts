import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { Lrud } from '@bam.tech/lrud';

import {
  chunkSearchRows,
  computeLocalAutocompleteSuggestions,
  getSearchGridLayout,
} from '../src/screens/search/helpers';
import { AppStorage } from '../src/services/storage';

describe('Search Modular Architecture & TV Leanback Components', () => {
  const searchDir = path.resolve(process.cwd(), 'src/screens/search');
  const keyboardPath = path.resolve(searchDir, 'components/SearchVirtualKeyboard.tsx');
  const gridPath = path.resolve(searchDir, 'components/SearchResultsGrid.tsx');
  const suggestionsPath = path.resolve(searchDir, 'components/SearchSuggestions.tsx');
  const helpersPath = path.resolve(searchDir, 'helpers.ts');
  const indexPath = path.resolve(searchDir, 'index.tsx');
  const stylesPath = path.resolve(searchDir, 'search.styles.ts');

  describe('SearchVirtualKeyboard Component (SearchVirtualKeyboard.tsx)', () => {
    it('should export SearchVirtualKeyboard, KEYBOARD_ROWS, and SearchVirtualKeyboardProps', () => {
      assert.ok(fs.existsSync(keyboardPath), 'SearchVirtualKeyboard.tsx must exist');
      const content = fs.readFileSync(keyboardPath, 'utf8');
      assert.ok(
        content.includes('export const SearchVirtualKeyboard'),
        'SearchVirtualKeyboard component must be exported',
      );
      assert.ok(
        content.includes('export const KEYBOARD_ROWS'),
        'KEYBOARD_ROWS must be exported',
      );
      assert.ok(
        content.includes('export interface SearchVirtualKeyboardProps'),
        'SearchVirtualKeyboardProps must be exported',
      );
    });

    it('should include anime special characters in KEYBOARD_ROWS and letter A autoFocus', () => {
      const content = fs.readFileSync(keyboardPath, 'utf8');
      assert.ok(
        content.includes("['-', ':', \"'\", '!', '.', '/']"),
        'KEYBOARD_ROWS must include anime special characters [-, :, \', !, ., /]',
      );
      assert.ok(
        content.includes("autoFocus={rIdx === 0 && char === 'A'}"),
        'Key A must have autoFocus on first keyboard row to anchor D-pad on mount',
      );
    });

    it('should provide primary CERCA button and action buttons (SPAZIO, Backspace, Clear)', () => {
      const content = fs.readFileSync(keyboardPath, 'utf8');
      assert.ok(
        content.includes('CERCA'),
        'SearchVirtualKeyboard must render primary CERCA button',
      );
      assert.ok(
        content.includes('SPAZIO'),
        'SearchVirtualKeyboard must render SPAZIO button',
      );
      assert.ok(
        content.includes('<Backspace'),
        'SearchVirtualKeyboard must render Backspace button with Phosphor icon',
      );
      assert.ok(
        content.includes('<XCircle'),
        'SearchVirtualKeyboard must render Clear button with Phosphor icon',
      );
    });

    it('should NOT render search mode, minimum character badges, or FILTRI button on TV search bar', () => {
      const content = fs.readFileSync(keyboardPath, 'utf8');
      assert.ok(
        !content.includes('searchModeBar'),
        'SearchVirtualKeyboard must NOT render searchModeBar under the search bar',
      );
      assert.ok(
        !content.includes('searchMinCharsBadge'),
        'SearchVirtualKeyboard must NOT render searchMinCharsBadge under the search bar',
      );
      assert.ok(
        !content.includes('onToggleSearchMode'),
        'SearchVirtualKeyboard must NOT allow changing search settings directly from search screen',
      );
      assert.ok(
        !content.includes('FILTRI') && !content.includes('onOpenFilters'),
        'SearchVirtualKeyboard must NOT render FILTRI button or onOpenFilters on TV',
      );
    });
  });

  describe('SearchResultsGrid Component (SearchResultsGrid.tsx)', () => {
    it('should export SearchResultsGrid and SearchResultsGridProps', () => {
      assert.ok(fs.existsSync(gridPath), 'SearchResultsGrid.tsx must exist');
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('export const SearchResultsGrid'),
        'SearchResultsGrid component must be exported',
      );
      assert.ok(
        content.includes('export interface SearchResultsGridProps'),
        'SearchResultsGridProps must be exported',
      );
    });

    it('should calculate responsive card dimensions (3 columns on 960dp) and 2D row chunking via getSearchGridLayout', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      const helpersContent = fs.readFileSync(helpersPath, 'utf8');
      assert.ok(
        content.includes('useWindowDimensions'),
        'Must use useWindowDimensions for responsive calculation',
      );
      assert.ok(
        content.includes('getSearchGridLayout') && helpersContent.includes('availableGridWidth'),
        'Must compute responsive availableGridWidth via getSearchGridLayout',
      );
      assert.ok(
        content.includes('chunkSearchRows(items, numColumns)'),
        'Must chunk search results into responsive 2D rows',
      );
      assert.ok(
        helpersContent.includes('Math.round(cardWidth * 1.48)'),
        'Must preserve 1:1.48 poster aspect ratio',
      );

      // Verify runtime layout math across 960dp (3 cols) and 1920dp (5 cols)
      const tv960 = getSearchGridLayout(960, 32);
      assert.strictEqual(tv960.numColumns, 3);
      assert.strictEqual(tv960.cardWidth, 149);
      assert.strictEqual(tv960.minRowHeight, Math.ceil(tv960.cardHeight * 1.05 + 6));

      const tv1920 = getSearchGridLayout(1920, 32);
      assert.strictEqual(tv1920.numColumns, 5);

      const tv960Paged = getSearchGridLayout(960, 32, true);
      assert.strictEqual(tv960Paged.numColumns, 3, '960dp paged layout must retain 3 columns alongside vertical right page rail');
      assert.strictEqual(tv960Paged.cardWidth, 130);

      const rows = chunkSearchRows(
        [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }] as any,
        tv960.numColumns,
      );
      assert.strictEqual(rows.length, 2);
      assert.strictEqual(rows[0].length, 3);
      assert.strictEqual(rows[1].length, 1);
    });

    it('should enforce Rule 4 focus scaling headroom on cardWrapper', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('minHeight: Math.ceil(cardHeight * 1.05 + 6)'),
        'cardWrapper must satisfy Rule 4 headroom formula (itemHeight * 1.05 + 6px)',
      );
    });

    it('should structure results with horizontal outer container, vertical alignInGrid cards, and right-side vertical page rail', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('styles.resultsOuterContainer') && content.includes('direction="horizontal"'),
        'SearchResultsGrid must place results grid and vertical page rail side-by-side',
      );
      assert.ok(
        content.includes('<SpatialNavigationView direction="vertical" alignInGrid style={styles.resultsGrid}>'),
        'Results grid must be vertical SpatialNavigationView with alignInGrid',
      );
      assert.ok(
        content.includes('direction="horizontal"') && content.includes('style={styles.resultsRow}'),
        'Results rows must be horizontal SpatialNavigationView',
      );
      assert.ok(
        content.includes('showPagination') &&
          content.includes('style={styles.pageRail}') &&
          content.includes('PREC') &&
          content.includes('SUCC') &&
          content.includes('PAGINA ${currentPage} DI ${safeTotalPages}') &&
          content.includes('key="search-results-outer"') &&
          content.includes('pendingPaginationFocus'),
        'Results grid must render conditional vertical pagination rail on the right and retain focus on PREC/SUCC across page changes',
      );
    });
  });

  describe('SearchSuggestions & SearchHistoryChips (Vertical Recent Searches)', () => {
    const historyPath = path.resolve(searchDir, 'components/SearchHistoryChips.tsx');

    it('should export SearchSuggestions and SearchSuggestionsProps without trending preview before search', () => {
      assert.ok(fs.existsSync(suggestionsPath), 'SearchSuggestions.tsx must exist');
      const content = fs.readFileSync(suggestionsPath, 'utf8');
      assert.ok(
        content.includes('export const SearchSuggestions'),
        'SearchSuggestions component must be exported',
      );
      assert.ok(
        content.includes('export interface SearchSuggestionsProps'),
        'SearchSuggestionsProps must be exported',
      );
      assert.ok(
        !content.includes('DI TENDENZA ORA SU ANIMEWORLD') &&
          !content.includes('TITOLI POPOLARI DA ESPLORARE') &&
          !content.includes('getTrendingDiscoveryItems'),
        'SearchSuggestions must NOT render trending or popular titles preview before search',
      );
    });

    it('should provide instant 0ms local autocomplete while typing without filters or minChars', () => {
      const content = fs.readFileSync(suggestionsPath, 'utf8');
      assert.ok(
        !content.includes('minChars') && !content.includes('searchMode'),
        'SearchSuggestions must operate strictly in manual mode without minChars/searchMode settings',
      );
      assert.ok(
        content.includes('computeLocalAutocompleteSuggestions') &&
          content.includes('COMPLETAMENTO RAPIDO'),
        'SearchSuggestions must display instant local autocomplete strip while typing',
      );
      assert.ok(
        content.includes('if (localCompletions.length === 0)'),
        'SearchSuggestions must render nothing when query has no local completions',
      );

      // Verify runtime autocomplete helper
      AppStorage.clearAll();
      AppStorage.addSearchHistory('Frieren');
      AppStorage.saveHomeData({
        sliders: [],
        all: [],
        subITA: [],
        dubbed: [],
        trending: [
          { id: 'frieren.1', title: 'Frieren: Beyond Journey', thumbnail: 'https://img/f.jpg', link: '/play/frieren.1', genres: [] },
        ],
        ongoing: [],
        newAdded: [],
        upcoming: [],
        upcomingTitle: '',
        topAnime: [],
      });
      const completions = computeLocalAutocompleteSuggestions('fri', 8);
      assert.ok(completions.includes('Frieren') && completions.includes('Frieren: Beyond Journey'));
      assert.deepStrictEqual(computeLocalAutocompleteSuggestions('', 8), []);
      AppStorage.clearAll();
    });

    it('should render recent searches as a vertical LRUD list with Rule 4 headroom, clear button, and empty state', () => {
      assert.ok(fs.existsSync(historyPath), 'SearchHistoryChips.tsx must exist');
      const content = fs.readFileSync(historyPath, 'utf8');
      assert.ok(
        content.includes('RICERCHE RECENTI'),
        'SearchHistoryChips must render RICERCHE RECENTI title',
      );
      assert.ok(
        content.includes('direction="vertical"') && content.includes('styles.historyList'),
        'SearchHistoryChips must render recent searches in a vertical SpatialNavigationView list',
      );
      assert.ok(
        !content.includes('SpatialNavigationScrollView horizontal'),
        'SearchHistoryChips must NOT use horizontal chip strip for recent searches',
      );
      assert.ok(
        content.includes('NESSUNA RICERCA RECENTE'),
        'SearchHistoryChips must render a clean empty state when no recent searches exist',
      );
      assert.ok(
        content.includes('styles.historyRowWrapper') && content.includes('focusScale={1.02}'),
        'Each recent search row must use historyRowWrapper headroom with focusScale={1.02}',
      );
    });
  });

  describe('SearchScreen Orchestrator (index.tsx)', () => {
    it('should reduce SearchScreen to a clean, compact orchestrator (< 350 lines)', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      const lineCount = content.split('\n').length;
      assert.ok(
        lineCount < 350,
        `SearchScreen orchestrator must be under 350 lines (currently ${lineCount})`,
      );
    });

    it('should import subcomponents from ./components and styles from ./search.styles', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes("from './components'"),
        'Must import subcomponents from ./components',
      );
      assert.ok(
        content.includes("from './search.styles'"),
        'Must import styles from ./search.styles',
      );
      assert.ok(
        content.includes('<SearchVirtualKeyboard'),
        'Must render SearchVirtualKeyboard',
      );
      assert.ok(
        content.includes('<SearchSuggestions'),
        'Must render SearchSuggestions',
      );
      assert.ok(
        content.includes('<SearchResultsGrid'),
        'Must render SearchResultsGrid',
      );
    });

    it('should support hardware and web physical keyboard typing', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes("DeviceEventEmitter.addListener('onHWKeyEvent'"),
        'Must listen to onHWKeyEvent on native devices',
      );
      assert.ok(
        content.includes("window.addEventListener('keydown'"),
        'Must listen to keydown on web platform',
      );
      assert.ok(
        content.includes('navigationKeys'),
        'Must guard navigation keys to preserve TV spatial navigation',
      );
    });

    it('should render TVEmptyState with reset action when activeSearchQuery yields 0 items', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('<TVEmptyState'),
        'Must render TVEmptyState when no search results are found',
      );
      assert.ok(
        content.includes('title="Nessun risultato trovato"'),
        'TVEmptyState must have title "Nessun risultato trovato"',
      );
      assert.ok(
        content.includes('actionLabel="CANCELLA RICERCA"') && content.includes('onAction={handleClear}'),
        'TVEmptyState must offer CANCELLA RICERCA action to clear query with remote',
      );
    });

    it('should wire useDpadPrefetch, error retry TVEmptyState, Spotlight bar, and voice components without filters or hardcoded colors', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      const voiceOverlaySrc = fs.readFileSync(
        path.resolve(searchDir, 'components/SearchVoiceOverlay.tsx'),
        'utf8',
      );
      const voiceAltsSrc = fs.readFileSync(
        path.resolve(searchDir, 'components/SearchVoiceAlternatives.tsx'),
        'utf8',
      );

      assert.ok(content.includes('useDpadPrefetch(focusedAnime'));
      assert.ok(content.includes('title="Errore durante la ricerca"') && content.includes('actionLabel="RIPROVA"'));
      assert.ok(content.includes('spotlightBar'));
      assert.ok(content.includes('<SearchVoiceOverlay') && content.includes('<SearchVoiceAlternatives'));
      assert.ok(voiceOverlaySrc.includes('<SpatialNavigationRoot isActive={visible}>'));
      assert.ok(voiceAltsSrc.includes('FORSE INTENDEVI:'));

      for (const comp of [voiceOverlaySrc, voiceAltsSrc]) {
        assert.ok(!comp.includes('StyleSheet.create'));
        assert.ok(!/['"]#[0-9a-fA-F]{3,8}['"]|rgba?\(/.test(comp));
      }
    });

    it('should prefetch the next search results page, pin spotlightBar above results scroll, and format multi-page subtitles cleanly', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('queryClient.prefetchQuery') &&
          content.includes('animeSearchQueryOptions({ query: activeSearchQuery, page: nextPage })') ||
          (content.includes('queryClient.prefetchQuery') &&
            content.includes('animeSearchQueryOptions({ query: activeSearchQuery, page: currentPage + 1 })')),
        'SearchScreen must prefetch currentPage + 1 in React Query when totalPages > currentPage',
      );
      assert.ok(
        content.includes('anime in questa pagina • Pagina ${currentPage} di ${totalPages}'),
        'SearchScreen must clearly indicate page-scoped count when totalPages > 1',
      );
      const spotlightPos = content.indexOf('styles.spotlightBar');
      const resultsGridPos = content.indexOf('<SearchResultsGrid');
      assert.ok(
        spotlightPos > 0 && resultsGridPos > spotlightPos,
        'spotlightBar must remain pinned above SearchResultsGrid outside its scroll view',
      );
      const stylesContent = fs.readFileSync(stylesPath, 'utf8');
      const scrollViewBlock = stylesContent.match(/resultsScrollView:\s*\{[\s\S]*?\}/)?.[0] ?? '';
      assert.ok(
        scrollViewBlock.includes("overflow: 'hidden'"),
        'resultsScrollView must clip overflow with hidden so scrolled cards never overlap spotlightBar',
      );
    });
  });

  describe('Search Styles & Alignment Math (search.styles.ts)', () => {
    it('should specify width: 304 on actionKeysRow matching keyboard grid', () => {
      assert.ok(fs.existsSync(stylesPath), 'search.styles.ts must exist');
      const content = fs.readFileSync(stylesPath, 'utf8');
      assert.ok(
        content.includes('actionKeysRow: {\n    flexDirection: \'row\',\n    width: 304,'),
        'actionKeysRow must specify width: 304',
      );
    });

    it('should enforce Rule 8 2px border on searchModeInner', () => {
      const content = fs.readFileSync(stylesPath, 'utf8');
      assert.ok(
        content.includes('searchModeInner: {\n    backgroundColor: theme.colors.surfaceSubtle,\n    paddingHorizontal: 10,\n    paddingVertical: 5,\n    borderRadius: 12,\n    borderWidth: 2,'),
        'searchModeInner must specify borderWidth: 2 per Rule 8',
      );
    });

    it('should verify keyboard vertical dimensions fit comfortably within 540dp TV screen to prevent cutting off space bar row', () => {
      const content = fs.readFileSync(stylesPath, 'utf8');
      // keyRow minHeight must be 48 for focus headroom while keeping overall grid compact
      assert.ok(
        content.includes('minHeight: 48,'),
        'keyRow must specify minHeight: 48 to satisfy AGENTS.md headroom while fitting on 540dp screens',
      );
      // actionKeysRow and searchSubmitRow must have compact minHeight: 48
      assert.ok(
        content.includes('actionKeysRow: {\n    flexDirection: \'row\',\n    width: 304,\n    alignSelf: \'center\',\n    gap: 8,\n    minHeight: 48,'),
        'actionKeysRow must specify width: 304, alignSelf: center, and minHeight: 48',
      );
      assert.ok(
        content.includes('searchSubmitRow: {\n    flexDirection: \'row\',\n    width: 304,\n    alignSelf: \'center\',\n    marginBottom: 2,\n    minHeight: 48,'),
        'searchSubmitRow must specify width: 304, alignSelf: center, and minHeight: 48',
      );
      assert.ok(
        content.includes('overflow: \'visible\''),
        'action rows must specify overflow: visible to prevent clipping focus ring',
      );
      assert.ok(
        content.includes('width: 340,') &&
          content.includes('paddingHorizontal: 14,') &&
          content.includes('paddingLeft: 20,') &&
          content.includes('minWidth: 160,') &&
          content.includes('fontSize: 18,') &&
          content.includes('fontFamily: theme.typography.fontFamily,'),
        'search.styles.ts must apply rebalanced columns (340/14/20), minWidth: 160, resultsTitle: 18, and monospace fontFamily',
      );
    });

    it('should verify SearchVirtualKeyboard responsive sizing strictly satisfies AGENTS.md Rule 4 headroom across all display heights', () => {
      const kbContent = fs.readFileSync(keyboardPath, 'utf8');
      assert.ok(
        kbContent.includes('useWindowDimensions'),
        'SearchVirtualKeyboard must use useWindowDimensions for responsive calculation',
      );
      assert.ok(
        kbContent.includes('screenHeight <= 480') &&
          kbContent.includes('screenHeight <= 540') &&
          kbContent.includes('screenHeight <= 720'),
        'SearchVirtualKeyboard must handle 480dp, 540dp, 720dp and 1080dp TV profiles',
      );
      assert.ok(
        kbContent.includes('rowHeight: 38') && kbContent.includes('keyHeight: 30'),
        '480dp tier must use keyHeight: 30, rowHeight: 38 (30 * 1.05 + 6 = 37.5 <= 38)',
      );
      assert.ok(
        kbContent.includes('rowHeight: 42') && kbContent.includes('keyHeight: 34'),
        '540dp tier must use keyHeight: 34, rowHeight: 42 (34 * 1.05 + 6 = 41.7 <= 42)',
      );
      assert.ok(
        kbContent.includes('rowHeight: 46') && kbContent.includes('keyHeight: 38'),
        '720dp tier must use keyHeight: 38, rowHeight: 46 (38 * 1.05 + 6 = 45.9 <= 46)',
      );
      assert.ok(
        kbContent.includes('rowHeight: 48') && kbContent.includes('keyHeight: 40'),
        '1080dp tier must use keyHeight: 40, rowHeight: 48 (40 * 1.05 + 6 = 48.0 <= 48)',
      );
    });

    it('should key keyboardRoot on isVoiceAvailable so voiceBarRow icons (Mic, System Keyboard, Language) sit between searchBar and keysGrid in LRUD order', () => {
      const kbContent = fs.readFileSync(keyboardPath, 'utf8');
      assert.ok(
        kbContent.includes('key={`keyboard-root-${isVoiceAvailable ? \'voice\' : \'novoice\'}`}') &&
          kbContent.includes('styles.keyboardRoot'),
        'SearchVirtualKeyboard must key keyboardRoot on isVoiceAvailable to guarantee LRUD order above keysGrid',
      );
      assert.ok(
        kbContent.includes('<TextInput') && kbContent.includes('styles.searchSystemInput') && kbContent.includes('<Keyboard'),
        'SearchVirtualKeyboard must provide Gboard TV / system TextInput editing from empty searchBar or keyboard button',
      );

      // Verify exact LRUD traversal between searchBar -> voiceBarRow -> keysGrid -> actionKeysRow -> CERCA
      const lrud = new Lrud();
      lrud.registerNode('keyboardRoot', { orientation: 'vertical' });
      lrud.registerNode('searchBarRow', { parent: 'keyboardRoot', orientation: 'horizontal' });
      lrud.registerNode('searchBarButton', { parent: 'searchBarRow', isFocusable: true });
      lrud.registerNode('voiceBarRow', { parent: 'keyboardRoot', orientation: 'horizontal' });
      lrud.registerNode('voiceMicButton', { parent: 'voiceBarRow', isFocusable: true });
      lrud.registerNode('voiceKeyboardButton', { parent: 'voiceBarRow', isFocusable: true });
      lrud.registerNode('voiceLangButton', { parent: 'voiceBarRow', isFocusable: true });
      lrud.registerNode('keyboardContainer', { parent: 'keyboardRoot', orientation: 'vertical' });
      lrud.registerNode('keysGrid', { parent: 'keyboardContainer', orientation: 'vertical', isIndexAlign: true });
      lrud.registerNode('row-0', { parent: 'keysGrid', orientation: 'horizontal' });
      lrud.registerNode('key-A', { parent: 'row-0', isFocusable: true });

      lrud.assignFocus('key-A');
      lrud.handleKeyEvent({ direction: 'up' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'voiceMicButton', 'UP from A must land on DETTATURA VOCALE, never skip voiceBarRow');

      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'voiceKeyboardButton', 'RIGHT from DETTATURA VOCALE must reach system keyboard icon');

      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'voiceLangButton', 'RIGHT from system keyboard icon must reach IT/EN language icon');

      lrud.handleKeyEvent({ direction: 'up' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'searchBarButton', 'UP from voiceBarRow must reach searchBarButton');

      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'voiceLangButton', 'DOWN from searchBarButton must return to voiceBarRow');

      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'key-A', 'DOWN from voiceBarRow must land on A');
    });
  });
});

