import React, { useEffect, useRef } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { BookmarkSimple, CaretLeft, CaretRight, MagnifyingGlass } from 'phosphor-react-native';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
  type SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';
import { useUnistyles } from 'react-native-unistyles';
import { SkeletonBox, SkeletonProvider, TVEmptyState, TVFocusable, TVMouseScrollArea } from '@/components';
import type {
  MalAnimeListEntry,
  MalIdMappingByAnimeId,
  MalIdMappingByMalId,
  MalListStatusValue,
  MalSortOption,
} from '@/services';
import { MAL_PAGE_SIZE, getMalGridLayout } from '../helpers';
import { malStyles } from '../mal.styles';
import { MalAnimeCard } from './MalAnimeCard';

export type MalPaginationFocusTarget = 'prev' | 'next' | null;

export interface MalAnimeGridProps {
  entries: MalAnimeListEntry[];
  activeTab: MalListStatusValue;
  sortBy: MalSortOption;
  filterQuery: string;
  isLoading: boolean;
  resolvingMalId: number | null;
  mappingsByMalId: Record<number, MalIdMappingByMalId | undefined>;
  primaryMappingsByMalId: Record<number, MalIdMappingByAnimeId | undefined>;
  localCompletedByMalId: Record<number, number>;
  currentPage: number;
  pendingPaginationFocus?: MalPaginationFocusTarget;
  onPageChange: (page: number, source: 'prev' | 'next') => void;
  onFocusEntryCard?: () => void;
  onPressEntry: (entry: MalAnimeListEntry) => void;
  onLongPressEntry: (entry: MalAnimeListEntry) => void;
  onClearFilter?: () => void;
}

export const MalAnimeGrid: React.FC<MalAnimeGridProps> = ({
  entries,
  activeTab,
  sortBy,
  filterQuery,
  isLoading,
  resolvingMalId,
  mappingsByMalId,
  primaryMappingsByMalId,
  localCompletedByMalId,
  currentPage,
  pendingPaginationFocus = null,
  onPageChange,
  onFocusEntryCard,
  onPressEntry,
  onLongPressEntry,
  onClearFilter,
}) => {
  const { width } = useWindowDimensions();
  const { theme } = useUnistyles();

  const prevButtonRef = useRef<SpatialNavigationNodeRef | null>(null);
  const nextButtonRef = useRef<SpatialNavigationNodeRef | null>(null);

  const totalPages = Math.max(1, Math.ceil(entries.length / MAL_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const showPagination = entries.length > 0 && totalPages > 1;
  const canGoPrev = safePage > 1;
  const canGoNext = safePage < totalPages;

  useEffect(() => {
    if (!pendingPaginationFocus || !showPagination) return;
    const targetRef =
      pendingPaginationFocus === 'next'
        ? canGoNext
          ? nextButtonRef
          : canGoPrev
            ? prevButtonRef
            : null
        : canGoPrev
          ? prevButtonRef
          : canGoNext
            ? nextButtonRef
            : null;
    if (!targetRef) return;
    try {
      targetRef.current?.focus();
    } catch {
      // Node registration may still be flushing; deferred focus below handles it
    }
    const timer = setTimeout(() => {
      try {
        targetRef.current?.focus();
      } catch {
        // Ignore if unmounted
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [safePage, canGoPrev, canGoNext, showPagination, pendingPaginationFocus]);

  const layout = getMalGridLayout(width, theme.spacing.lg, showPagination);

  if (isLoading && entries.length === 0) {
    return (
      <SkeletonProvider>
        <View style={malStyles.skeletonGrid}>
          {[0, 1, 2, 3].map((rowIdx) => (
            <SkeletonBox
              key={rowIdx}
              width={layout.cellWidth}
              height={layout.cardHeight}
              borderRadius={theme.radius.lg}
            />
          ))}
        </View>
      </SkeletonProvider>
    );
  }

  if (entries.length === 0) {
    const hasFilter = filterQuery.trim().length > 0;
    return (
      <View style={malStyles.centerEmptyContainer}>
        <TVEmptyState
          icon={
            hasFilter ? (
              <MagnifyingGlass size={48} color={theme.colors.textMuted} weight="bold" />
            ) : (
              <BookmarkSimple size={48} color={theme.colors.textMuted} weight="bold" />
            )
          }
          title={hasFilter ? 'NESSUN RISULTATO' : 'LISTA VUOTA'}
          subtitle={
            hasFilter
              ? `Nessun anime trovato per "${filterQuery}" in questa sezione.`
              : 'Non ci sono titoli salvati in questa lista MyAnimeList.'
          }
          actionLabel={hasFilter && onClearFilter ? 'AZZERA FILTRO' : undefined}
          onAction={hasFilter ? onClearFilter : undefined}
        />
      </View>
    );
  }

  const startIndex = (safePage - 1) * MAL_PAGE_SIZE;
  const pagedEntries = entries.slice(startIndex, startIndex + MAL_PAGE_SIZE);

  const autoFocusPrev =
    pendingPaginationFocus === 'prev'
      ? canGoPrev
      : pendingPaginationFocus === 'next' && !canGoNext && canGoPrev;
  const autoFocusNext =
    pendingPaginationFocus === 'next'
      ? canGoNext
      : pendingPaginationFocus === 'prev' && !canGoPrev && canGoNext;

  return (
    <SpatialNavigationView
      key="mal-results-outer"
      direction="horizontal"
      style={malStyles.resultsOuterContainer}
    >
      <TVMouseScrollArea style={malStyles.mainScroll}>
        {(scrollRef) => (
      <SpatialNavigationScrollView
        ref={scrollRef as any}
        key={`mal-list-scroll-${activeTab}-${sortBy}-${filterQuery}-p${safePage}`}
        offsetFromStart={110}
        style={malStyles.mainScroll}
        contentContainerStyle={malStyles.mainScrollContent}
      >
        <SpatialNavigationView
          direction="vertical"
          style={malStyles.listColumn}
        >
          {pagedEntries.map((entry) => (
            <MalAnimeCard
              key={entry.malId}
              entry={entry}
              mappingByMalId={mappingsByMalId[entry.malId]}
              primaryMapping={primaryMappingsByMalId[entry.malId]}
              localCompletedCount={localCompletedByMalId[entry.malId] ?? 0}
              isResolving={resolvingMalId === entry.malId}
              onFocus={onFocusEntryCard}
              onPress={onPressEntry}
              onLongPress={onLongPressEntry}
            />
          ))}
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
        )}
      </TVMouseScrollArea>

      {showPagination && (
        <SpatialNavigationView
          key={`mal-pagination-${canGoPrev ? 'p' : 'np'}-${canGoNext ? 'n' : 'nn'}`}
          direction="vertical"
          style={malStyles.pageRail}
        >
          {canGoPrev && (
            <TVFocusable
              focusRef={prevButtonRef}
              autoFocus={autoFocusPrev}
              focusScale={1.03}
              accessibilityLabel={`Pagina precedente (${safePage - 1} di ${totalPages})`}
              onSelect={() => onPageChange(Math.max(1, safePage - 1), 'prev')}
              style={malStyles.pageRailButton}
              focusedStyle={malStyles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    malStyles.pageRailButtonInner,
                    isFocused && malStyles.pageRailButtonInnerFocused,
                  ]}
                >
                  <CaretLeft
                    size={18}
                    weight="bold"
                    color={isFocused ? theme.colors.focusRing : theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      malStyles.pageRailButtonText,
                      isFocused && malStyles.pageRailButtonTextFocused,
                    ]}
                  >
                    PREC
                  </Text>
                </View>
              )}
            </TVFocusable>
          )}

          <View
            style={malStyles.pageRailCounter}
            accessibilityLabel={`PAGINA ${safePage} DI ${totalPages} • ${entries.length} TITOLI`}
          >
            <Text style={malStyles.pageRailCounterCurrent}>{safePage}</Text>
            <View style={malStyles.pageRailDivider} />
            <Text style={malStyles.pageRailCounterTotal}>{totalPages}</Text>
          </View>

          {canGoNext && (
            <TVFocusable
              focusRef={nextButtonRef}
              autoFocus={autoFocusNext}
              focusScale={1.03}
              accessibilityLabel={`Pagina successiva (${safePage + 1} di ${totalPages})`}
              onSelect={() => onPageChange(Math.min(totalPages, safePage + 1), 'next')}
              style={malStyles.pageRailButton}
              focusedStyle={malStyles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    malStyles.pageRailButtonInner,
                    malStyles.pageRailNextInner,
                    isFocused && malStyles.pageRailButtonInnerFocused,
                  ]}
                >
                  <CaretRight
                    size={18}
                    weight="bold"
                    color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                  />
                  <Text
                    style={[
                      malStyles.pageRailButtonText,
                      malStyles.pageRailNextText,
                      isFocused && malStyles.pageRailButtonTextFocused,
                    ]}
                  >
                    SUCC
                  </Text>
                </View>
              )}
            </TVFocusable>
          )}
        </SpatialNavigationView>
      )}
    </SpatialNavigationView>
  );
};
