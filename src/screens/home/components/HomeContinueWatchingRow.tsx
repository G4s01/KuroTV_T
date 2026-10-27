import React from 'react';
import { View, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { useUnistyles } from 'react-native-unistyles';
import { TVFocusable } from '@/components';
import type { ContinueWatchingItem } from '@/services';
import { styles } from '../home.styles';

export interface HomeContinueWatchingRowProps {
  items: ContinueWatchingItem[];
  onResume: (item: ContinueWatchingItem) => void;
  onRemove?: (item: ContinueWatchingItem) => void;
}

export const HomeContinueWatchingRow: React.FC<HomeContinueWatchingRowProps> = ({
  items,
  onResume,
  onRemove: _onRemove,
}) => {
  const { theme } = useUnistyles();

  return (
    <View style={styles.continueSection}>
      <Text style={styles.carouselTitle}>Continua a Guardare</Text>
      <SpatialNavigationScrollView
        horizontal
        offsetFromStart={20}
        style={styles.continueScrollView}
        contentContainerStyle={styles.continueStrip}
      >
        <SpatialNavigationView
          direction="horizontal"
          style={styles.continueRow}
        >
          {items.map((item) => (
            <TVFocusable
              key={`${item.animeId}-${item.episodeNumber}`}
              onSelect={() => onResume(item)}
              style={styles.continueCard}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.continueCardInner,
                    isFocused && styles.continueCardFocused,
                  ]}
                >
                  <Image
                    source={{ uri: item.thumbnail }}
                    style={styles.continueCardImage}
                    contentFit="cover"
                    cachePolicy="disk"
                  />
                  <View style={styles.continueProgressBackground}>
                    <View
                      style={[
                        styles.continueProgressBar,
                        {
                          width: `${Math.min(100, Math.max(0, item.percentage))}%`,
                        },
                      ]}
                    />
                  </View>
                  <LinearGradient
                    colors={['transparent', theme.colors.overlay]}
                    style={styles.continueOverlay}
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.65}
                      style={styles.continueTitle}
                    >
                      {item.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.continueEpisode}>
                      Ep. {item.episodeNumber} • {item.percentage}%
                    </Text>
                  </LinearGradient>
                </View>
              )}
            </TVFocusable>
          ))}
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
    </View>
  );
};
