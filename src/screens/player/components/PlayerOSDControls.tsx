import React, { useRef, useCallback } from 'react';
import { View, Text } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import {
  Play,
  Pause,
  FastForward,
  Rewind,
  ArrowLeft,
  ArrowDown,
  ArrowCounterClockwise,
  SkipBack,
  SkipForward,
  Clock,
  Sliders,
} from 'phosphor-react-native';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { TVFocusable } from '@/components';
import { isMousePointerEvent, isPrimaryMouseClick } from '@/services';
import type { AniSkipResult, Episode } from '@/types';
import {
  formatTime,
  computeTimelineChapters,
  findChapterAtTime,
  getAniSkipChapterBadge,
} from '../helpers';
import { styles } from '../player.styles';

export interface PlayerOSDControlsProps {
  visible: boolean;
  displayAnimeTitle: string;
  titleFontSize: number;
  currentEpisodeNumber: number;
  videoSource?: any;
  activeServerId: string;
  displayTime: number;
  duration: number;
  displayRemaining: number;
  progressPercent: number;
  paused: boolean;
  prevEpisode?: Episode | null;
  nextEpisode?: Episode | null;
  seekAccumulator: number;
  resumeNotice: string | null;
  aniSkipResults?: AniSkipResult[];
  playPauseScale: SharedValue<number>;
  playPauseOpacity: SharedValue<number>;
  onBack: () => void;
  showBackButton?: boolean;
  onPlayPause: () => void;
  onSwitchEpisode: (ep: Episode) => void;
  onOpenEpisodesDrawer: () => void;
  onRewind?: () => void;
  onFastForward?: () => void;
  onOpenQuickControls?: () => void;
  onRestart?: () => void;
  onSeekToTime?: (seconds: number) => void;
  onUserPointerActivity?: () => void;
}

export const PlayerOSDControls: React.FC<PlayerOSDControlsProps> = ({
  visible,
  displayAnimeTitle,
  titleFontSize,
  currentEpisodeNumber,
  videoSource,
  activeServerId,
  displayTime,
  duration,
  displayRemaining,
  progressPercent,
  paused,
  prevEpisode,
  nextEpisode,
  seekAccumulator,
  resumeNotice,
  aniSkipResults,
  playPauseScale,
  playPauseOpacity,
  onBack,
  showBackButton = false,
  onPlayPause,
  onSwitchEpisode,
  onOpenEpisodesDrawer,
  onRewind,
  onFastForward,
  onOpenQuickControls,
  onRestart,
  onSeekToTime,
  onUserPointerActivity,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const timelineWidthRef = useRef(0);
  const isDraggingTimelineRef = useRef(false);
  const lastDragSeekAtRef = useRef(0);

  const seekFromPointerEvent = useCallback(
    (event: any, throttle: boolean) => {
      if (!onSeekToTime || duration <= 0 || timelineWidthRef.current <= 0) return;
      if (throttle) {
        const now = Date.now();
        if (now - lastDragSeekAtRef.current < 60) return;
        lastDragSeekAtRef.current = now;
      }
      const locationX = Number(event?.nativeEvent?.locationX);
      if (!Number.isFinite(locationX)) return;
      const ratio = Math.max(0, Math.min(1, locationX / timelineWidthRef.current));
      onSeekToTime(ratio * duration);
    },
    [duration, onSeekToTime],
  );

  const topGradientColors = React.useMemo<[string, string, string]>(
    () => [theme.colors.scrimEnd, theme.colors.scrimStart, 'transparent'],
    [theme.colors.scrimEnd, theme.colors.scrimStart],
  );
  const bottomGradientColors = React.useMemo<[string, string, string]>(
    () => ['transparent', theme.colors.scrimMid, theme.colors.scrimEnd],
    [theme.colors.scrimMid, theme.colors.scrimEnd],
  );

  const chapters = React.useMemo(
    () =>
      computeTimelineChapters(
        duration,
        aniSkipResults,
        theme.colors.primary,
        theme.colors.surfaceSubtle,
        {
          chapterOpening: theme.colors.chapterOpening,
          chapterRecap: theme.colors.chapterRecap,
          chapterEnding: theme.colors.chapterEnding,
          chapterPostCredits: theme.colors.chapterPostCredits,
        },
      ),
    [
      duration,
      aniSkipResults,
      theme.colors.primary,
      theme.colors.surfaceSubtle,
      theme.colors.chapterOpening,
      theme.colors.chapterRecap,
      theme.colors.chapterEnding,
      theme.colors.chapterPostCredits,
    ],
  );

  const hasChapters =
    chapters.length > 1 || Boolean(aniSkipResults && aniSkipResults.length > 0);
  const activeSeekChapter =
    seekAccumulator !== 0 && chapters.length > 1
      ? findChapterAtTime(displayTime, chapters)
      : null;
  const seekChapterBadge =
    seekAccumulator !== 0 && hasChapters
      ? activeSeekChapter
        ? {
            type: activeSeekChapter.type,
            label: activeSeekChapter.label,
            color: activeSeekChapter.playedColor,
            borderColor: activeSeekChapter.playedColor,
            bgColor: activeSeekChapter.unplayedColor,
          }
        : getAniSkipChapterBadge(displayTime, duration, aniSkipResults, theme.colors)
      : null;

  const animatedPlayPauseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: playPauseScale.value }],
    opacity: playPauseOpacity.value,
  }));

  return (
    <>
      {/* Central Play/Pause Animated Icon Pop */}
      <Animated.View style={[styles.centerPlayPausePop, animatedPlayPauseStyle]} pointerEvents="none">
        <View style={styles.centerPopCircle}>
          {paused ? (
            <Pause size={36} color={theme.colors.text} weight="fill" />
          ) : (
            <Play size={36} color={theme.colors.text} weight="fill" />
          )}
        </View>
      </Animated.View>

      {/* Seek Accumulator Badge Overlay (+10s, +20s, -10s) */}
      {seekAccumulator !== 0 && (
        <View style={styles.seekBadgeContainer} pointerEvents="none">
          <View style={styles.seekBadge}>
            <View style={styles.seekBadgeMainRow}>
              {seekAccumulator > 0 ? (
                <FastForward size={24} color={theme.colors.text} weight="fill" />
              ) : (
                <Rewind size={24} color={theme.colors.text} weight="fill" />
              )}
              <Text style={styles.seekBadgeText}>
                {seekAccumulator > 0 ? `+${seekAccumulator}s` : `${seekAccumulator}s`}
              </Text>
            </View>
            {seekChapterBadge && (
              <View
                style={[
                  styles.seekChapterBadge,
                  seekChapterBadge.type === 'episode'
                    ? styles.seekChapterBadgeDefault
                    : {
                        borderColor: seekChapterBadge.borderColor,
                        backgroundColor: seekChapterBadge.bgColor,
                      },
                ]}
              >
                <Text
                  style={[
                    styles.seekChapterBadgeText,
                    seekChapterBadge.type === 'episode'
                      ? styles.seekChapterBadgeTextDefault
                      : { color: seekChapterBadge.color },
                  ]}
                >
                  {seekChapterBadge.label}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Resume / Action Toast Notification */}
      {resumeNotice && (
        <View style={styles.resumeToast} pointerEvents="none">
          <Clock size={18} color={theme.colors.text} weight="bold" />
          <Text style={styles.resumeToastText}>{resumeNotice}</Text>
        </View>
      )}

      {/* On-Screen Display (OSD Controls & Header & Timeline) */}
      {visible && (
        <View
          style={StyleSheet.absoluteFillObject}
          pointerEvents="box-none"
          onPointerMoveCapture={(event: any) => {
            if (isMousePointerEvent(event)) {
              onUserPointerActivity?.();
            }
          }}
        >
          {/* Top Gradient Header */}
          <LinearGradient
            colors={topGradientColors}
            style={styles.topHeaderGradient}
          >
            <View style={styles.topHeaderContent}>
              <View style={styles.titlesBox}>
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  adjustsFontSizeToFit
                  minimumFontScale={0.5}
                  style={[styles.animeTitleText, { fontSize: titleFontSize }]}
                >
                  {displayAnimeTitle}
                </Text>
                <Text numberOfLines={1} style={styles.episodeSubtitleText}>
                  Episodio {currentEpisodeNumber} • {videoSource?.serverName || `Server ${activeServerId}`}
                </Text>
              </View>
            </View>
          </LinearGradient>

          {/* Bottom Gradient Timeline & Unified TV Controls */}
          <LinearGradient
            colors={bottomGradientColors}
            style={styles.bottomTimelineGradient}
          >
            {/* Timeline Progress Bar */}
            <View style={styles.timelineRow}>
              <Text style={styles.timeLabel}>{formatTime(displayTime)}</Text>
              <View
                style={styles.timelineTrackHitArea}
                onLayout={(event) => {
                  timelineWidthRef.current = event.nativeEvent.layout.width;
                }}
                onStartShouldSetResponder={() => Boolean(onSeekToTime && duration > 0)}
                onResponderTerminate={() => {
                  isDraggingTimelineRef.current = false;
                }}
                onPointerDown={(event: any) => {
                  if (!isPrimaryMouseClick(event) || !onSeekToTime || duration <= 0) return;
                  event?.stopPropagation?.();
                  isDraggingTimelineRef.current = true;
                  onUserPointerActivity?.();
                  seekFromPointerEvent(event, false);
                }}
                onPointerMove={(event: any) => {
                  if (isMousePointerEvent(event)) {
                    onUserPointerActivity?.();
                  }
                  if (!isDraggingTimelineRef.current) return;
                  seekFromPointerEvent(event, true);
                }}
                onPointerUp={(event: any) => {
                  if (!isDraggingTimelineRef.current) return;
                  isDraggingTimelineRef.current = false;
                  event?.stopPropagation?.();
                  seekFromPointerEvent(event, false);
                }}
                onPointerCancel={() => {
                  isDraggingTimelineRef.current = false;
                }}
                onClick={(event: any) => {
                  isDraggingTimelineRef.current = false;
                  if (!isPrimaryMouseClick(event) || !onSeekToTime || duration <= 0) return;
                  event?.stopPropagation?.();
                  onUserPointerActivity?.();
                  seekFromPointerEvent(event, false);
                }}
              >
                {chapters.length > 1 ? (
                  <View pointerEvents="none" style={styles.trackChaptersRow}>
                    {chapters.map((ch) => {
                      const chLen = ch.endTime - ch.startTime;
                      let fillPercent = 0;
                      if (chLen > 0) {
                        if (displayTime >= ch.endTime) {
                          fillPercent = 100;
                        } else if (displayTime > ch.startTime) {
                          fillPercent = Math.min(
                            100,
                            Math.max(0, ((displayTime - ch.startTime) / chLen) * 100),
                          );
                        }
                      }
                      return (
                        <View
                          key={ch.id}
                          style={[
                            styles.chapterSegment,
                            {
                              flex: ch.flex,
                              backgroundColor: ch.unplayedColor,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.chapterSegmentFill,
                              {
                                width: `${fillPercent}%`,
                                backgroundColor: ch.playedColor,
                              },
                            ]}
                          />
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  <View pointerEvents="none" style={styles.trackBackground}>
                    <View style={[styles.trackFilled, { width: `${progressPercent}%` }]} />
                  </View>
                )}
              </View>
              <Text style={styles.timeLabel}>
                {formatTime(duration)} {displayRemaining > 0 ? `(-${formatTime(displayRemaining)})` : ''}
              </Text>
            </View>

            {/* Bottom Controls Row: Indietro a sinistra, Trasporto al centro, Apri cassetto a destra */}
            <SpatialNavigationView direction="horizontal" style={styles.bottomControlsRow}>
              {/* Bottom Left: Indietro opzionale e Riavvio puntata */}
              <View style={styles.bottomControlsLeft}>
                {showBackButton && onBack && (
                  <TVFocusable
                    onSelect={onBack}
                    style={styles.iconButton}
                    focusedStyle={styles.iconButtonFocused}
                    accessibilityLabel="Indietro"
                  >
                    {({ isFocused }) => (
                      <View style={styles.iconButtonInner}>
                        <ArrowLeft
                          size={18}
                          color={isFocused ? theme.colors.focusRing : theme.colors.text}
                          weight="bold"
                        />
                      </View>
                    )}
                  </TVFocusable>
                )}

                {onRestart && (
                  <TVFocusable
                    onSelect={onRestart}
                    style={styles.iconButton}
                    focusedStyle={styles.iconButtonFocused}
                    accessibilityLabel="Riavvia episodio dall'inizio"
                  >
                    {({ isFocused }) => (
                      <View style={styles.iconButtonInner}>
                        <ArrowCounterClockwise
                          size={18}
                          color={isFocused ? theme.colors.focusRing : theme.colors.text}
                          weight="bold"
                        />
                      </View>
                    )}
                  </TVFocusable>
                )}
              </View>

              {/* Bottom Center: Precedente (se disp.), Rewind (-10s), Play/Pausa, FastForward (+10s), Successivo (se disp.) */}
              <View style={styles.bottomControlsCenter}>
                {prevEpisode ? (
                  <TVFocusable
                    onSelect={() => onSwitchEpisode(prevEpisode)}
                    style={styles.iconButton}
                    focusedStyle={styles.iconButtonFocused}
                  >
                    {({ isFocused }) => (
                      <View style={styles.iconButtonInner}>
                        <SkipBack
                          size={18}
                          color={isFocused ? theme.colors.focusRing : theme.colors.text}
                          weight="fill"
                        />
                      </View>
                    )}
                  </TVFocusable>
                ) : null}

                {onRewind && (
                  <TVFocusable
                    onSelect={onRewind}
                    style={styles.iconButton}
                    focusedStyle={styles.iconButtonFocused}
                  >
                    {({ isFocused }) => (
                      <View style={styles.iconButtonInner}>
                        <Rewind
                          size={18}
                          color={isFocused ? theme.colors.focusRing : theme.colors.text}
                          weight="fill"
                        />
                      </View>
                    )}
                  </TVFocusable>
                )}

                <TVFocusable
                  autoFocus
                  onSelect={onPlayPause}
                  style={styles.playPauseButton}
                  focusedStyle={styles.playPauseButtonFocused}
                >
                  {({ isFocused }) => (
                    <View style={styles.playPauseInner}>
                      {paused ? (
                        <Play
                          size={22}
                          color={isFocused ? theme.colors.text : theme.colors.textOnPrimary}
                          weight="fill"
                        />
                      ) : (
                        <Pause
                          size={22}
                          color={isFocused ? theme.colors.text : theme.colors.textOnPrimary}
                          weight="fill"
                        />
                      )}
                    </View>
                  )}
                </TVFocusable>

                {onFastForward && (
                  <TVFocusable
                    onSelect={onFastForward}
                    style={styles.iconButton}
                    focusedStyle={styles.iconButtonFocused}
                  >
                    {({ isFocused }) => (
                      <View style={styles.iconButtonInner}>
                        <FastForward
                          size={18}
                          color={isFocused ? theme.colors.focusRing : theme.colors.text}
                          weight="fill"
                        />
                      </View>
                    )}
                  </TVFocusable>
                )}

                {nextEpisode ? (
                  <TVFocusable
                    onSelect={() => onSwitchEpisode(nextEpisode)}
                    style={styles.iconButton}
                    focusedStyle={styles.iconButtonFocused}
                  >
                    {({ isFocused }) => (
                      <View style={styles.iconButtonInner}>
                        <SkipForward
                          size={18}
                          color={isFocused ? theme.colors.focusRing : theme.colors.text}
                          weight="fill"
                        />
                      </View>
                    )}
                  </TVFocusable>
                ) : null}
              </View>

              {/* Bottom Right: Controlli rapidi e Freccia in basso per aprire la lista episodi */}
              <View style={styles.bottomControlsRight}>
                {onOpenQuickControls && (
                  <TVFocusable
                    onSelect={onOpenQuickControls}
                    style={styles.iconButton}
                    focusedStyle={styles.iconButtonFocused}
                  >
                    {({ isFocused }) => (
                      <View style={styles.iconButtonInner}>
                        <Sliders
                          size={18}
                          color={isFocused ? theme.colors.focusRing : theme.colors.text}
                          weight="bold"
                        />
                      </View>
                    )}
                  </TVFocusable>
                )}

                <TVFocusable
                  onSelect={() => {
                    onOpenEpisodesDrawer(); // setActiveOverlay('episodesDrawer')
                  }}
                  style={styles.iconButton}
                  focusedStyle={styles.iconButtonFocused}
                >
                  {({ isFocused }) => (
                    <View style={styles.iconButtonInner}>
                      <ArrowDown
                        size={18}
                        color={isFocused ? theme.colors.focusRing : theme.colors.text}
                        weight="bold"
                      />
                    </View>
                  )}
                </TVFocusable>
              </View>
            </SpatialNavigationView>

            {/* D-Pad Hints Row (Visual guide only) */}
            <View style={styles.dpadHintsRow}>
              <View style={styles.hintItem}>
                <View style={styles.keyBadge}><Text style={styles.keyText}>◄ / ►</Text></View>
                <Text style={styles.hintText}>Seek 10s</Text>
              </View>

              <View style={styles.hintItem}>
                <View style={styles.keyBadge}><Text style={styles.keyText}>▼</Text></View>
                <Text style={styles.hintText}>Episodi</Text>
              </View>

              <View style={styles.hintItem}>
                <View style={styles.keyBadge}><Text style={styles.keyText}>▲</Text></View>
                <Text style={styles.hintText}>Chiudi</Text>
              </View>
            </View>
          </LinearGradient>
        </View>
      )}
    </>
  );
};
