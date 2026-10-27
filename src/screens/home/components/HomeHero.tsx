import React, { useState, useRef, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { Play, Info, Heart, Star, Sparkle } from 'phosphor-react-native';
import { TVFocusable } from '@/components';
import type { AnimeItem } from '@/types';
import { styles } from '../home.styles';

// Dynamic Fullscreen Hero Backdrop with Reanimated Crossfade
export const HeroBackdrop: React.FC<{ imageUrl?: string }> = ({ imageUrl }) => {
  const { theme } = useUnistyles();
  const [imageState, setImageState] = useState({
    current: imageUrl || '',
    prev: '',
  });
  const fadeAnim = useSharedValue(1);
  const currentRef = useRef(imageState.current);

  useEffect(() => {
    if (imageUrl && imageUrl !== currentRef.current) {
      const prev = currentRef.current;
      currentRef.current = imageUrl;
      setImageState({ current: imageUrl, prev });
      fadeAnim.value = 0;
      fadeAnim.value = withTiming(1, { duration: 450 });
    }
  }, [imageUrl, fadeAnim]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: fadeAnim.value,
  }));

  const { current: currentUrl, prev: prevUrl } = imageState;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Previous image layer */}
      {prevUrl ? (
        <Image
          source={{ uri: prevUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="disk"
        />
      ) : null}

      {/* Current crossfading image layer */}
      {currentUrl ? (
        <Animated.View style={[StyleSheet.absoluteFill, animatedStyle]}>
          <Image
            source={{ uri: currentUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="disk"
          />
        </Animated.View>
      ) : null}

      {/* Vertical vignette gradient */}
      <LinearGradient
        colors={
          theme.name === 'light'
            ? ['rgba(255,255,255,0.15)', 'rgba(255,255,255,0.65)', theme.colors.background]
            : ['rgba(0,0,0,0.15)', 'rgba(0,0,0,0.65)', theme.colors.background]
        }
        locations={[0, 0.45, 0.95]}
        style={StyleSheet.absoluteFill}
      />

      {/* Horizontal contrast gradient for UI text on the left */}
      <LinearGradient
        colors={
          theme.name === 'light'
            ? ['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.7)', 'rgba(255,255,255,0.15)']
            : ['rgba(0,0,0,0.95)', 'rgba(0,0,0,0.7)', 'rgba(0,0,0,0.15)']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 0.8, y: 0 }}
        locations={[0, 0.45, 1.0]}
        style={StyleSheet.absoluteFill}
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
}) => {
  const { theme } = useUnistyles();

  const heroTitleFontSize = useMemo(() => {
    const title = focusedAnime?.title || 'Seleziona un titolo';
    const len = title.length;
    if (len > 90) return 16;
    if (len > 70) return 19;
    if (len > 55) return 22;
    if (len > 40) return 26;
    if (len > 28) return 30;
    return 34;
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

  return (
    <View style={styles.heroSection}>
      {/* Badge Row: Valutazione, Anno, Stato, Studio */}
      <View style={styles.badgeRow}>
        <View style={styles.featuredBadge}>
          <Sparkle size={14} color={theme.colors.text} weight="fill" />
          <Text style={styles.featuredBadgeText}>IN PRIMA VISIONE</Text>
        </View>

        {scoreText ? (
          <View style={styles.metaBadge}>
            <Star size={14} color={theme.colors.warning} weight="fill" />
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
          autoFocus
          additionalOffset={1000}
          onSelect={() => focusedAnime && onPlay(focusedAnime)}
          style={styles.heroPlayButton}
          focusedStyle={styles.heroPlayButtonFocused}
        >
          {() => (
            <View style={styles.heroButtonContent}>
              <Play size={22} weight="fill" color={theme.colors.text} />
              <Text style={styles.heroPlayText}>GUARDA ORA</Text>
            </View>
          )}
        </TVFocusable>

        <TVFocusable
          additionalOffset={1000}
          onSelect={() => focusedAnime && onDetail(focusedAnime)}
          style={styles.heroDetailButton}
        >
          {() => (
            <View style={styles.heroButtonContent}>
              <Info size={22} weight="bold" color={theme.colors.text} />
              <Text style={styles.heroDetailText}>DETTAGLI</Text>
            </View>
          )}
        </TVFocusable>

        <TVFocusable
          additionalOffset={1000}
          onSelect={onToggleFavorite}
          style={styles.heroFavoriteButton}
        >
          {() => (
            <View style={styles.heroButtonContent}>
              <Heart
                size={22}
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
          <SpatialNavigationView direction="horizontal">
            <SpatialNavigationScrollView
              horizontal
              offsetFromStart={20}
              style={styles.sliderScrollView}
              contentContainerStyle={styles.sliderStrip}
            >
              {sliders.map((item) => {
                const isCurrent = focusedAnime?.id === item.id;
                return (
                  <TVFocusable
                    key={item.id}
                    additionalOffset={1000}
                    onFocus={() => onFocusSlider(item)}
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
                          cachePolicy="disk"
                        />
                        <LinearGradient
                          colors={['transparent', theme.colors.overlay]}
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
                );
              })}
            </SpatialNavigationScrollView>
          </SpatialNavigationView>
        </View>
      )}
    </View>
  );
};
