import type {
  MalAnimeListEntry,
  MalEditableStatus,
  MalIdMappingByAnimeId,
  MalIdMappingByMalId,
  MalListStatusValue,
  MalSortOption,
  MalSyncProposal,
} from '@/services';

export const MAL_PAGE_SIZE = 30;
export const MAL_PAGINATION_RAIL_OFFSET = 64;

export const SORT_CYCLE: readonly MalSortOption[] = ['recent', 'title', 'score'];

export const SORT_LABELS: Record<MalSortOption, string> = {
  recent: 'RECENTI',
  title: 'TITOLO',
  score: 'VOTO',
};

export const STATUS_TABS_META: { key: MalListStatusValue; label: string }[] = [
  { key: 'watching', label: 'IN CORSO' },
  { key: 'plan_to_watch', label: 'DA GUARDARE' },
  { key: 'completed', label: 'COMPLETATI' },
];

export const PROPOSAL_STATUS_LABELS: Record<MalEditableStatus, string> = {
  watching: 'IN CORSO',
  completed: 'COMPLETATO',
  on_hold: 'IN PAUSA',
  dropped: 'DROPPATO',
  plan_to_watch: 'DA GUARDARE',
};

export const TV_KEYBOARD_ROWS: readonly (readonly string[])[] = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '-'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '.', ':', '/'],
];

export interface MalGridLayout {
  numColumns: 1;
  cellWidth: number;
  cardHeight: number;
  gap: number;
}

/**
 * Computes TV single-column list geometry (1 title per row) accounting for the
 * collapsed TVSidebar (72px) and horizontal screen margins.
 */
export function getMalGridLayout(
  windowWidth: number,
  horizontalPadding = 24,
  hasPagination = false
): MalGridLayout {
  const railOffset = hasPagination ? MAL_PAGINATION_RAIL_OFFSET : 0;
  const availableWidth = Math.max(
    480,
    windowWidth - 72 - horizontalPadding * 2 - railOffset
  );

  return {
    numColumns: 1,
    cellWidth: availableWidth,
    cardHeight: 112,
    gap: 12,
  };
}

export function chunkMalRows<T>(items: readonly T[], columns = 1): T[][] {
  if (items.length === 0) return [];
  const safeCols = Math.max(1, Math.floor(columns));
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += safeCols) {
    rows.push(items.slice(i, i + safeCols));
  }
  return rows;
}

export function getMalEntryPosterUrl(entry: MalAnimeListEntry): string | undefined {
  return entry.mainPicture?.large || entry.mainPicture?.medium || undefined;
}

export function filterMalEntries(
  entries: readonly MalAnimeListEntry[],
  query: string
): MalAnimeListEntry[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [...entries];

  return entries.filter((entry) => {
    const candidates: string[] = [entry.title];
    if (entry.alternativeTitles?.en) candidates.push(entry.alternativeTitles.en);
    if (entry.alternativeTitles?.ja) candidates.push(entry.alternativeTitles.ja);
    if (Array.isArray(entry.alternativeTitles?.synonyms)) {
      candidates.push(...entry.alternativeTitles.synonyms);
    }
    return candidates.some((text) => text.toLowerCase().includes(normalized));
  });
}

export function sortMalEntries(
  entries: readonly MalAnimeListEntry[],
  sortBy: MalSortOption
): MalAnimeListEntry[] {
  const list = [...entries];
  if (sortBy === 'title') {
    return list.sort((a, b) =>
      a.title.localeCompare(b.title, 'it', { sensitivity: 'base' })
    );
  }

  if (sortBy === 'score') {
    return list.sort((a, b) => {
      const scoreDiff = (b.score ?? 0) - (a.score ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      const meanDiff = (b.mean ?? 0) - (a.mean ?? 0);
      if (meanDiff !== 0) return meanDiff;
      return a.title.localeCompare(b.title, 'it', { sensitivity: 'base' });
    });
  }

  return list.sort((a, b) => {
    const timeA = a.updatedAt ? Date.parse(a.updatedAt) : 0;
    const timeB = b.updatedAt ? Date.parse(b.updatedAt) : 0;
    const validA = Number.isFinite(timeA) ? timeA : 0;
    const validB = Number.isFinite(timeB) ? timeB : 0;
    if (validB !== validA) return validB - validA;
    return a.title.localeCompare(b.title, 'it', { sensitivity: 'base' });
  });
}

export function formatMalSyncTime(timestamp?: number | null): string {
  if (!timestamp || !Number.isFinite(timestamp)) {
    return 'MAI';
  }
  try {
    const date = new Date(timestamp);
    const now = new Date();
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();

    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    if (sameDay) {
      return `OGGI ${hours}:${minutes}`;
    }
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${day}/${month} ${hours}:${minutes}`;
  } catch {
    return 'MAI';
  }
}

export interface MalCardSyncHint {
  label: string;
  tone: 'linked' | 'ahead' | 'behind' | 'unlinked';
}

export function getMalCardSyncHint(
  entry: MalAnimeListEntry,
  mappingByMalId?: MalIdMappingByMalId | null,
  primaryMapping?: MalIdMappingByAnimeId | null,
  localCompletedCount = 0
): MalCardSyncHint {
  if (!mappingByMalId) {
    if (localCompletedCount > 0 && localCompletedCount > entry.watchedEpisodes) {
      return {
        label: `APP ${localCompletedCount} EP`,
        tone: 'ahead',
      };
    }
    return {
      label: 'DA ASSOCIARE',
      tone: 'unlinked',
    };
  }

  if (localCompletedCount > entry.watchedEpisodes) {
    return {
      label: `APP +${localCompletedCount - entry.watchedEpisodes} EP`,
      tone: 'ahead',
    };
  }

  if (entry.watchedEpisodes > localCompletedCount) {
    return {
      label: `MAL ${entry.watchedEpisodes} EP`,
      tone: 'behind',
    };
  }

  return {
    label: primaryMapping?.audio === 'ita' ? 'AW • ITA' : 'AW • SUB',
    tone: 'linked',
  };
}

export function formatProposalTransition(proposal: MalSyncProposal): string {
  const fromEp = proposal.currentMalEpisodes ?? 0;
  const toEp = proposal.targetEpisodes;
  const statusLabel = PROPOSAL_STATUS_LABELS[proposal.targetStatus] ?? proposal.targetStatus;
  if (proposal.currentMalStatus === 'not_in_list') {
    return `NUOVO SU MAL • ${toEp} EP • ${statusLabel}`;
  }
  return `${fromEp} -> ${toEp} EP • ${statusLabel}`;
}
