import React, { useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { AnimeCard } from '@/components';
import type { AnimeItem } from '@/types';
import { styles } from '../search.styles';

export interface SearchResultsGridProps {
  items: AnimeItem[];
  onSelectAnime: (item: AnimeItem) => void;
}

export const SearchResultsGrid: React.FC<SearchResultsGridProps> = ({
  items,
  onSelectAnime,
}) => {
  const { theme } = useUnistyles();
  const { width: windowWidth } = useWindowDimensions();

  // Dynamic available width for search results:
  // Layout offsets: 76 (sidebar) + 380 (keyboardColumn) + 32 (paddingLeft) + 56 (paddingRight) = 544
  // 16px safety clearance to prevent 1.05x focus scaling clipping at perimeter
  const availableGridWidth = useMemo(() => {
    return Math.max(300, windowWidth - (76 + 380 + theme.spacing.xl + theme.spacing.screenHorizontal + 16));
  }, [windowWidth, theme.spacing.xl, theme.spacing.screenHorizontal]);

  const chunkSize = 4;
  const GAP = 20;

  const cardWidth = useMemo(() => {
    const computed = Math.floor((availableGridWidth - (chunkSize - 1) * GAP) / chunkSize);
    // Guarantee positive card dimensions that fill availableGridWidth without overflowing
    return Math.max(60, computed);
  }, [availableGridWidth]);

  const cardHeight = useMemo(() => {
    return Math.round(cardWidth * 1.48);
  }, [cardWidth]);

  const resultRows = useMemo(() => {
    const rows: AnimeItem[][] = [];
    for (let i = 0; i < items.length; i += chunkSize) {
      rows.push(items.slice(i, i + chunkSize));
    }
    return rows;
  }, [items]);

  return (
    <SpatialNavigationView direction="vertical" style={styles.resultsGrid}>
      {resultRows.map((row, rIdx) => (
        <SpatialNavigationView
          key={`search-row-${rIdx}`}
          direction="horizontal"
                    style={styles.resultsRow}
        >
          {row.map((item) => (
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
                onSelect={onSelectAnime}
                width={cardWidth}
                height={cardHeight}
              />
            </View>
          ))}
        </SpatialNavigationView>
      ))}
    </SpatialNavigationView>
  );
};
