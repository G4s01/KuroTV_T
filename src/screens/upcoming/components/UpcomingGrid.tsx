import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { AnimeCard, TVBadge } from '@/components';
import type { AnimeItem } from '@/types';
import { chunkUpcomingRows } from '../helpers';
import { upcomingStyles as styles } from '../upcoming.styles';

export interface UpcomingGridProps {
  items: AnimeItem[];
  page: number;
  numColumns: number;
  cardWidth: number;
  cardHeight: number;
  minRowHeight: number;
  onSelectItem: (item: AnimeItem) => void;
  onFocusItem: (item: AnimeItem) => void;
}

export const UpcomingGrid: React.FC<UpcomingGridProps> = React.memo(({
  items,
  page,
  numColumns,
  cardWidth,
  cardHeight,
  minRowHeight,
  onSelectItem,
  onFocusItem,
}) => {
  const rows = useMemo(() => chunkUpcomingRows(items, numColumns), [items, numColumns]);

  return (
    <View style={styles.gridSection}>
      <View style={styles.headerMetaRow}>
        <Text style={styles.sectionLabel}>CATALOGO IN ARRIVO</Text>
        <TVBadge label={`${items.length} TITOLI`} variant="default" size="sm" />
      </View>

      <SpatialNavigationView
        key={`upcoming-grid-p${page}`}
        direction="vertical"
        alignInGrid
        style={styles.gridContainer}
      >
        {rows.map((rowItems, rowIndex) => (
          <SpatialNavigationView
            key={`upcoming-p${page}-row-${rowIndex}`}
            direction="horizontal"
            style={{ ...styles.gridRow, minHeight: minRowHeight }}
          >
            {rowItems.map((item, colIndex) => (
              <View key={`${item.id}-${colIndex}`} style={styles.cardSlot}>
                <AnimeCard
                  item={item}
                  onSelect={onSelectItem}
                  onFocus={onFocusItem}
                  width={cardWidth}
                  height={cardHeight}
                  autoFocus={rowIndex === 0 && colIndex === 0}
                />
              </View>
            ))}
          </SpatialNavigationView>
        ))}
      </SpatialNavigationView>
    </View>
  );
});

UpcomingGrid.displayName = 'UpcomingGrid';
