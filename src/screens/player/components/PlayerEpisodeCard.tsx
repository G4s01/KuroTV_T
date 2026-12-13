import React from 'react';
import { View, Text, StyleProp, ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { CheckCircle, TelevisionSimple } from 'phosphor-react-native';
import {
  SpatialNavigationFocusableView,
  DefaultFocus,
  SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';
import type { Episode } from '@/types';
import { styles } from '../player.styles';

export interface PlayerEpisodeCardProps {
  episode: Episode;
  isCurrent: boolean;
  isWatched: boolean;
  epThumb: string | null;
  isPlaceholder?: boolean;
  cardRef?: React.Ref<SpatialNavigationNodeRef>;
  focusedStyle?: StyleProp<ViewStyle>;
  onFocus: (episode: Episode) => void;
  onSelect: (episode: Episode) => void;
}

const SpatialFocusableView = SpatialNavigationFocusableView as unknown as React.ComponentType<
  React.ComponentProps<typeof SpatialNavigationFocusableView> & {
    ref?: React.Ref<SpatialNavigationNodeRef>;
    focusedStyle?: StyleProp<ViewStyle>;
  }
>;

export const PlayerEpisodeCard = React.memo<PlayerEpisodeCardProps>(
  ({
    episode,
    isCurrent,
    isWatched,
    epThumb,
    isPlaceholder = false,
    cardRef,
    focusedStyle = styles.noOuterBorderFocused,
    onFocus,
    onSelect,
  }) => {
    const { theme, rt } = useUnistyles();
    void rt.themeName;

    const content = (
      <SpatialFocusableView
        ref={isCurrent ? cardRef : undefined}
        style={styles.drawerEpCard}
        focusedStyle={focusedStyle}
        onSelect={() => onSelect(episode)}
        onFocus={() => {
          onFocus(episode);
        }}
      >
        {({ isFocused }) => (
          <View
            style={[
              styles.drawerEpInner,
              isCurrent && styles.drawerEpInnerActive,
              isFocused && styles.drawerEpInnerFocused,
            ]}
          >
            {isPlaceholder ? (
              <View style={styles.drawerEpFallback}>
                <Text numberOfLines={1} style={styles.drawerEpNumber}>
                  Episodio {episode.number}
                </Text>
              </View>
            ) : (
              <>
                {epThumb ? (
                  <Image
                    source={{ uri: epThumb }}
                    style={styles.drawerEpImage}
                    contentFit="cover"
                    cachePolicy="disk"
                  />
                ) : (
                  <View style={styles.drawerEpFallback}>
                    <TelevisionSimple
                      size={26}
                      color={theme.colors.textSecondary}
                      weight="duotone"
                    />
                  </View>
                )}

                {isWatched && (
                  <View style={styles.watchedBadge}>
                    <CheckCircle size={13} color={theme.colors.success} weight="fill" />
                  </View>
                )}

                <LinearGradient
                  colors={['transparent', theme.colors.scrimStrong]}
                  style={styles.drawerEpOverlay}
                >
                  <Text numberOfLines={1} style={styles.drawerEpNumber}>
                    Episodio {episode.number}
                  </Text>
                  {isCurrent && (
                    <Text numberOfLines={1} style={styles.drawerEpCurrentText}>
                      In riproduzione
                    </Text>
                  )}
                </LinearGradient>
              </>
            )}
          </View>
        )}
      </SpatialFocusableView>
    );

    if (isCurrent) {
      return <DefaultFocus enable={isCurrent}>{content}</DefaultFocus>;
    }

    return content;
  },
  (prevProps, nextProps) => {
    return (
      prevProps.episode.number === nextProps.episode.number &&
      prevProps.episode.id === nextProps.episode.id &&
      prevProps.isCurrent === nextProps.isCurrent &&
      prevProps.isWatched === nextProps.isWatched &&
      prevProps.epThumb === nextProps.epThumb &&
      prevProps.isPlaceholder === nextProps.isPlaceholder &&
      prevProps.cardRef === nextProps.cardRef &&
      prevProps.focusedStyle === nextProps.focusedStyle &&
      prevProps.onFocus === nextProps.onFocus &&
      prevProps.onSelect === nextProps.onSelect
    );
  },
);

PlayerEpisodeCard.displayName = 'PlayerEpisodeCard';
