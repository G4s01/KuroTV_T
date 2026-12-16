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
  CheckCircle,
  CaretDown,
  CaretUp,
  TelevisionSimple,
  Trash,
  YoutubeLogo,
} from 'phosphor-react-native';
import { TVFocusable, TVBadge, TVMouseScrollArea, MalIcon, AniListIcon } from '@/components';
import type { Episode, EpisodeMetadata } from '@/types';
import { getEpisodeTitleFontSize, getDetailTitleFontSize } from '../helpers';
import { DetailInfoTable } from './DetailInfoTable';
import { DetailMalStatusCard } from './DetailMalStatusCard';
import { styles } from '../detail.styles';

export interface DetailHeroPanelProps {
  scrollRef: React.RefObject<any>;
  malId?: number | null;
  title: string;
  romajiTitle?: string | null;
  backdropUrl?: string | null;
  posterUrl?: string | null;
  audio?: string | null;
  rating?: string | null;
  score?: string | null;
  status: string;
  releaseDate?: string | null;
  year?: number | string | null;
  studio?: string | null;
  studios?: string[] | null;
  duration?: string | null;
  episodesCount?: number;
  totalEpisodes?: number | string | null;
  nextEpisode?: string | null;
  genres: string[];
  synopsis: string;
  focusedEpisode: Episode | null;
  focusedEpisodeMeta?: EpisodeMetadata | null;
  focusedEpProgress?: number;
  isFav: boolean;
  hasEpisodes: boolean;
  hasProgress?: boolean;
  playTargetEpisodeNumber?: number | null;
  hasStartedWatching?: boolean;
  onBack?: () => void;
  showBackButton?: boolean;
  onClearFocusedEpisode: () => void;
  onToggleFavorite: () => void;
  onPlay: () => void;
  onRestart: () => void;
  onRemoveProgress?: () => void;
  onOpenCover?: () => void;
  trailerUrl?: string | null;
  onOpenTrailer?: () => void;
  onOpenMal?: () => void;
  onOpenAnilist?: () => void;
  trailerNotice?: string | null;
}

export const DetailHeroPanel: React.FC<DetailHeroPanelProps> = ({
  scrollRef,
  malId,
  title,
  romajiTitle,
  backdropUrl,
  posterUrl,
  audio,
  rating,
  score,
  status,
  releaseDate,
  year,
  studio,
  studios,
  duration,
  episodesCount = 0,
  totalEpisodes,
  nextEpisode,
  genres,
  synopsis,
  focusedEpisode,
  focusedEpisodeMeta,
  focusedEpProgress,
  isFav,
  hasEpisodes,
  hasProgress = false,
  playTargetEpisodeNumber = null,
  hasStartedWatching = false,
  onBack,
  showBackButton = false,
  onClearFocusedEpisode,
  onToggleFavorite,
  onPlay,
  onRestart,
  onRemoveProgress,
  onOpenCover,
  trailerUrl,
  onOpenTrailer,
  onOpenMal,
  onOpenAnilist,
  trailerNotice,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const [isSynopsisExpanded, setIsSynopsisExpanded] = useState<boolean>(false);

  const coverImageUri = posterUrl || backdropUrl;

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

  const isResumeMode = Boolean(
    hasEpisodes &&
      playTargetEpisodeNumber !== null &&
      playTargetEpisodeNumber !== undefined &&
      (hasStartedWatching || hasProgress),
  );
  const playButtonLabel = !hasEpisodes
    ? 'NON DISP.'
    : isResumeMode
      ? `RIPRENDI EP. ${playTargetEpisodeNumber}`
      : 'RIPRODUCI';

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
      {/* Back button (icon-only when enabled) */}
      {showBackButton && onBack && (
        <TVFocusable
          autoFocus={Boolean(showBackButton && !coverImageUri)}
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
      )}

      <TVMouseScrollArea fillContainer scrollViewRef={scrollRef}>
        <SpatialNavigationScrollView
          ref={scrollRef}
          offsetFromStart={220}
          style={styles.panelScrollView}
          contentContainerStyle={styles.leftScrollContent}
        >
        <SpatialNavigationView direction="vertical">
          {focusedEpisode ? (
            <View style={styles.episodeShowcase}>
              {focusedEpThumbnail ? (
                <View style={styles.episodeThumbContainer}>
                  <Image
                    source={{ uri: focusedEpThumbnail }}
                    style={styles.episodeThumbImage}
                    contentFit="cover"
                    cachePolicy="memory-disk"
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
          ) : null}

          {/* Series Overview Section (Persistently mounted to keep LRUD indices stable & prevent focus loss) */}
          <View style={focusedEpisode ? { display: 'none' } : undefined}>
            {/* Poster & Column Action Buttons Row (TRAILER, PLAY/RESUME, RESTART, PREFERITO) */}
            <SpatialNavigationView direction="horizontal" style={styles.posterRow}>
              <TVFocusable
                autoFocus
                onFocus={onClearFocusedEpisode}
                onSelect={onOpenCover}
                style={styles.posterContainer}
                focusedStyle={styles.posterContainerFocused}
                accessibilityLabel="Apri copertina a tutto schermo"
              >
                {coverImageUri ? (
                  <Image
                    source={{ uri: coverImageUri }}
                    style={styles.posterImage}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View style={styles.posterFallback}>
                    <TelevisionSimple size={40} color={theme.colors.textMuted} />
                  </View>
                )}
              </TVFocusable>

              <SpatialNavigationView direction="vertical" style={styles.posterActionsColumn}>
                {/* 1. TRAILER */}
                <TVFocusable
                  focusScale={1.03}
                  onFocus={onClearFocusedEpisode}
                  onSelect={trailerUrl && onOpenTrailer ? onOpenTrailer : undefined}
                  style={[
                    styles.columnActionButton,
                    !trailerUrl && styles.actionButtonDisabled,
                  ]}
                  focusedStyle={styles.noOuterBorderFocused}
                  accessibilityLabel="Guarda il trailer su YouTube"
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.columnActionButtonInner,
                        isFocused && styles.columnActionButtonInnerFocused,
                      ]}
                    >
                      <YoutubeLogo
                        size={15}
                        weight="bold"
                        color={isFocused ? theme.colors.focusRing : theme.colors.error}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.columnActionText,
                          isFocused && styles.columnActionTextFocused,
                        ]}
                      >
                        TRAILER
                      </Text>
                    </View>
                  )}
                </TVFocusable>

                {/* 2. PLAY / RESUME */}
                <TVFocusable
                  focusScale={1.03}
                  onFocus={onClearFocusedEpisode}
                  onSelect={hasEpisodes ? onPlay : undefined}
                  style={[
                    styles.columnActionButton,
                    !hasEpisodes && styles.actionButtonDisabled,
                  ]}
                  focusedStyle={styles.noOuterBorderFocused}
                  accessibilityLabel={playButtonLabel}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.columnActionButtonInner,
                        styles.columnPlayButtonInner,
                        !hasEpisodes && styles.playButtonDisabled,
                        hasEpisodes && isFocused && styles.columnPlayButtonInnerFocused,
                      ]}
                    >
                      <Play
                        size={15}
                        weight="fill"
                        color={
                          !hasEpisodes
                            ? theme.colors.textMuted
                            : isFocused
                              ? theme.colors.focusRing
                              : theme.colors.textOnPrimary
                        }
                      />
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.75}
                        style={[
                          styles.columnPlayText,
                          !hasEpisodes && styles.columnActionTextDisabled,
                          hasEpisodes && isFocused && styles.columnActionTextFocused,
                        ]}
                      >
                        {playButtonLabel}
                      </Text>
                    </View>
                  )}
                </TVFocusable>

                {/* 3. RESTART (+ optional Trash progress clear button when hasProgress) */}
                {hasProgress && onRemoveProgress ? (
                  <SpatialNavigationView direction="horizontal" style={styles.restartActionRow}>
                    <TVFocusable
                      focusScale={1.03}
                      onFocus={onClearFocusedEpisode}
                      onSelect={hasEpisodes ? onRestart : undefined}
                      style={[
                        styles.restartFlexButton,
                        !hasEpisodes && styles.actionButtonDisabled,
                      ]}
                      focusedStyle={styles.noOuterBorderFocused}
                      accessibilityLabel="Ricomincia dal primo episodio"
                    >
                      {({ isFocused }) => (
                        <View
                          style={[
                            styles.columnActionButtonInner,
                            hasEpisodes && isFocused && styles.columnActionButtonInnerFocused,
                          ]}
                        >
                          <ArrowCounterClockwise
                            size={15}
                            weight="bold"
                            color={
                              !hasEpisodes
                                ? theme.colors.textMuted
                                : isFocused
                                  ? theme.colors.focusRing
                                  : theme.colors.text
                            }
                          />
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.columnActionText,
                              !hasEpisodes && styles.columnActionTextDisabled,
                              hasEpisodes && isFocused && styles.columnActionTextFocused,
                            ]}
                          >
                            RESTART
                          </Text>
                        </View>
                      )}
                    </TVFocusable>

                    <TVFocusable
                      focusScale={1.05}
                      onFocus={onClearFocusedEpisode}
                      onSelect={onRemoveProgress}
                      style={styles.trashSquareButton}
                      focusedStyle={styles.noOuterBorderFocused}
                      accessibilityLabel="Rimuovi cronologia serie"
                    >
                      {({ isFocused }) => (
                        <View
                          style={[
                            styles.trashSquareButtonInner,
                            isFocused && styles.trashSquareButtonInnerFocused,
                          ]}
                        >
                          <Trash
                            size={15}
                            weight="bold"
                            color={isFocused ? theme.colors.error : theme.colors.textSecondary}
                          />
                        </View>
                      )}
                    </TVFocusable>
                  </SpatialNavigationView>
                ) : (
                  <TVFocusable
                    focusScale={1.03}
                    onFocus={onClearFocusedEpisode}
                    onSelect={hasEpisodes ? onRestart : undefined}
                    style={[
                      styles.columnActionButton,
                      !hasEpisodes && styles.actionButtonDisabled,
                    ]}
                    focusedStyle={styles.noOuterBorderFocused}
                    accessibilityLabel="Ricomincia dal primo episodio"
                  >
                    {({ isFocused }) => (
                      <View
                        style={[
                          styles.columnActionButtonInner,
                          hasEpisodes && isFocused && styles.columnActionButtonInnerFocused,
                        ]}
                      >
                        <ArrowCounterClockwise
                          size={15}
                          weight="bold"
                          color={
                            !hasEpisodes
                              ? theme.colors.textMuted
                              : isFocused
                                ? theme.colors.focusRing
                                : theme.colors.text
                          }
                        />
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.columnActionText,
                            !hasEpisodes && styles.columnActionTextDisabled,
                            hasEpisodes && isFocused && styles.columnActionTextFocused,
                          ]}
                        >
                          RESTART
                        </Text>
                      </View>
                    )}
                  </TVFocusable>
                )}

                {/* 4. PREFERITO */}
                <TVFocusable
                  focusScale={1.03}
                  onFocus={onClearFocusedEpisode}
                  onSelect={onToggleFavorite}
                  style={styles.columnActionButton}
                  focusedStyle={styles.noOuterBorderFocused}
                  accessibilityLabel={isFav ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.columnActionButtonInner,
                        isFav && styles.columnFavButtonActive,
                        isFocused && styles.columnActionButtonInnerFocused,
                      ]}
                    >
                      <Heart
                        size={15}
                        weight={isFav ? 'fill' : 'bold'}
                        color={
                          isFav
                            ? theme.colors.primary
                            : isFocused
                              ? theme.colors.focusRing
                              : theme.colors.text
                        }
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.columnActionText,
                          isFav && styles.columnFavTextActive,
                          isFocused && styles.columnActionTextFocused,
                        ]}
                      >
                        PREFERITO
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              </SpatialNavigationView>
            </SpatialNavigationView>

            {Boolean(trailerNotice) && (
              <View style={styles.trailerNoticeBanner}>
                <Text style={styles.trailerNoticeText}>{trailerNotice}</Text>
              </View>
            )}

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

            {/* Synopsis (unchanged) */}
            <View style={styles.synopsisContainer}>
              <Text
                numberOfLines={isSynopsisExpanded ? undefined : 5}
                style={styles.synopsisText}
              >
                {synopsis}
              </Text>
              {Boolean(synopsis && (synopsis.length > 120 || synopsis.includes('\n'))) && (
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

            {/* MyAnimeList Status Card (shown only when MAL is connected & anime is in tracked list) */}
            <DetailMalStatusCard malId={malId} />

            {/* Technical Specs Table ("DETTAGLI & SCHEDA TECNICA") */}
            <DetailInfoTable
              audio={audio}
              status={status}
              releaseDate={releaseDate}
              year={year}
              duration={duration}
              studio={studio}
              studios={studios}
              episodesCount={episodesCount}
              totalEpisodes={totalEpisodes}
              rating={rating}
              score={score}
              genres={genres}
              nextEpisode={nextEpisode}
            />

            {/* External Links: MYANIMELIST & ANILIST */}
            <SpatialNavigationView direction="horizontal" style={styles.externalLinksRow}>
              <TVFocusable
                focusScale={1.03}
                onFocus={onClearFocusedEpisode}
                onSelect={onOpenMal}
                style={styles.externalLinkButton}
                focusedStyle={styles.noOuterBorderFocused}
                accessibilityLabel="Apri scheda su MyAnimeList"
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.externalLinkButtonInner,
                      isFocused && styles.externalLinkButtonInnerFocused,
                    ]}
                  >
                    <MalIcon size={16} />
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                      style={[
                        styles.externalLinkText,
                        isFocused && styles.externalLinkTextFocused,
                      ]}
                    >
                      MYANIMELIST
                    </Text>
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                focusScale={1.03}
                onFocus={onClearFocusedEpisode}
                onSelect={onOpenAnilist}
                style={styles.externalLinkButton}
                focusedStyle={styles.noOuterBorderFocused}
                accessibilityLabel="Apri scheda su AniList"
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.externalLinkButtonInner,
                      isFocused && styles.externalLinkButtonInnerFocused,
                    ]}
                  >
                    <AniListIcon size={16} />
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                      style={[
                        styles.externalLinkText,
                        isFocused && styles.externalLinkTextFocused,
                      ]}
                    >
                      ANILIST
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>
          </View>
        </SpatialNavigationView>
        </SpatialNavigationScrollView>
      </TVMouseScrollArea>
    </SpatialNavigationView>
  );
};
