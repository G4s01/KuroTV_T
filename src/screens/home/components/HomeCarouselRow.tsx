import React from 'react';
import { View, Text } from 'react-native';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { AnimeCard } from '@/components';
import type { AnimeItem } from '@/types';
import { styles } from '../home.styles';

export interface HomeCarouselRowProps {
  title: string;
  items: AnimeItem[];
  onSelect: (item: AnimeItem) => void;
  onFocus?: (item: AnimeItem) => void;
}

export const HomeCarouselRow: React.FC<HomeCarouselRowProps> = ({
  title,
  items,
  onSelect,
  onFocus,
}) => {
  return (
    <View style={styles.carouselSection}>
      <Text style={styles.carouselTitle}>{title}</Text>
      <SpatialNavigationScrollView
        horizontal
        offsetFromStart={20}
        style={styles.carouselScrollView}
        contentContainerStyle={styles.carouselContent}
      >
        <SpatialNavigationView
          direction="horizontal"
          style={styles.carouselRow}
        >
          {items.slice(0, 25).map((item) => (
            <View key={item.id} style={styles.cardWrapper}>
              <AnimeCard
                item={item}
                onSelect={onSelect}
                onFocus={onFocus}
                width={190}
                height={280}
              />
            </View>
          ))}
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
    </View>
  );
};
