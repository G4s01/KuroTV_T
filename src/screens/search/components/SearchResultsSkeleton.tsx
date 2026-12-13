import React, { useMemo } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SkeletonCard, SkeletonProvider } from '@/components';
import { getSearchGridLayout } from '../helpers';
import { styles } from '../search.styles';

export interface SearchResultsSkeletonProps {
  rowsCount?: number;
}

/**
 * SearchResultsSkeleton renders a responsive 2D grid of anime card skeletons
 * sharing exact layout and geometry with SearchResultsGrid via getSearchGridLayout to eliminate CLS.
 */
export const SearchResultsSkeleton: React.FC<SearchResultsSkeletonProps> = React.memo(({
  rowsCount = 2,
}) => {
  const { theme } = useUnistyles();
  const { width: windowWidth } = useWindowDimensions();

  const { numColumns, cardWidth, cardHeight, minRowHeight } = useMemo(
    () => getSearchGridLayout(windowWidth, theme.spacing.screenHorizontal),
    [windowWidth, theme.spacing.screenHorizontal],
  );

  const rows = useMemo(() => Array.from({ length: rowsCount }), [rowsCount]);
  const cols = useMemo(() => Array.from({ length: numColumns }), [numColumns]);

  return (
    <SkeletonProvider>
      <View pointerEvents="none">
        <View style={styles.skeletonStatusContainer}>
          <Text style={styles.loadingMessage}>
            Ricerca in corso su AnimeWorld...
          </Text>
        </View>

        <View style={styles.resultsGrid}>
          {rows.map((_, rIdx) => (
            <View key={`skel-search-row-${rIdx}`} style={styles.resultsRow}>
              {cols.map((_, cIdx) => (
                <View
                  key={`skel-search-col-${cIdx}`}
                  style={[
                    styles.cardWrapper,
                    {
                      width: cardWidth,
                      minHeight: minRowHeight,
                      justifyContent: 'center',
                    },
                  ]}
                >
                  <SkeletonCard
                    width={cardWidth}
                    height={cardHeight}
                    showBadge
                    showTitle
                  />
                </View>
              ))}
            </View>
          ))}
        </View>
      </View>
    </SkeletonProvider>
  );
});

SearchResultsSkeleton.displayName = 'SearchResultsSkeleton';
