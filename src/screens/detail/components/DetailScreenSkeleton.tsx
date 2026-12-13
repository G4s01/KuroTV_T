import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import {
  SkeletonBox,
  SkeletonText,
  SkeletonProvider,
} from '@/components';
import { styles } from '../detail.styles';
import { DetailEpisodesSkeleton } from './DetailEpisodesSkeleton';

export interface DetailScreenSkeletonProps {
  initialTitle?: string;
}

/**
 * DetailScreenSkeleton renders the full 10-foot TV split-screen skeleton layout
 * matching DetailHeroPanel on the left and DetailEpisodesGrid on the right.
 * It is completely non-interactive and uses a single UI-thread opacity worklet.
 */
export const DetailScreenSkeleton: React.FC<DetailScreenSkeletonProps> = ({
  initialTitle,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const { width: windowWidth } = useWindowDimensions();

  // Dynamic available width for right panel matching DetailEpisodesGrid (40% left / 60% right, 156+10 target)
  const availableGridWidth = Math.max(300, windowWidth * 0.60 - 88);
  const numColumns = Math.max(
    2,
    Math.min(6, Math.floor((availableGridWidth + 10) / (156 + 10))),
  );
  const cardWidth = Math.floor(
    (availableGridWidth - (numColumns - 1) * 10) / numColumns,
  );
  const cardHeight = Math.max(88, Math.round((cardWidth * 9) / 16));

  return (
    <SkeletonProvider>
      <View style={styles.splitLayout} pointerEvents="none">
        {/* LEFT PANEL */}
        <View style={styles.leftPanel}>
          <View style={styles.panelScrollView}>
            <View style={styles.leftScrollContent}>
              {/* Poster and 4 vertical column action buttons row */}
              <View style={styles.posterRow}>
                <View style={styles.posterContainer}>
                  <SkeletonBox width="100%" height="100%" borderRadius={theme.radius.md} />
                </View>

                <View style={styles.posterActionsColumn}>
                  <SkeletonBox width="100%" height={34} borderRadius={theme.radius.sm} />
                  <SkeletonBox width="100%" height={34} borderRadius={theme.radius.sm} />
                  <SkeletonBox width="100%" height={34} borderRadius={theme.radius.sm} />
                  <SkeletonBox width="100%" height={34} borderRadius={theme.radius.sm} />
                </View>
              </View>

              {/* Title placeholder */}
              <View style={{ marginBottom: theme.spacing.sm }}>
                <SkeletonBox
                  width={initialTitle ? '90%' : '80%'}
                  height={22}
                  borderRadius={6}
                />
              </View>

              {/* Synopsis container */}
              <View style={{ marginTop: theme.spacing.xs, marginBottom: theme.spacing.md }}>
                <SkeletonText lines={4} height={12} gap={5} lastLineWidth="55%" />
              </View>

              {/* Info table placeholder ("DETTAGLI & SCHEDA TECNICA") */}
              <View style={styles.infoTableSection}>
                <SkeletonBox width="65%" height={14} borderRadius={4} />
                <SkeletonBox width="100%" height={168} borderRadius={theme.radius.md} />
              </View>

              {/* External link buttons placeholder (MYANIMELIST & ANILIST) */}
              <View style={styles.externalLinksRow}>
                <SkeletonBox width="48%" height={40} borderRadius={theme.radius.md} />
                <SkeletonBox width="48%" height={40} borderRadius={theme.radius.md} />
              </View>
            </View>
          </View>
        </View>

        {/* RIGHT PANEL */}
        <View style={styles.rightPanel}>
          {/* Header row */}
          <View style={styles.rightHeader}>
            <View style={styles.episodesCountRow}>
              <SkeletonBox width={80} height={18} borderRadius={4} />
              <SkeletonBox width={64} height={14} borderRadius={4} />
            </View>

            {/* Batch tabs placeholder */}
            <View style={{ height: 38, justifyContent: 'center' }}>
              <SkeletonBox width={200} height={28} borderRadius={theme.radius.full} />
            </View>
          </View>

          {/* Episode Grid Skeleton */}
          <DetailEpisodesSkeleton
            numColumns={numColumns}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            rowsCount={3}
          />
        </View>
      </View>
    </SkeletonProvider>
  );
};
