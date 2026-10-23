import React from 'react';
import { View, Text, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native-unistyles';
import { TVFocusable } from './tv-focusable';
import { AnimeItem } from '@/types';

interface AnimeCardProps {
  item: AnimeItem;
  onSelect: (item: AnimeItem) => void;
  onFocus?: (item: AnimeItem) => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
  width?: number;
  height?: number;
}

export const AnimeCard: React.FC<AnimeCardProps> = ({
  item,
  onSelect,
  onFocus,
  onBlur,
  autoFocus,
  style,
  width = 200,
  height = 300,
}) => {
  // Determine audio badge
  const lowerAudio = (item.audio || '').toLowerCase();
  const lowerTitle = (item.title || '').toLowerCase();
  const isDub = lowerAudio.includes('ita') || lowerTitle.includes('(ita)') || lowerTitle.includes(' ita');
  const isSub = lowerAudio.includes('sub') || lowerTitle.includes('sub');
  const audioBadge = item.badge || (isDub ? 'DUB ITA' : isSub ? 'SUB ITA' : undefined);

  // Status badge
  const isOngoing =
    item.status?.toLowerCase().includes('ongoing') ||
    item.status?.toLowerCase().includes('corso');

  return (
    <TVFocusable
      onSelect={() => onSelect(item)}
      onFocus={() => onFocus?.(item)}
      onBlur={onBlur}
      autoFocus={autoFocus}
      style={[styles.cardContainer, { width, height }, style]}
    >
      {({ isFocused }) => (
        <View style={[styles.innerContainer, isFocused && styles.innerContainerFocused]}>
          <Image
            source={{ uri: item.thumbnail }}
            style={styles.image}
            contentFit="cover"
            cachePolicy="disk"
            transition={300}
          />

          {/* Badges Overlay at Top */}
          <View style={styles.topBadgesRow}>
            {item.rank ? (
              <View style={styles.rankBadge}>
                <Text style={styles.rankBadgeText}>{item.rank}</Text>
              </View>
            ) : null}

            {audioBadge ? (
              <View
                style={[
                  styles.audioBadge,
                  isDub ? styles.audioBadgeDub : styles.audioBadgeSub,
                ]}
              >
                <Text style={styles.audioBadgeText}>{audioBadge}</Text>
              </View>
            ) : null}

            {isOngoing ? (
              <View style={styles.statusBadge}>
                <View style={styles.ongoingDot} />
                <Text style={styles.statusBadgeText}>IN CORSO</Text>
              </View>
            ) : null}
          </View>

          {/* Gradient & Title Overlay at Bottom */}
          <LinearGradient
            colors={
              isFocused
                ? ['transparent', 'rgba(0, 0, 0, 0.5)', 'rgba(0, 0, 0, 0.98)']
                : ['transparent', 'rgba(0, 0, 0, 0.3)', 'rgba(0, 0, 0, 0.88)']
            }
            locations={[0.3, 0.65, 1.0]}
            style={styles.gradientOverlay}
          >
            <Text
              numberOfLines={2}
              style={[styles.title, isFocused && styles.titleFocused]}
            >
              {item.title}
            </Text>
            {item.genres && item.genres.length > 0 && (
              <Text numberOfLines={1} style={styles.genreText}>
                {item.genres.join(' • ')}
              </Text>
            )}
          </LinearGradient>
        </View>
      )}
    </TVFocusable>
  );
};

const styles = StyleSheet.create((theme) => ({
  cardContainer: {
    borderRadius: theme.radius.md,
  },
  innerContainer: {
    flex: 1,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    backgroundColor: theme.colors.card,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  innerContainerFocused: {
    borderColor: theme.colors.focusRing,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  topBadgesRow: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  rankBadge: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  rankBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  audioBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  audioBadgeDub: {
    backgroundColor: theme.colors.primary,
  },
  audioBadgeSub: {
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  audioBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  ongoingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  statusBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  gradientOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '60%',
    justifyContent: 'flex-end',
    padding: theme.spacing.md,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  titleFocused: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  genreText: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 12,
    marginTop: 4,
  },
}));
