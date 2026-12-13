import type { AnimeItem } from '@/types';

const GRID_GAP = 14;
const TARGET_CARD_WIDTH = 148;
const SIDEBAR_AND_SAFETY_OFFSET = 72 + 16;

export interface UpcomingGridLayout {
  availableGridWidth: number;
  numColumns: number;
  cardWidth: number;
  cardHeight: number;
  minRowHeight: number;
}

/**
 * Computes responsive 2D grid dimensions and Rule 4 headroom for TV screens.
 */
export function getUpcomingGridLayout(
  windowWidth: number,
  screenHorizontal: number,
): UpcomingGridLayout {
  const availableGridWidth = Math.max(
    300,
    windowWidth - (SIDEBAR_AND_SAFETY_OFFSET + screenHorizontal * 2),
  );
  const numColumns = Math.max(
    2,
    Math.min(6, Math.floor((availableGridWidth + GRID_GAP) / (TARGET_CARD_WIDTH + GRID_GAP))),
  );
  const cardWidth = Math.floor((availableGridWidth - (numColumns - 1) * GRID_GAP) / numColumns);
  const cardHeight = Math.round(cardWidth * 1.47);
  const minRowHeight = Math.ceil(cardHeight * 1.05 + 18);

  return {
    availableGridWidth,
    numColumns,
    cardWidth,
    cardHeight,
    minRowHeight,
  };
}

/**
 * Splits items into fixed-size horizontal rows for LRUD alignInGrid navigation.
 */
export function chunkUpcomingRows(items: AnimeItem[], numColumns: number): AnimeItem[][] {
  if (!items || items.length === 0) return [];
  const safeCols = Math.max(1, Math.floor(numColumns));
  const rows: AnimeItem[][] = [];
  for (let i = 0; i < items.length; i += safeCols) {
    rows.push(items.slice(i, i + safeCols));
  }
  return rows;
}

/**
 * Rule 14: Render pagination controls only when concrete pages exist.
 */
export function shouldShowUpcomingPagination(
  page: number,
  totalPages: number,
  hasNextPage: boolean,
): boolean {
  return page > 1 || totalPages > 1 || hasNextPage;
}
