import { AppStorage } from '@/services/storage';
import {
  resolveHardwareKeyboardTyping,
  type HardwareKeyboardEventPayload,
} from '@/services/keyboard';
import type { AnimeItem } from '@/types';

export const SEARCH_TARGET_CARD_WIDTH = 144;
export const SEARCH_TARGET_PAGED_CARD_WIDTH = 130;
export const SEARCH_GRID_GAP = 16;
export const SEARCH_PAGINATION_RAIL_OFFSET = 58;
// Layout offsets: 72 (TVSidebar) + 340 (keyboardColumn) + 20 (results paddingLeft) + 16 (safety clearance) = 448
export const SEARCH_LAYOUT_FIXED_OFFSET = 72 + 340 + 20 + 16;

export interface SearchGridLayout {
  availableGridWidth: number;
  numColumns: number;
  cardWidth: number;
  cardHeight: number;
  minRowHeight: number;
}

/**
 * Computes responsive 2D grid dimensions for Search results and discovery cards,
 * enforcing AGENTS.md Rule 4 focus scaling headroom (itemHeight * 1.05 + 6px).
 */
export function getSearchGridLayout(
  windowWidth: number,
  screenHorizontal: number,
  hasPagination = false,
): SearchGridLayout {
  const safeWindowWidth = windowWidth > 0 ? windowWidth : 960;
  const railOffset = hasPagination ? SEARCH_PAGINATION_RAIL_OFFSET : 0;
  const targetWidth = hasPagination
    ? SEARCH_TARGET_PAGED_CARD_WIDTH
    : SEARCH_TARGET_CARD_WIDTH;
  const availableGridWidth = Math.max(
    300,
    safeWindowWidth - (SEARCH_LAYOUT_FIXED_OFFSET + screenHorizontal + railOffset),
  );
  const numColumns = Math.max(
    2,
    Math.min(
      5,
      Math.floor((availableGridWidth + SEARCH_GRID_GAP) / (targetWidth + SEARCH_GRID_GAP)),
    ),
  );
  const cardWidth = Math.max(
    60,
    Math.floor((availableGridWidth - (numColumns - 1) * SEARCH_GRID_GAP) / numColumns),
  );
  const cardHeight = Math.round(cardWidth * 1.48);
  const minRowHeight = Math.ceil(cardHeight * 1.05 + 6);

  return {
    availableGridWidth,
    numColumns,
    cardWidth,
    cardHeight,
    minRowHeight,
  };
}

/**
 * Chunks an array of anime items into 2D rows for SpatialNavigationView horizontal rows.
 */
export function chunkSearchRows(items: AnimeItem[], numColumns: number): AnimeItem[][] {
  if (!items || items.length === 0) return [];
  const safeCols = Math.max(1, Math.floor(numColumns));
  const rows: AnimeItem[][] = [];
  for (let i = 0; i < items.length; i += safeCols) {
    rows.push(items.slice(i, i + safeCols));
  }
  return rows;
}

/**
 * Collects instant local autocomplete suggestions (0ms, zero network) from MMKV history,
 * favorites, continue watching, and cached Home sections.
 */
export function computeLocalAutocompleteSuggestions(
  query: string,
  limit = 8,
): string[] {
  const cleanQuery = query.trim().toLowerCase();
  if (cleanQuery.length === 0) return [];

  const candidates: string[] = [];
  const seen = new Set<string>();

  const pushCandidate = (raw?: string | null) => {
    if (!raw || typeof raw !== 'string') return;
    const trimmed = raw.replace(/\s+/g, ' ').trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (lower === cleanQuery || seen.has(lower)) return;
    seen.add(lower);
    candidates.push(trimmed);
  };

  try {
    for (const h of AppStorage.getSearchHistory()) {
      pushCandidate(h.query);
    }
    for (const fav of AppStorage.getFavorites()) {
      pushCandidate(fav.title);
    }
    for (const cw of AppStorage.getContinueWatching()) {
      pushCandidate(cw.title);
    }
    const home = AppStorage.getHomeData();
    if (home) {
      for (const list of [
        home.trending,
        home.sliders,
        home.all,
        home.ongoing,
        home.newAdded,
        home.upcoming,
      ]) {
        if (!Array.isArray(list)) continue;
        for (const item of list) {
          pushCandidate(item?.title);
        }
      }
    }
  } catch {
    // Ignore storage read errors in non-initialized test states
  }

  const prefixMatches: string[] = [];
  const substringMatches: string[] = [];

  for (const title of candidates) {
    const lower = title.toLowerCase();
    if (lower.startsWith(cleanQuery)) {
      prefixMatches.push(title);
    } else if (lower.includes(cleanQuery)) {
      substringMatches.push(title);
    }
  }

  return [...prefixMatches, ...substringMatches].slice(0, limit);
}

export const HARDWARE_NAVIGATION_KEYS = [
  'up', 'down', 'left', 'right', 'select', 'enter',
  'dpadUp', 'dpadDown', 'dpadLeft', 'dpadRight', 'dpadCenter',
  'rawDpadLeft', 'rawDpadRight',
  'longUp', 'longDown', 'longLeft', 'longRight', 'longSelect',
  'playPause', 'play', 'pause', 'next', 'previous', 'rewind',
  'fastForward', 'stop', 'menu', 'info', 'channelUp', 'channelDown',
  'back', 'escape', 'tab', 'volumeUp', 'volumeDown', 'volumeMute', 'mute',
];

const SPECIAL_HW_KEY_MAP: Record<string, string> = {
  minus: '-',
  hyphen: '-',
  dash: '-',
  colon: ':',
  quote: "'",
  apostrophe: "'",
  singlequote: "'",
  exclamation: '!',
  exclamationmark: '!',
  period: '.',
  dot: '.',
  slash: '/',
  comma: ',',
  underscore: '_',
  question: '?',
};

/**
 * Resolves printable character, space, or backspace actions from native/web key events.
 */
export function resolvePrintableHardwareKey(
  eventType: string,
  keyProp?: unknown,
  codeProp?: unknown,
): { action: 'backspace' | 'space' | 'char'; char?: string } | null {
  const lowerType = eventType.toLowerCase();
  if (
    eventType === 'delete' ||
    eventType === 'backspace' ||
    lowerType === 'delete' ||
    lowerType === 'backspace' ||
    keyProp === 'Backspace' ||
    keyProp === 'Delete'
  ) {
    return { action: 'backspace' };
  }
  if (
    eventType === 'space' ||
    lowerType === 'space' ||
    keyProp === ' ' ||
    codeProp === 'Space'
  ) {
    return { action: 'space' };
  }
  if (SPECIAL_HW_KEY_MAP[lowerType]) {
    return { action: 'char', char: SPECIAL_HW_KEY_MAP[lowerType] };
  }
  if (eventType.length === 1) {
    return { action: 'char', char: eventType.toUpperCase() };
  }
  if (typeof keyProp === 'string' && keyProp.length === 1) {
    return { action: 'char', char: keyProp.toUpperCase() };
  }
  return null;
}

/**
 * Resolves physical keyboard input from Android `onHardwareKeyboardEvent` for SearchScreen,
 * normalizing printable Unicode characters to uppercase to match the TV virtual keyboard.
 */
export function resolveSearchKeyboardPayload(
  payload: HardwareKeyboardEventPayload,
): { action: 'backspace' | 'space' | 'char'; char?: string } | null {
  const resolved = resolveHardwareKeyboardTyping(payload);
  if (!resolved) return null;
  if (resolved.action === 'char' && resolved.char) {
    return { action: 'char', char: resolved.char.toUpperCase() };
  }
  return resolved;
}

export function isHardwareNavigationKey(
  eventType: string,
  keyProp: unknown,
  navigationKeys: readonly string[],
): boolean {
  const lowerType = eventType.toLowerCase();
  if (navigationKeys.includes(eventType) || navigationKeys.some((k) => k.toLowerCase() === lowerType)) {
    return true;
  }
  if (typeof keyProp === 'string') {
    const lk = keyProp.toLowerCase();
    if (lk.startsWith('arrow') || lk === 'enter' || lk === 'escape' || lk === 'tab' || lk === 'back') {
      return true;
    }
  }
  return false;
}
