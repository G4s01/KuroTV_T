import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, ActivityIndicator, useWindowDimensions } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
  type SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';
import { CaretLeft, CaretRight } from 'phosphor-react-native';
import { AnimeCard, TVFocusable, TVMouseScrollArea } from '@/components';
import type { AnimeItem } from '@/types';
import { chunkSearchRows, getSearchGridLayout } from '../helpers';
import { styles } from '../search.styles';

export type PaginationFocusTarget = 'prev' | 'next' | null;

export interface SearchResultsGridProps {
  items: AnimeItem[];
  currentPage?: number;
  totalPages?: number;
  isFetchingPage?: boolean;
  autoFocusFirstResult?: boolean;
  pendingPaginationFocus?: PaginationFocusTarget;
  onSelectAnime: (item: AnimeItem) => void;
  onFocusAnime?: (item: AnimeItem) => void;
  onSelectPage?: (nextPage: number, source: 'prev' | 'next') => void;
  onFocusResultsPanel?: () => void;
  onFocusResultCard?: () => void;
}

export const SearchResultsGrid: React.FC<SearchResultsGridProps> = React.memo(({
  items,
  currentPage = 1,
  totalPages = 1,
  isFetchingPage = false,
  autoFocusFirstResult = false,
  pendingPaginationFocus = null,
  onSelectAnime,
  onFocusAnime,
  onSelectPage,
  onFocusResultsPanel,
  onFocusResultCard,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const { width: windowWidth } = useWindowDimensions();

  const prevButtonRef = useRef<SpatialNavigationNodeRef | null>(null);
  const nextButtonRef = useRef<SpatialNavigationNodeRef | null>(null);

  const safeTotalPages = Math.max(totalPages, currentPage);
  const showPagination = Boolean(onSelectPage && (currentPage > 1 || safeTotalPages > 1));
  const canGoPrev = currentPage > 1;
  const canGoNext = currentPage < safeTotalPages;

  useEffect(() => {
    if (!pendingPaginationFocus) return;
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
    const timer = setTimeout(() => {
      targetRef.current?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [currentPage, canGoPrev, canGoNext, pendingPaginationFocus]);

  const { numColumns, cardWidth, cardHeight } = useMemo(
    () => getSearchGridLayout(windowWidth, theme.spacing.screenHorizontal, showPagination),
    [windowWidth, theme.spacing.screenHorizontal, showPagination],
  );

  const resultRows = useMemo(
    () => chunkSearchRows(items, numColumns),
    [items, numColumns],
  );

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
      key="search-results-outer"
      direction="horizontal"
      style={styles.resultsOuterContainer}
    >
      <TVMouseScrollArea style={styles.resultsScrollView}>
        {(scrollRef) => (
      <SpatialNavigationScrollView
        ref={scrollRef as any}
        key={`search-results-scroll-p${currentPage}`}
        offsetFromStart={24}
        style={styles.resultsScrollView}
        contentContainerStyle={styles.resultsScrollContent}
      >
        <SpatialNavigationView direction="vertical" alignInGrid style={styles.resultsGrid}>
          {resultRows.map((row, rIdx) => (
            <SpatialNavigationView
              key={`search-row-${rIdx}`}
              direction="horizontal"
              style={styles.resultsRow}
            >
              {row.map((item, colIdx) => (
                <View
                  key={item.id}
                  style={[
                    styles.cardWrapper,
                    {
                      width: cardWidth,
                      minHeight: Math.ceil(cardHeight * 1.05 + 6),
                      justifyContent: 'center',
                    },
                  ]}
                >
                  <AnimeCard
                    item={item}
                    autoFocus={
                      !pendingPaginationFocus &&
                      autoFocusFirstResult &&
                      rIdx === 0 &&
                      colIdx === 0
                    }
                    onSelect={onSelectAnime}
                    onFocus={(focusedItem) => {
                      onFocusResultCard?.();
                      onFocusResultsPanel?.();
                      onFocusAnime?.(focusedItem);
                    }}
                    width={cardWidth}
                    height={cardHeight}
                  />
                </View>
              ))}
            </SpatialNavigationView>
          ))}
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
        )}
      </TVMouseScrollArea>

      {showPagination && onSelectPage && (
        <SpatialNavigationView
          key={`search-pagination-${canGoPrev ? 'p' : 'np'}-${canGoNext ? 'n' : 'nn'}`}
          direction="vertical"
          style={styles.pageRail}
        >
          {canGoPrev && (
            <TVFocusable
              focusRef={prevButtonRef}
              autoFocus={autoFocusPrev}
              focusScale={1.03}
              accessibilityLabel={`Pagina precedente (${currentPage - 1} di ${safeTotalPages})`}
              onFocus={onFocusResultsPanel}
              onSelect={() => onSelectPage(Math.max(1, currentPage - 1), 'prev')}
              style={styles.pageRailButton}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.pageRailButtonInner,
                    isFocused && styles.pageRailButtonInnerFocused,
                  ]}
                >
                  <CaretLeft
                    size={18}
                    weight="bold"
                    color={isFocused ? theme.colors.focusRing : theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.pageRailButtonText,
                      isFocused && styles.pageRailButtonTextFocused,
                    ]}
                  >
                    PREC
                  </Text>
                </View>
              )}
            </TVFocusable>
          )}

          <View
            style={styles.pageRailCounter}
            accessibilityLabel={`PAGINA ${currentPage} DI ${safeTotalPages}`}
          >
            {isFetchingPage ? (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            ) : (
              <>
                <Text style={styles.pageRailCounterCurrent}>{currentPage}</Text>
                <View style={styles.pageRailDivider} />
                <Text style={styles.pageRailCounterTotal}>{safeTotalPages}</Text>
              </>
            )}
          </View>

          {canGoNext && (
            <TVFocusable
              focusRef={nextButtonRef}
              autoFocus={autoFocusNext}
              focusScale={1.03}
              accessibilityLabel={`Pagina successiva (${currentPage + 1} di ${safeTotalPages})`}
              onFocus={onFocusResultsPanel}
              onSelect={() => onSelectPage(currentPage + 1, 'next')}
              style={styles.pageRailButton}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.pageRailButtonInner,
                    styles.pageRailNextInner,
                    isFocused && styles.pageRailButtonInnerFocused,
                  ]}
                >
                  <CaretRight
                    size={18}
                    weight="bold"
                    color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                  />
                  <Text
                    style={[
                      styles.pageRailButtonText,
                      styles.pageRailNextText,
                      isFocused && styles.pageRailButtonTextFocused,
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
});

SearchResultsGrid.displayName = 'SearchResultsGrid';
