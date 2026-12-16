import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Image, type ImageLoadEventData } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import {
  SpatialNavigationNode,
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { Play, Info, Heart, Star, Sparkle } from 'phosphor-react-native';
import { TVFocusable, TVMouseScrollArea } from '@/components';
import type { AnimeItem } from '@/types';
import { styles } from '../home.styles';

// Bounded memory cache for aspect ratios to eliminate layout flashes without unbounded growth
const MAX_ASPECT_RATIOS_CACHE_SIZE = 100;
const aspectRatiosCache = new Map<string, number>();

const cacheAspectRatio = (url: string, ratio: number): void => {
  if (aspectRatiosCache.has(url)) {
    aspectRatiosCache.delete(url);
  } else if (aspectRatiosCache.size >= MAX_ASPECT_RATIOS_CACHE_SIZE) {
    const oldestKey = aspectRatiosCache.keys().next().value;
    if (oldestKey) aspectRatiosCache.delete(oldestKey);
  }
  aspectRatiosCache.set(url, ratio);
};

const getInitialAspectRatio = (url?: string): number | undefined => {
  if (!url) return undefined;
  if (aspectRatiosCache.has(url)) return aspectRatiosCache.get(url);
  // Heuristic: TMDB backdrops are native 16:9 widescreen
  if (url.includes('image.tmdb.org/')) {
    return 1.78;
  }
  // Heuristic: AniList banners are ultra-wide (~4.75:1)
  if (url.includes('/banner/')) {
    return 4.75;
  }
  // AnimeWorld sliders are ultra-wide (~2.4:1)
  if (url.includes('/sliders/') || url.includes('/slider/')) {
    return 2.4;
  }
  // AnimeWorld backdrops are widescreen landscape
  if (url.includes('/backdrop/')) {
    return 1.78;
  }
  // AnimeWorld posters and covers are portrait
  if (url.includes('/posters/') || url.includes('/cover/')) {
    return 0.67;
  }
  return undefined;
};

// Dynamic Fullscreen Hero Backdrop with Flash-Free Dual-Slot Reanimated Crossfade & Aspect-Ratio Adaptation
export const HeroBackdrop: React.FC<{ imageUrl?: string }> = ({ imageUrl }) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  // Two persistent alternating slots ensure the outgoing image is never unmounted/re-keyed during crossfade
  const [slots, setSlots] = useState<{ urls: [string, string]; activeSlot: 0 | 1 }>({
    urls: [imageUrl || '', ''],
    activeSlot: 0,
  });
  const [aspectRatios, setAspectRatios] = useState<Record<string, number>>(() => {
    const initRatio = getInitialAspectRatio(imageUrl);
    return imageUrl && initRatio ? { [imageUrl]: initRatio } : {};
  });

  const slot0Opacity = useSharedValue(imageUrl ? 1 : 0);
  const slot1Opacity = useSharedValue(0);
  const activeUrlRef = useRef<string>(imageUrl || '');
  const activeSlotRef = useRef<0 | 1>(0);
  const pendingFadeSlotRef = useRef<0 | 1 | null>(null);
  const clearPrevTimerRef = useRef<NodeJS.Timeout | null>(null);
  const fallbackRevealTimerRef = useRef<NodeJS.Timeout | null>(null);

  const startCrossfadeIn = useCallback(
    (targetSlot: 0 | 1) => {
      if (fallbackRevealTimerRef.current) {
        clearTimeout(fallbackRevealTimerRef.current);
        fallbackRevealTimerRef.current = null;
      }
      pendingFadeSlotRef.current = null;

      const anim = targetSlot === 0 ? slot0Opacity : slot1Opacity;
      anim.set(withTiming(1, { duration: 320 }));

      const otherSlot: 0 | 1 = targetSlot === 0 ? 1 : 0;
      if (clearPrevTimerRef.current) clearTimeout(clearPrevTimerRef.current);
      clearPrevTimerRef.current = setTimeout(() => {
        const otherAnim = otherSlot === 0 ? slot0Opacity : slot1Opacity;
        otherAnim.set(0);
        setSlots((prev) => {
          if (!prev.urls[otherSlot] || prev.activeSlot !== targetSlot) return prev;
          const nextUrls: [string, string] = [prev.urls[0], prev.urls[1]];
          nextUrls[otherSlot] = '';
          return { ...prev, urls: nextUrls };
        });
      }, 360);
    },
    [slot0Opacity, slot1Opacity],
  );

  const handleImageLoad = useCallback((event: ImageLoadEventData, url: string, slotIndex: 0 | 1) => {
    const { width, height } = event.source;
    if (width && height) {
      const ratio = width / height;
      cacheAspectRatio(url, ratio);
      setAspectRatios((prev) => (prev[url] === ratio ? prev : { ...prev, [url]: ratio }));
    }
    if (pendingFadeSlotRef.current === slotIndex && activeUrlRef.current === url) {
      startCrossfadeIn(slotIndex);
    }
  }, [startCrossfadeIn]);

  useEffect(() => {
    if (clearPrevTimerRef.current) {
      clearTimeout(clearPrevTimerRef.current);
      clearPrevTimerRef.current = null;
    }
    if (fallbackRevealTimerRef.current) {
      clearTimeout(fallbackRevealTimerRef.current);
      fallbackRevealTimerRef.current = null;
    }

    if (!imageUrl) {
      // Focus left featured content: smoothly fade out active slot to theme background
      activeUrlRef.current = '';
      pendingFadeSlotRef.current = null;
      slot0Opacity.set(withTiming(0, { duration: 350 }));
      slot1Opacity.set(withTiming(0, { duration: 350 }));
      clearPrevTimerRef.current = setTimeout(() => {
        setSlots((prev) => ({ ...prev, urls: ['', ''] }));
      }, 360);
      return;
    }

    if (imageUrl !== activeUrlRef.current) {
      const nextSlot: 0 | 1 = activeSlotRef.current === 0 ? 1 : 0;
      const hadPrevious = Boolean(activeUrlRef.current);
      activeUrlRef.current = imageUrl;
      activeSlotRef.current = nextSlot;
      pendingFadeSlotRef.current = nextSlot;

      const nextAnim = nextSlot === 0 ? slot0Opacity : slot1Opacity;
      nextAnim.set(0);

      setSlots((prev) => {
        const nextUrls: [string, string] = [prev.urls[0], prev.urls[1]];
        nextUrls[nextSlot] = imageUrl;
        return { urls: nextUrls, activeSlot: nextSlot };
      });

      // Safety fallback in case onLoad was served synchronously or fails silently
      fallbackRevealTimerRef.current = setTimeout(() => {
        if (pendingFadeSlotRef.current === nextSlot && activeUrlRef.current === imageUrl) {
          startCrossfadeIn(nextSlot);
        }
      }, hadPrevious ? 120 : 60);
    }
  }, [imageUrl, slot0Opacity, slot1Opacity, startCrossfadeIn]);

  useEffect(() => {
    return () => {
      if (clearPrevTimerRef.current) clearTimeout(clearPrevTimerRef.current);
      if (fallbackRevealTimerRef.current) clearTimeout(fallbackRevealTimerRef.current);
    };
  }, []);

  const slot0AnimatedStyle = useAnimatedStyle(() => ({
    opacity: slot0Opacity.value,
  }));

  const slot1AnimatedStyle = useAnimatedStyle(() => ({
    opacity: slot1Opacity.value,
  }));

  const renderBackdropLayer = (url: string, slotIndex: 0 | 1) => {
    if (!url) return null;
    const ratio = aspectRatios[url] ?? getInitialAspectRatio(url);
    // A widescreen banner has ratio >= 1.35. A cover/poster has ratio < 1.35.
    const isLandscape = ratio ? ratio >= 1.35 : false;

    if (isLandscape) {
      // Standard 16:9 / 16:10 widescreen (1.6..2.0) fits the 16:9 viewport cleanly edge-to-edge without zoom or distortion
      if (ratio !== undefined && ratio >= 1.6 && ratio <= 2.0) {
        return (
          <View key={url} style={StyleSheet.absoluteFill}>
            <Image
              source={{ uri: url }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition="center"
              cachePolicy="memory-disk"
              onLoad={(e) => handleImageLoad(e, url, slotIndex)}
            />
          </View>
        );
      }

      // Ultra-wide (> 2.0, e.g. AniList/AnimeWorld wide banners) or narrower landscape (1.35..1.6):
      // Fill screen seamlessly with ambient blurred layer + sharp uncropped original image without zooming or distorting
      const isUltraWide = ratio !== undefined && ratio > 2.0;
      return (
        <View key={url} style={StyleSheet.absoluteFill}>
          <Image
            source={{ uri: url }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition="center"
            blurRadius={28}
            cachePolicy="memory-disk"
            onLoad={(e) => handleImageLoad(e, url, slotIndex)}
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: theme.colors.scrimStart },
            ]}
          />
          <Image
            source={{ uri: url }}
            style={
              isUltraWide
                ? [styles.adaptedWideBannerImage, { aspectRatio: ratio }]
                : StyleSheet.absoluteFill
            }
            contentFit="contain"
            contentPosition="center"
            cachePolicy="memory-disk"
          />
        </View>
      );
    }

    // Adapted Cover: Ambient blurred fill across entire screen (Zero Borders) + sharp adapted cover on the right (Totality)
    return (
      <View key={url} style={StyleSheet.absoluteFill}>
        {/* Ambient blurred background layer: guarantees 100% screen coverage without any black borders */}
        <Image
          source={{ uri: url }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="center"
          blurRadius={28}
          cachePolicy="memory-disk"
          onLoad={(e) => handleImageLoad(e, url, slotIndex)}
        />
        {/* Subtle ambient darkening tint */}
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: theme.colors.scrimStart },
          ]}
        />
        {/* Sharp adapted cover seen in its entirety on the right side */}
        <View style={styles.adaptedCoverContainer}>
          <Image
            source={{ uri: url }}
            style={styles.adaptedCoverImage}
            contentFit="contain"
            contentPosition="center"
            cachePolicy="memory-disk"
          />
        </View>
      </View>
    );
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Persistent Slot 0 */}
      <Animated.View
        key="backdrop-slot-0"
        style={[
          StyleSheet.absoluteFill,
          { zIndex: slots.activeSlot === 0 ? 2 : 1 },
          slot0AnimatedStyle,
        ]}
      >
        {slots.urls[0] ? renderBackdropLayer(slots.urls[0], 0) : null}
      </Animated.View>

      {/* Persistent Slot 1 */}
      <Animated.View
        key="backdrop-slot-1"
        style={[
          StyleSheet.absoluteFill,
          { zIndex: slots.activeSlot === 1 ? 2 : 1 },
          slot1AnimatedStyle,
        ]}
      >
        {slots.urls[1] ? renderBackdropLayer(slots.urls[1], 1) : null}
      </Animated.View>

      {/* Vertical vignette gradient */}
      <LinearGradient
        colors={['transparent', theme.colors.scrimStart, theme.colors.background]}
        locations={[0, 0.55, 0.95]}
        style={[StyleSheet.absoluteFill, { zIndex: 3 }]}
      />

      {/* Horizontal contrast gradient for UI text on the left */}
      <LinearGradient
        colors={[theme.colors.scrimStrong, theme.colors.scrimStart, 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.65, y: 0 }}
        locations={[0, 0.45, 1.0]}
        style={[StyleSheet.absoluteFill, { zIndex: 4 }]}
      />
    </View>
  );
};

export interface HomeHeroProps {
  focusedAnime: AnimeItem | null;
  backdropImageUrl: string;
  aniListData?: any;
  isFav: boolean;
  sliders?: AnimeItem[];
  onPlay: (anime: AnimeItem) => void;
  onDetail: (anime: AnimeItem) => void;
  onToggleFavorite: () => void;
  onFocusSlider: (anime: AnimeItem) => void;
  onSelectSlider: (anime: AnimeItem) => void;
  onFocusAction?: () => void;
}

export const HomeHero: React.FC<HomeHeroProps> = ({
  focusedAnime,
  backdropImageUrl: _backdropImageUrl,
  aniListData,
  isFav,
  sliders = [],
  onPlay,
  onDetail,
  onToggleFavorite,
  onFocusSlider,
  onSelectSlider,
  onFocusAction,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const heroTitleFontSize = useMemo(() => {
    const title = focusedAnime?.title || 'Seleziona un titolo';
    const len = title.length;
    if (len > 90) return 13;
    if (len > 70) return 15;
    if (len > 55) return 17;
    if (len > 40) return 20;
    if (len > 28) return 23;
    return 26;
  }, [focusedAnime?.title]);

  const scoreText = aniListData?.averageScore
    ? `${(aniListData.averageScore / 10).toFixed(1)}`
    : focusedAnime?.score
      ? `${focusedAnime.score}`
      : null;

  const studioText = aniListData?.studios?.[0];
  const yearText = aniListData?.seasonYear || focusedAnime?.releaseYear;

  const statusText = useMemo(() => {
    const rawStatus = focusedAnime?.status || aniListData?.status;
    if (!rawStatus) return null;
    const lower = rawStatus.toLowerCase();
    if (lower.includes('ongoing') || lower.includes('corso') || lower.includes('releasing')) {
      return 'IN CORSO';
    }
    if (lower.includes('finished') || lower.includes('finito') || lower.includes('completato')) {
      return 'FINITO';
    }
    return rawStatus.toUpperCase();
  }, [focusedAnime?.status, aniListData?.status]);

  const slidersKey = useMemo(
    () => sliders.map((item) => item.id).join('|'),
    [sliders],
  );

  return (
    <View style={styles.heroSection}>
      {/* Badge Row: Valutazione, Anno, Stato, Studio */}
      <View style={styles.badgeRow}>
        <View style={styles.featuredBadge}>
          <Sparkle size={12} color={theme.colors.textOnPrimary} weight="fill" />
          <Text style={styles.featuredBadgeText}>IN PRIMA VISIONE</Text>
        </View>

        {scoreText ? (
          <View style={styles.metaBadge}>
            <Star size={12} color={theme.colors.warning} weight="fill" />
            <Text style={styles.metaBadgeText}>{scoreText}</Text>
          </View>
        ) : null}

        {yearText ? (
          <View style={styles.metaBadge}>
            <Text style={styles.metaBadgeText}>{yearText}</Text>
          </View>
        ) : null}

        {statusText ? (
          <View style={styles.metaBadge}>
            <Text style={styles.metaBadgeText}>{statusText}</Text>
          </View>
        ) : null}

        {studioText ? (
          <View style={styles.metaBadge}>
            <Text style={styles.metaBadgeText}>{studioText}</Text>
          </View>
        ) : null}
      </View>

      {/* Stable Hero Text Container */}
      <View style={styles.heroTextArea}>
        {/* Hero Title */}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.4}
          style={[
            styles.heroTitle,
            {
              fontSize: heroTitleFontSize,
              lineHeight: Math.round(heroTitleFontSize * 1.25),
            },
          ]}
        >
          {focusedAnime?.title || 'Seleziona un titolo'}
        </Text>

        {/* Genres row */}
        {focusedAnime?.genres && focusedAnime.genres.length > 0 ? (
          <View style={styles.genresRow}>
            {focusedAnime.genres.slice(0, 4).map((g) => (
              <View key={g} style={styles.genreChip}>
                <Text style={styles.genreChipText}>{g}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.genresRowPlaceholder} />
        )}

        {/* Synopsis */}
        <Text numberOfLines={3} style={styles.heroSynopsis}>
          {focusedAnime?.synopsis ||
            aniListData?.description?.replace(/<[^>]+>/g, '') ||
            'Nessuna sinossi disponibile.'}
        </Text>
      </View>

      {/* Action Buttons */}
      <SpatialNavigationView
        direction="horizontal"
        style={styles.heroActions}
      >
        <TVFocusable
          autoFocus={sliders.length === 0}
          additionalOffset={1000}
          focusScale={1.03}
          onFocus={onFocusAction}
          onSelect={() => focusedAnime && onPlay(focusedAnime)}
          style={styles.heroPlayButton}
          focusedStyle={styles.heroPlayButtonFocused}
        >
          {() => (
            <View style={styles.heroButtonContent}>
              <Play size={16} weight="fill" color={theme.colors.textOnPrimary} />
              <Text style={styles.heroPlayText}>GUARDA ORA</Text>
            </View>
          )}
        </TVFocusable>

        <TVFocusable
          additionalOffset={1000}
          focusScale={1.03}
          onFocus={onFocusAction}
          onSelect={() => focusedAnime && onDetail(focusedAnime)}
          style={styles.heroDetailButton}
        >
          {() => (
            <View style={styles.heroButtonContent}>
              <Info size={16} weight="bold" color={theme.colors.text} />
              <Text style={styles.heroDetailText}>DETTAGLI</Text>
            </View>
          )}
        </TVFocusable>

        <TVFocusable
          additionalOffset={1000}
          focusScale={1.03}
          onFocus={onFocusAction}
          onSelect={onToggleFavorite}
          style={styles.heroFavoriteButton}
        >
          {() => (
            <View style={styles.heroButtonContent}>
              <Heart
                size={16}
                weight={isFav ? 'fill' : 'regular'}
                color={isFav ? theme.colors.primary : theme.colors.text}
              />
              <Text style={styles.heroDetailText}>
                {isFav ? 'NEI PREFERITI' : 'SALVA'}
              </Text>
            </View>
          )}
        </TVFocusable>
      </SpatialNavigationView>

      {/* Widescreen Hero Slider Thumbnails Strip */}
      {sliders.length > 0 && (
        <View style={styles.sliderStripContainer}>
          <Text style={styles.sliderStripLabel}>TITOLI IN EVIDENZA</Text>
          <SpatialNavigationNode orientation="horizontal">
            <TVMouseScrollArea horizontal showHoverArrows style={styles.sliderScrollView}>
              {(scrollRef) => (
            <SpatialNavigationScrollView
              ref={scrollRef as any}
              horizontal
              key={slidersKey}
              offsetFromStart={-380}
              style={styles.sliderScrollView}
              contentContainerStyle={styles.sliderStrip}
            >
              <SpatialNavigationView direction="horizontal">
                {sliders.map((item, index) => {
                  const isCurrent = focusedAnime?.id === item.id;
                  return (
                    <View key={item.id} style={styles.sliderCardWrapper}>
                      <TVFocusable
                        autoFocus={index === 0}
                        additionalOffset={400}
                        onFocus={() => {
                          onFocusAction?.();
                          onFocusSlider(item);
                        }}
                        onSelect={() => onSelectSlider(item)}
                        style={[
                          styles.sliderMiniCard,
                          isCurrent && styles.sliderMiniCardSelected,
                        ]}
                      >
                        {() => (
                          <View style={styles.sliderMiniInner}>
                            <Image
                              source={{ uri: item.thumbnail }}
                              style={styles.sliderMiniImage}
                              contentFit="cover"
                              cachePolicy="memory-disk"
                            />
                            <LinearGradient
                              colors={['transparent', theme.colors.scrimStrong]}
                              style={styles.sliderMiniOverlay}
                            >
                              <Text
                                numberOfLines={1}
                                style={styles.sliderMiniTitle}
                              >
                                {item.title}
                              </Text>
                            </LinearGradient>
                          </View>
                        )}
                      </TVFocusable>
                    </View>
                  );
                })}
              </SpatialNavigationView>
            </SpatialNavigationScrollView>
              )}
            </TVMouseScrollArea>
          </SpatialNavigationNode>
        </View>
      )}
    </View>
  );
};
