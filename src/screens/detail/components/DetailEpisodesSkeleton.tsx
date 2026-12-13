import React from 'react';
import { View, Text } from 'react-native';
import { SkeletonBox, SkeletonProvider } from '@/components';
import { styles } from '../detail.styles';

export interface DetailEpisodesSkeletonProps {
  numColumns: number;
  cardWidth: number;
  cardHeight: number;
  rowsCount?: number;
  label?: string;
}

/**
 * DetailEpisodesSkeleton renders a low-overhead, 16:9 episode cards placeholder grid
 * matching the exact column chunking and layout of DetailEpisodeCard with zero layout shift.
 */
export const DetailEpisodesSkeleton: React.FC<DetailEpisodesSkeletonProps> = ({
  numColumns,
  cardWidth,
  cardHeight,
  rowsCount = 2,
  label = 'Caricamento episodi in corso...',
}) => {
  const rows = Array.from({ length: rowsCount });
  const cols = Array.from({ length: numColumns });

  return (
    <SkeletonProvider>
      <View style={styles.panelScrollView} pointerEvents="none">
        <View style={styles.skeletonStatusNotice}>
          <Text style={styles.emptyEpisodesSubtitle}>
            {label}
          </Text>
        </View>
        <View style={styles.skeletonEpisodeGrid}>
          {rows.map((_, rIdx) => (
            <View key={`skel-ep-row-${rIdx}`} style={styles.skeletonEpisodeRow}>
              {cols.map((_, cIdx) => (
                <View
                  key={`skel-ep-col-${cIdx}`}
                  style={[
                    styles.skeletonEpisodeCard,
                    { width: cardWidth, height: cardHeight },
                  ]}
                >
                  <SkeletonBox width="100%" height="100%" />
                  <View style={styles.skeletonEpisodeBadge}>
                    <SkeletonBox width={36} height={18} borderRadius={4} />
                  </View>
                  <View style={styles.skeletonEpisodeTitle}>
                    <SkeletonBox width="70%" height={12} borderRadius={3} />
                  </View>
                </View>
              ))}
            </View>
          ))}
        </View>
      </View>
    </SkeletonProvider>
  );
};
