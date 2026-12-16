import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import {
  ListBullets,
  ArrowUp,
  TelevisionSimple,
} from 'phosphor-react-native';
import {
  SpatialNavigationRoot,
  SpatialNavigationScrollView,
  SpatialNavigationView,
  SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';
import { TVBadge, TVMouseScrollArea } from '@/components';
import type { Episode, EpisodeMetadata } from '@/types';
import { styles } from '../player.styles';
import { PlayerEpisodeCard } from './PlayerEpisodeCard';

const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient);

export const CARD_SLOT = 196; // 184 card width + 12 gap

export interface PlayerEpisodesDrawerProps {
  visible: boolean;
  isPrewarmed?: boolean;
  displayAnimeTitle: string;
  detailEpisodes: Episode[];
  safeDrawerBatchIndex?: number;
  totalDrawerBatches?: number;
  visibleDrawerEpisodes?: Episode[];
  currentEpisodeNumber: number;
  activeDrawerEpisode: Episode | null;
  activeDrawerThumbnail: string;
  activeDrawerTitle: string;
  activeDrawerSynopsis: string;
  activeDrawerDuration?: string;
  activeDrawerAirdate?: string;
  watchProgressMap: Map<number, boolean>;
  drawerMetadataMap: Record<number, EpisodeMetadata>;
  seriesFallbackThumbnail?: string;
  onClose: () => void;
  onSelectBatchIndex?: (batchIndex: number) => void;
  onFocusEpisode: (episode: Episode) => void;
  onSelectEpisode: (episode: Episode) => void;
}

export const PlayerEpisodesDrawer = React.memo<PlayerEpisodesDrawerProps>(({
  visible,
  isPrewarmed = false,
  displayAnimeTitle,
  detailEpisodes,
  safeDrawerBatchIndex,
  totalDrawerBatches,
  visibleDrawerEpisodes,
  currentEpisodeNumber,
  activeDrawerEpisode,
  activeDrawerThumbnail,
  activeDrawerTitle,
  activeDrawerSynopsis,
  activeDrawerDuration,
  activeDrawerAirdate,
  watchProgressMap,
  drawerMetadataMap,
  seriesFallbackThumbnail,
  onClose,
  onSelectBatchIndex,
  onFocusEpisode,
  onSelectEpisode,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  // Total continuous episodes
  const allEpisodes = useMemo<Episode[]>(() => {
    return detailEpisodes && detailEpisodes.length > 0
      ? detailEpisodes
      : (visibleDrawerEpisodes ?? []);
  }, [detailEpisodes, visibleDrawerEpisodes]);

  const targetEpNum = activeDrawerEpisode?.number ?? currentEpisodeNumber;

  // Lazy Persistent Mount:
  // Starts unmounted (null) until first open (visible === true) or background pre-warmed.
  // Once opened/warmed, it remains persistently mounted in the React tree across subsequent closes and opens
  // to eliminate the O(N^2) LRUD removeChildNode teardown loop for 1000+ episode series.
  const [prevVisible, setPrevVisible] = useState(visible);
  const [hasEverBeenVisible, setHasEverBeenVisible] = useState(visible || Boolean(isPrewarmed));
  const [scrollDuration, setScrollDuration] = useState<number>(0);

  const visibleRef = useRef(visible);

  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  useEffect(() => {
    if (isPrewarmed && !hasEverBeenVisible) {
      setHasEverBeenVisible(true);
    }
  }, [isPrewarmed, hasEverBeenVisible]);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setScrollDuration(0);
      if (!hasEverBeenVisible) {
        setHasEverBeenVisible(true);
      }
    }
  }

  // 1. Smooth, lightweight UI-thread entrance and exit animation (slide up / slide down + fade)
  const translateY = useSharedValue(350);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateY.value = withTiming(0, {
        duration: 160,
        easing: Easing.out(Easing.cubic),
      });
      opacity.value = withTiming(1, { duration: 150 });
    } else if (hasEverBeenVisible) {
      translateY.value = withTiming(350, {
        duration: 140,
        easing: Easing.in(Easing.cubic),
      });
      opacity.value = withTiming(0, { duration: 130 }, (finished) => {
        if (finished && !visibleRef.current) {
          // Exit transition completed while drawer is inactive
        }
      });
    }
  }, [visible, hasEverBeenVisible, translateY, opacity]);

  const animatedOverlayStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const animatedDrawerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const currentCardRef = useRef<SpatialNavigationNodeRef | null>(null);

  // Focus current playing episode card whenever the drawer opens or re-opens
  useEffect(() => {
    if (visible) {
      currentCardRef.current?.focus?.();
      const timer = setTimeout(() => {
        currentCardRef.current?.focus?.();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [visible, currentEpisodeNumber]);

  // 2. Initial instant scroll positioning on current episode (0ms at mount/open, 200ms after)
  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        setScrollDuration(200);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  // Memoize episode cards array to prevent re-mapping 1000+ episodes on secondary state changes
  const renderedEpisodeCards = useMemo(() => {
    if (!hasEverBeenVisible) return [];
    return allEpisodes.map((ep) => {
      const isCurrent = ep.number === currentEpisodeNumber;

      // Sliding window optimization:
      // For massive catalogs (> 60 episodes), window full card rendering to +/- 30 episodes
      // around target episode to avoid mounting 1000+ heavy React components at once.
      // Outside the window, render zero-cost layout placeholder of identical CARD_SLOT geometry.
      const isWithinRenderWindow =
        allEpisodes.length <= 60 ||
        isCurrent ||
        Math.abs(ep.number - targetEpNum) <= 30;

      const isWatched = Boolean(watchProgressMap.get(ep.number));
      // Cover window restricted to +/- 4 episodes (zero bitmap decoding outside window)
      const isWithinCoverWindow = Math.abs(ep.number - targetEpNum) <= 4;
      const epThumb = isWithinCoverWindow
        ? drawerMetadataMap[ep.number]?.thumbnail ||
          ep.thumbnail ||
          seriesFallbackThumbnail ||
          null
        : null;

      return (
        <PlayerEpisodeCard
          key={ep.id || String(ep.number)}
          episode={ep}
          isCurrent={isCurrent}
          cardRef={isCurrent ? currentCardRef : undefined}
          isWatched={isWatched}
          epThumb={epThumb}
          isPlaceholder={!isWithinRenderWindow}
          focusedStyle={styles.noOuterBorderFocused}
          onFocus={onFocusEpisode}
          onSelect={onSelectEpisode}
        />
      );
    });
  }, [
    hasEverBeenVisible,
    allEpisodes,
    currentEpisodeNumber,
    watchProgressMap,
    targetEpNum,
    drawerMetadataMap,
    seriesFallbackThumbnail,
    onFocusEpisode,
    onSelectEpisode,
  ]);

  if (!hasEverBeenVisible && !visible) return null;

  const previewThumb =
    activeDrawerThumbnail ||
    seriesFallbackThumbnail ||
    '';

  return (
    <Animated.View
      style={[styles.drawerOverlay, animatedOverlayStyle]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      <Pressable
        accessibilityLabel="Chiudi lista episodi"
        onPress={onClose}
        style={styles.overlayDismissArea}
      />
      <SpatialNavigationRoot isActive={visible}>
        <AnimatedLinearGradient
          colors={[
            'transparent',
            theme.colors.scrimMid,
            theme.colors.background,
          ]}
          style={[styles.drawerInner, animatedDrawerStyle]}
        >
          <SpatialNavigationView
            direction="vertical"
            key="drawer-vertical-container"
            style={{ flex: 1 }}
          >
            <View style={styles.drawerHeader}>
              <View style={styles.drawerTitleRow}>
                <ListBullets size={20} color={theme.colors.primary} weight="bold" />
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  adjustsFontSizeToFit
                  minimumFontScale={0.65}
                  style={styles.drawerTitle}
                >
                  Episodi • {displayAnimeTitle}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Nascondi lista episodi"
                onPress={onClose}
                style={styles.drawerCloseIconBtn}
              >
                <View style={styles.iconButtonInner}>
                  <ArrowUp
                    size={16}
                    color={theme.colors.textMuted}
                    weight="bold"
                  />
                </View>
              </Pressable>
            </View>

            {/* Focused Episode Description & Preview Showcase Section */}
            {activeDrawerEpisode && (
              <View style={styles.drawerPreviewSection}>
                <View style={styles.drawerPreviewThumbContainer}>
                  {previewThumb ? (
                    <Image
                      source={{ uri: previewThumb }}
                      style={styles.drawerPreviewThumb}
                      contentFit="cover"
                      cachePolicy="disk"
                    />
                  ) : (
                    <View style={styles.drawerPreviewFallback}>
                      <TelevisionSimple size={28} color={theme.colors.textMuted} />
                    </View>
                  )}
                  <LinearGradient
                    colors={['transparent', theme.colors.scrimStrong]}
                    style={styles.drawerPreviewGradient}
                  />
                </View>

                <View style={styles.drawerPreviewInfo}>
                  <View style={styles.drawerPreviewBadgesRow}>
                    <TVBadge
                      variant="primary"
                      size="sm"
                      label={`EPISODIO ${activeDrawerEpisode.number}`}
                    />
                    {activeDrawerDuration ? (
                      <TVBadge
                        variant="default"
                        size="sm"
                        label={activeDrawerDuration}
                      />
                    ) : null}
                    {activeDrawerAirdate ? (
                      <TVBadge
                        variant="subtle"
                        size="sm"
                        label={activeDrawerAirdate}
                      />
                    ) : null}
                    {activeDrawerEpisode.number === currentEpisodeNumber ? (
                      <TVBadge
                        variant="success"
                        size="sm"
                        label="IN RIPRODUZIONE"
                      />
                    ) : null}
                  </View>

                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    adjustsFontSizeToFit
                    minimumFontScale={0.5}
                    style={styles.drawerPreviewTitle}
                  >
                    {activeDrawerTitle}
                  </Text>

                  <Text numberOfLines={2} style={styles.drawerPreviewSynopsis}>
                    {activeDrawerSynopsis}
                  </Text>
                </View>
              </View>
            )}

            <TVMouseScrollArea horizontal showHoverArrows fillContainer>
              {(scrollRef) => (
              <SpatialNavigationScrollView
                ref={scrollRef as any}
                horizontal
                offsetFromStart={30}
                scrollDuration={scrollDuration}
                style={styles.drawerScrollView}
                contentContainerStyle={styles.drawerEpisodesStrip}
              >
                <SpatialNavigationView direction="horizontal" style={styles.drawerEpisodesRow}>
                  {renderedEpisodeCards}
                </SpatialNavigationView>
              </SpatialNavigationScrollView>
              )}
            </TVMouseScrollArea>
          </SpatialNavigationView>
        </AnimatedLinearGradient>
      </SpatialNavigationRoot>
    </Animated.View>
  );
});

PlayerEpisodesDrawer.displayName = 'PlayerEpisodesDrawer';
