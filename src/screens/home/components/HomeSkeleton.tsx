import React from 'react';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SkeletonBox, SkeletonText, SkeletonProvider, SkeletonCard } from '@/components';
import { styles } from '../home.styles';

export interface HomeSkeletonProps {
  showHero?: boolean;
  carouselRowsCount?: number;
}

/**
 * HomeSkeleton renders a lightweight TV-first placeholder for the KuroTV home screen.
 * It uses a single synchronized Reanimated worklet animating solely opacity to minimize
 * resource usage on low-end hardware like Fire TV Stick base.
 */
export const HomeSkeleton: React.FC<HomeSkeletonProps> = React.memo(({
  showHero = true,
  carouselRowsCount = 2,
}) => {
  const { theme } = useUnistyles();

  return (
    <SkeletonProvider>
      <View pointerEvents="none" style={{ flex: 1 }}>
        {showHero && (
          <View style={styles.skeletonHeroContainer}>
            {/* Tag badge placeholder */}
            <SkeletonBox width={100} height={20} borderRadius={theme.radius.xs} />

            {/* Title placeholder */}
            <SkeletonBox width="48%" height={28} borderRadius={theme.radius.sm} />

            {/* Synopsis placeholder lines */}
            <SkeletonText lines={3} height={12} gap={6} lastLineWidth="40%" />

            {/* Action buttons placeholder row (Guarda Ora, Dettagli, Salva) */}
            <View style={styles.skeletonButtonsRow}>
              <SkeletonBox width={148} height={38} borderRadius={theme.radius.md} />
              <SkeletonBox width={148} height={38} borderRadius={theme.radius.md} />
              <SkeletonBox width={148} height={38} borderRadius={theme.radius.md} />
            </View>

            {/* Featured mini-sliders strip */}
            <View style={styles.skeletonSlidersStrip}>
              {Array.from({ length: 4 }).map((_, idx) => (
                <SkeletonBox
                  key={`skel-slider-${idx}`}
                  width={118}
                  height={66}
                  borderRadius={theme.radius.sm}
                />
              ))}
            </View>
          </View>
        )}

        {/* Carousel rows placeholder */}
        {Array.from({ length: carouselRowsCount }).map((_, rIdx) => (
          <View key={`skel-carousel-${rIdx}`} style={styles.skeletonCarouselRow}>
            {/* Section title placeholder */}
            <SkeletonBox width={160} height={16} borderRadius={theme.radius.xs} />

            {/* Row of cards */}
            <View style={styles.skeletonCardsRow}>
              {Array.from({ length: 6 }).map((_, cIdx) => (
                <SkeletonCard
                  key={`skel-card-${rIdx}-${cIdx}`}
                  width={150}
                  height={220}
                  showBadge
                  showTitle
                />
              ))}
            </View>
          </View>
        ))}
      </View>
    </SkeletonProvider>
  );
});

HomeSkeleton.displayName = 'HomeSkeleton';
