import React, { useState, useMemo } from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import {
  Play,
  Heart,
  ArrowLeft,
  ArrowCounterClockwise,
  Star,
  CheckCircle,
  CaretDown,
  CaretUp,
} from 'phosphor-react-native';
import { TVFocusable, TVBadge } from '@/components';
import type { Episode, EpisodeMetadata } from '@/types';
import { getEpisodeTitleFontSize, getDetailTitleFontSize } from '../helpers';
import { styles } from '../detail.styles';

export interface DetailHeroPanelProps {
  scrollRef: React.RefObject<any>;
  title: string;
  romajiTitle?: string | null;
  backdropUrl?: string | null;
  posterUrl?: string | null;
  score?: string | null;
  status: string;
  year?: number | string | null;
  studio?: string | null;
  duration?: string | null;
  nextEpisode?: string | null;
  genres: string[];
  synopsis: string;
  focusedEpisode: Episode | null;
  focusedEpisodeMeta?: EpisodeMetadata | null;
  focusedEpProgress?: number;
  isFav: boolean;
  hasEpisodes: boolean;
  onBack: () => void;
  onClearFocusedEpisode: () => void;
  onToggleFavorite: () => void;
  onPlay: () => void;
  onRestart: () => void;
}

export const DetailHeroPanel: React.FC<DetailHeroPanelProps> = ({
  scrollRef,
  title,
  romajiTitle,
  backdropUrl,
  posterUrl,
  score,
  status,
  year,
  studio,
  duration,
  nextEpisode,
  genres,
  synopsis,
  focusedEpisode,
  focusedEpisodeMeta,
  focusedEpProgress,
  isFav,
  hasEpisodes,
  onBack,
  onClearFocusedEpisode,
  onToggleFavorite,
  onPlay,
  onRestart,
}) => {
  const { theme } = useUnistyles();
  const [isSynopsisExpanded, setIsSynopsisExpanded] = useState<boolean>(false);

  // Focused episode enriched metadata for left preview showcase
  const focusedEpThumbnail =
    focusedEpisodeMeta?.thumbnail ||
    focusedEpisode?.thumbnail ||
    backdropUrl ||
    posterUrl;
  const focusedEpTitle =
    focusedEpisodeMeta?.title ||
    focusedEpisode?.title ||
    (focusedEpisode ? `Episodio ${focusedEpisode.number}` : '');
  const focusedEpSynopsis =
    focusedEpisodeMeta?.synopsis?.trim() ||
    'Nessuna descrizione disponibile per questo episodio.';
  const focusedEpDuration = focusedEpisodeMeta?.length
    ? `${focusedEpisodeMeta.length} min`
    : duration;
  const focusedEpAirdate = focusedEpisodeMeta?.airdate;
  const isFocusedEpCompleted =
    focusedEpProgress !== undefined && focusedEpProgress >= 90;

  const focusedEpTitleFontSize = useMemo(
    () => getEpisodeTitleFontSize(focusedEpTitle),
    [focusedEpTitle],
  );
  const detailTitleFontSize = useMemo(
    () => getDetailTitleFontSize(title),
    [title],
  );

  const handleBackFocus = () => {
    onClearFocusedEpisode();
    if (scrollRef.current) {
      if (typeof scrollRef.current.scrollTo === 'function') {
        scrollRef.current.scrollTo({ y: 0, animated: true });
      } else if (typeof scrollRef.current.scrollToOffset === 'function') {
        scrollRef.current.scrollToOffset({ offset: 0, animated: true });
      }
    }
  };

  return (
    <SpatialNavigationView direction="vertical" style={styles.leftPanel}>
      {/* Back button (Auto-focused on entry, scroll-to-top on focus, icon-only) */}
      <TVFocusable
        autoFocus
        onFocus={handleBackFocus}
        onSelect={onBack}
        style={styles.backButton}
        focusedStyle={styles.backButtonFocused}
      >
        {({ isFocused }) => (
          <View style={styles.iconButtonInner}>
            <ArrowLeft
              size={22}
              color={
                isFocused ? theme.colors.focusRing : theme.colors.text
              }
              weight="bold"
            />
          </View>
        )}
      </TVFocusable>

      <SpatialNavigationScrollView
        ref={scrollRef}
        offsetFromStart={220}
        style={styles.panelScrollView}
        contentContainerStyle={styles.leftScrollContent}
      >
        {focusedEpisode ? (
          <View style={styles.episodeShowcase}>
            {focusedEpThumbnail ? (
              <View style={styles.episodeThumbContainer}>
                <Image
                  source={{ uri: focusedEpThumbnail }}
                  style={styles.episodeThumbImage}
                  contentFit="cover"
                  cachePolicy="disk"
                />
                <LinearGradient
                  colors={['transparent', theme.colors.overlay]}
                  style={styles.episodeThumbGradient}
                />
                <View style={styles.episodeThumbBadge}>
                  <Text style={styles.episodeThumbBadgeText}>
                    EPISODIO {focusedEpisode.number}
                  </Text>
                </View>
                {isFocusedEpCompleted && (
                  <View style={styles.episodeThumbCompletedBadge}>
                    <CheckCircle size={18} weight="fill" color={theme.colors.success} />
                  </View>
                )}
              </View>
            ) : null}

            {/* Badges Row */}
            <View style={styles.badgeRow}>
              <TVBadge
                variant="primary"
                size="sm"
                label={`EPISODIO ${focusedEpisode.number}`}
              />
              {focusedEpDuration ? (
                <TVBadge
                  variant="default"
                  size="sm"
                  label={focusedEpDuration}
                />
              ) : null}
              {focusedEpAirdate ? (
                <TVBadge
                  variant="subtle"
                  size="sm"
                  label={focusedEpAirdate}
                />
              ) : null}
              {isFocusedEpCompleted ? (
                <TVBadge
                  variant="success"
                  size="sm"
                  label="COMPLETATO"
                />
              ) : focusedEpProgress !== undefined ? (
                <TVBadge
                  variant="warning"
                  size="sm"
                  label={`${focusedEpProgress}% COMPLETATO`}
                />
              ) : null}
            </View>

            {/* Title: single line with dynamic font scaling */}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.4}
              style={[
                styles.episodeShowcaseTitle,
                {
                  fontSize: focusedEpTitleFontSize,
                  lineHeight: Math.round(focusedEpTitleFontSize * 1.25),
                },
              ]}
            >
              {focusedEpTitle}
            </Text>

            {/* Synopsis: fully scrollable description without numberOfLines clamp */}
            <View style={styles.synopsisContainer}>
              <Text style={styles.episodeShowcaseSynopsis}>
                {focusedEpSynopsis}
              </Text>
            </View>

            {/* Quick CTA */}
            <View style={styles.episodeShowcaseCta}>
              <Play size={16} color={theme.colors.primary} weight="fill" />
              <Text style={styles.episodeShowcaseCtaText}>
                PREMI OK PER RIPRODURRE
              </Text>
            </View>
          </View>
        ) : (
          <>
            {/* Poster & Main Info Row */}
            <View style={styles.posterRow}>
              {posterUrl ? (
                <View style={styles.posterContainer}>
                  <Image
                    source={{ uri: posterUrl }}
                    style={styles.posterImage}
                    contentFit="cover"
                    cachePolicy="disk"
                  />
                </View>
              ) : null}

              <View style={styles.posterMeta}>
                {/* Score & Status Badges */}
                <View style={styles.badgeRow}>
                  {score ? (
                    <TVBadge
                      variant="warning"
                      size="sm"
                      icon={
                        <Star
                          size={13}
                          color={theme.colors.warning}
                          weight="fill"
                        />
                      }
                      label={score}
                    />
                  ) : null}

                  <TVBadge
                    variant="success"
                    size="sm"
                    label={status}
                  />

                  {year ? (
                    <TVBadge
                      variant="default"
                      size="sm"
                      label={String(year)}
                    />
                  ) : null}
                </View>

                {studio ? (
                  <Text style={styles.studioText}>Studio: {studio}</Text>
                ) : null}

                {duration ? (
                  <Text style={styles.durationText}>Durata: {duration}</Text>
                ) : null}

                {nextEpisode ? (
                  <Text style={styles.nextEpisodeText}>
                    Prossima uscita: {nextEpisode}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Title & Romaji Subtitle */}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.4}
              style={[
                styles.mainTitle,
                {
                  fontSize: detailTitleFontSize,
                  lineHeight: Math.round(detailTitleFontSize * 1.25),
                },
              ]}
            >
              {title}
            </Text>
            {romajiTitle && romajiTitle !== title ? (
              <Text numberOfLines={1} style={styles.romajiTitle}>
                {romajiTitle}
              </Text>
            ) : null}

            {/* Genre Chips */}
            {genres.length > 0 && (
              <View style={styles.genresRow}>
                {genres.slice(0, 5).map((g) => (
                  <TVBadge key={g} variant="subtle" size="sm" label={g} />
                ))}
              </View>
            )}

            {/* Synopsis */}
            <View style={styles.synopsisContainer}>
              <Text
                numberOfLines={isSynopsisExpanded ? undefined : 5}
                style={styles.synopsisText}
              >
                {synopsis}
              </Text>
              {Boolean(synopsis && synopsis.length > 160) && (
                <TVFocusable
                  onFocus={onClearFocusedEpisode}
                  onSelect={() => setIsSynopsisExpanded((prev) => !prev)}
                  style={styles.synopsisToggleButton}
                  focusedStyle={styles.synopsisToggleButtonFocused}
                >
                  {({ isFocused }) => (
                    <View style={styles.synopsisToggleInner}>
                      {isSynopsisExpanded ? (
                        <CaretUp
                          size={14}
                          color={
                            isFocused
                              ? theme.colors.focusRing
                              : theme.colors.textSecondary
                          }
                          weight="bold"
                        />
                      ) : (
                        <CaretDown
                          size={14}
                          color={
                            isFocused
                              ? theme.colors.focusRing
                              : theme.colors.textSecondary
                          }
                          weight="bold"
                        />
                      )}
                      <Text
                        style={[
                          styles.synopsisToggleText,
                          isFocused && styles.synopsisToggleTextFocused,
                        ]}
                      >
                        {isSynopsisExpanded
                          ? 'Mostra meno'
                          : 'Leggi tutta la trama'}
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              )}
            </View>
          </>
        )}

        {/* Quick Actions: Preferiti, Riproduci, Restart (Persistently mounted outside showcase) */}
        <SpatialNavigationView
          direction="horizontal"
          style={styles.actionButtonsRow}
        >
          {/* Preferiti (Heart icon only) */}
          <TVFocusable
            onFocus={onClearFocusedEpisode}
            onSelect={onToggleFavorite}
            style={[
              styles.iconActionButton,
              isFav && styles.favoriteButtonActive,
            ]}
            focusedStyle={styles.actionButtonFocused}
          >
            {({ isFocused }) => (
              <View style={styles.iconButtonInner}>
                <Heart
                  size={24}
                  weight={isFav ? 'fill' : 'bold'}
                  color={
                    isFav
                      ? theme.colors.primary
                      : isFocused
                        ? theme.colors.focusRing
                        : theme.colors.text
                  }
                />
              </View>
            )}
          </TVFocusable>

          {/* Riproduci (Play icon only) */}
          <TVFocusable
            onFocus={onClearFocusedEpisode}
            onSelect={hasEpisodes ? onPlay : undefined}
            style={[
              styles.playButton,
              !hasEpisodes && styles.playButtonDisabled,
            ]}
            focusedStyle={hasEpisodes ? styles.playButtonFocused : undefined}
          >
            {({ isFocused }) => (
              <View style={styles.iconButtonInner}>
                <Play
                  size={24}
                  weight="fill"
                  color={
                    !hasEpisodes
                      ? theme.colors.textMuted
                      : isFocused
                        ? theme.colors.focusRing
                        : theme.colors.text
                  }
                />
              </View>
            )}
          </TVFocusable>

          {/* Restart (ArrowCounterClockwise icon only) */}
          <TVFocusable
            onFocus={onClearFocusedEpisode}
            onSelect={hasEpisodes ? onRestart : undefined}
            style={[
              styles.iconActionButton,
              !hasEpisodes && styles.actionButtonDisabled,
            ]}
            focusedStyle={hasEpisodes ? styles.actionButtonFocused : undefined}
          >
            {({ isFocused }) => (
              <View style={styles.iconButtonInner}>
                <ArrowCounterClockwise
                  size={24}
                  weight="bold"
                  color={
                    !hasEpisodes
                      ? theme.colors.textMuted
                      : isFocused
                        ? theme.colors.focusRing
                        : theme.colors.text
                  }
                />
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
    </SpatialNavigationView>
  );
};
