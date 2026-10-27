import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Search Modular Architecture & TV Leanback Components', () => {
  const searchDir = path.resolve(process.cwd(), 'src/screens/search');
  const keyboardPath = path.resolve(searchDir, 'components/SearchVirtualKeyboard.tsx');
  const gridPath = path.resolve(searchDir, 'components/SearchResultsGrid.tsx');
  const suggestionsPath = path.resolve(searchDir, 'components/SearchSuggestions.tsx');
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

    it('should NOT render search mode and minimum character badges under the search bar per user request', () => {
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

    it('should calculate responsive card dimensions and 2D row chunking with chunkSize = 4', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('useWindowDimensions'),
        'Must use useWindowDimensions for responsive calculation',
      );
      assert.ok(
        content.includes('availableGridWidth'),
        'Must calculate availableGridWidth dynamically',
      );
      assert.ok(
        content.includes('const chunkSize = 4;'),
        'Must chunk search results into rows of 4 items for 2D spatial navigation',
      );
      assert.ok(
        content.includes('Math.round(cardWidth * 1.48)'),
        'Must preserve 1:1.48 poster aspect ratio',
      );
    });

    it('should enforce Rule 4 focus scaling headroom on cardWrapper', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('minHeight: Math.ceil(cardHeight * 1.05 + 6)'),
        'cardWrapper must satisfy Rule 4 headroom formula (itemHeight * 1.05 + 6px)',
      );
    });

    it('should structure results in nested vertical grid and horizontal rows', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('<SpatialNavigationView direction="vertical" style={styles.resultsGrid}>'),
        'Results grid must be vertical SpatialNavigationView',
      );
      assert.ok(
        content.includes('direction="horizontal"') && content.includes('style={styles.resultsRow}'),
        'Results rows must be horizontal SpatialNavigationView',
      );
    });
  });

  describe('SearchSuggestions Component (SearchSuggestions.tsx)', () => {
    it('should export SearchSuggestions, SUGGESTIONS, and SearchSuggestionsProps', () => {
      assert.ok(fs.existsSync(suggestionsPath), 'SearchSuggestions.tsx must exist');
      const content = fs.readFileSync(suggestionsPath, 'utf8');
      assert.ok(
        content.includes('export const SearchSuggestions'),
        'SearchSuggestions component must be exported',
      );
      assert.ok(
        content.includes('export const SUGGESTIONS'),
        'SUGGESTIONS array must be exported',
      );
      assert.ok(
        content.includes('export interface SearchSuggestionsProps'),
        'SearchSuggestionsProps must be exported',
      );
    });

    it('should render under-threshold character hints and interactive manual search CTA', () => {
      const content = fs.readFileSync(suggestionsPath, 'utf8');
      assert.ok(
        content.includes('query.trim().length < minChars'),
        'Must display hint when query is below minimum character threshold',
      );
      assert.ok(
        content.includes('Premi OK per cercare'),
        'Must display interactive hint button in manual search mode',
      );
      assert.ok(
        content.includes('queryHintButton'),
        'Must use queryHintButton style',
      );
      assert.ok(
        !content.includes('onFocus='),
        'queryHintButton must NOT execute search on focus to avoid premature search execution on navigation',
      );
      assert.ok(
        content.includes('onSelect={() => onExecuteSearch()}'),
        'queryHintButton must only execute search on explicit selection',
      );
    });

    it('should render suggestions in rows of 2 chips with TVFocusable and single-line clamping to prevent screen overflow', () => {
      const content = fs.readFileSync(suggestionsPath, 'utf8');
      assert.ok(
        content.includes('SUGGESTIONS.slice(0, 2)') && content.includes('SUGGESTIONS.slice(2, 4)'),
        'Must chunk 8 popular suggestions into rows of 2 to prevent horizontal screen overflow',
      );
      assert.ok(
        content.includes('<TVFocusable'),
        'Each suggestion chip must be wrapped in TVFocusable',
      );
      assert.ok(
        content.includes('numberOfLines={1}'),
        'Suggestion chip text must specify numberOfLines={1}',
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
  });
});
