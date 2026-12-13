import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Play, CheckCircle, TelevisionSimple } from 'phosphor-react-native';
import { TVFocusable } from '@/components';
import type { Episode } from '@/types';
import { styles } from '../detail.styles';

export interface DetailEpisodeCardProps {
  episode: Episode;
  cardWidth: number;
  cardHeight: number;
  isAutoFocusTarget?: boolean;
  progressPercent?: number;
  epThumbnail: string | null;
  epTitle: string;
  onFocus: (episode: Episode) => void;
  onSelect: (episode: Episode) => void;
}

export const DetailEpisodeCard: React.FC<DetailEpisodeCardProps> = React.memo(({
  episode,
  cardWidth,
  cardHeight,
  isAutoFocusTarget = false,
  progressPercent,
  epThumbnail,
  epTitle,
  onFocus,
  onSelect,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const hasProgress = progressPercent !== undefined;
  const isCompleted = hasProgress && progressPercent >= 90;

  const cardGradientColors = useMemo<[string, string, string]>(
    () => [theme.colors.scrimStart, 'transparent', theme.colors.scrimStrong],
    [theme.colors.scrimStart, theme.colors.scrimStrong],
  );

  return (
    <TVFocusable
      key={episode.id || `ep-${episode.number}`}
      autoFocus={isAutoFocusTarget}
      onFocus={() => onFocus(episode)}
      onSelect={() => onSelect(episode)}
      style={[
        styles.episodeCard,
        { width: cardWidth, height: cardHeight },
      ]}
      focusedStyle={styles.noOuterBorderFocused}
    >
      {({ isFocused }) => (
        <View
          style={[
            styles.episodeCardInner,
            isFocused && styles.episodeCardFocused,
          ]}
        >
          {epThumbnail ? (
            <Image
              source={{ uri: epThumbnail }}
              style={styles.episodeCardImage}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          ) : (
            <View style={styles.episodeCardFallback}>
              <TelevisionSimple
                size={28}
                color={theme.colors.textMuted}
                weight="duotone"
              />
            </View>
          )}

          <LinearGradient
            colors={cardGradientColors}
            locations={[0, 0.45, 1]}
            style={styles.episodeCardGradient}
          />

          <View style={styles.episodeCardContent}>
            <View style={styles.episodeTopRow}>
              <View
                style={[
                  styles.episodeNumBadge,
                  isFocused && styles.episodeNumBadgeFocused,
                ]}
              >
                <Text style={styles.episodeNumText}>
                  EP {episode.number}
                </Text>
              </View>

              {isCompleted ? (
                <CheckCircle
                  size={18}
                  weight="fill"
                  color={theme.colors.success}
                />
              ) : (
                <Play
                  size={18}
                  weight={isFocused ? 'fill' : 'regular'}
                  color={
                    isFocused
                      ? theme.colors.focusRing
                      : theme.colors.textSecondary
                  }
                />
              )}
            </View>

            <View style={styles.episodeBottomContent}>
              <Text
                numberOfLines={1}
                style={[
                  styles.episodeTitle,
                  isFocused && styles.episodeTitleFocused,
                ]}
              >
                {epTitle}
              </Text>

              {/* Watch progress bar indicator */}
              {hasProgress ? (
                <View style={styles.progressBarContainer}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${Math.min(
                          100,
                          progressPercent,
                        )}%`,
                      },
                    ]}
                  />
                </View>
              ) : null}
            </View>
          </View>
        </View>
      )}
    </TVFocusable>
  );
});

DetailEpisodeCard.displayName = 'DetailEpisodeCard';
