import React from 'react';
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
  SkipBack,
  SkipForward,
  Clock,
  Sliders,
} from 'phosphor-react-native';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { TVFocusable } from '@/components';
import type { Episode } from '@/types';
import { formatTime } from '../helpers';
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
  playPauseScale: SharedValue<number>;
  playPauseOpacity: SharedValue<number>;
  onBack: () => void;
  onPlayPause: () => void;
  onSwitchEpisode: (ep: Episode) => void;
  onOpenEpisodesDrawer: () => void;
  onRewind?: () => void;
  onFastForward?: () => void;
  onOpenQuickControls?: () => void;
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
  playPauseScale,
  playPauseOpacity,
  onBack,
  onPlayPause,
  onSwitchEpisode,
  onOpenEpisodesDrawer,
  onRewind,
  onFastForward,
  onOpenQuickControls,
}) => {
  const { theme } = useUnistyles();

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
            <Pause size={48} color={theme.colors.text} weight="fill" />
          ) : (
            <Play size={48} color={theme.colors.text} weight="fill" />
          )}
        </View>
      </Animated.View>

      {/* Seek Accumulator Badge Overlay (+10s, +20s, -10s) */}
      {seekAccumulator !== 0 && (
        <View style={styles.seekBadgeContainer} pointerEvents="none">
          <View style={styles.seekBadge}>
            {seekAccumulator > 0 ? (
              <FastForward size={32} color={theme.colors.text} weight="fill" />
            ) : (
              <Rewind size={32} color={theme.colors.text} weight="fill" />
            )}
            <Text style={styles.seekBadgeText}>
              {seekAccumulator > 0 ? `+${seekAccumulator}s` : `${seekAccumulator}s`}
            </Text>
          </View>
        </View>
      )}

      {/* Resume / Action Toast Notification */}
      {resumeNotice && (
        <View style={styles.resumeToast} pointerEvents="none">
          <Clock size={20} color={theme.colors.text} weight="bold" />
          <Text style={styles.resumeToastText}>{resumeNotice}</Text>
        </View>
      )}

      {/* On-Screen Display (OSD Controls & Header & Timeline) */}
      {visible && (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
          {/* Top Gradient Header */}
          <LinearGradient
            colors={
              theme.name === 'light'
                ? ['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.4)', 'transparent']
                : ['rgba(0, 0, 0, 0.95)', 'rgba(0, 0, 0, 0.4)', 'transparent']
            }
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
            colors={
              theme.name === 'light'
                ? ['transparent', 'rgba(255, 255, 255, 0.65)', 'rgba(255, 255, 255, 0.98)']
                : ['transparent', 'rgba(0, 0, 0, 0.65)', 'rgba(0, 0, 0, 0.98)']
            }
            style={styles.bottomTimelineGradient}
          >
            {/* Timeline Progress Bar */}
            <View style={styles.timelineRow}>
              <Text style={styles.timeLabel}>{formatTime(displayTime)}</Text>
              <View style={styles.trackBackground}>
                <View style={[styles.trackFilled, { width: `${progressPercent}%` }]} />
              </View>
              <Text style={styles.timeLabel}>
                {formatTime(duration)} {displayRemaining > 0 ? `(-${formatTime(displayRemaining)})` : ''}
              </Text>
            </View>

            {/* Bottom Controls Row: Indietro a sinistra, Trasporto al centro, Apri cassetto a destra */}
            <SpatialNavigationView direction="horizontal" style={styles.bottomControlsRow}>
              {/* Bottom Left: Indietro con la sola icona */}
              <View style={styles.bottomControlsLeft}>
                <TVFocusable
                  onSelect={onBack}
                  style={styles.iconButton}
                  focusedStyle={styles.iconButtonFocused}
                >
                  {({ isFocused }) => (
                    <View style={styles.iconButtonInner}>
                      <ArrowLeft
                        size={22}
                        color={isFocused ? theme.colors.focusRing : theme.colors.text}
                        weight="bold"
                      />
                    </View>
                  )}
                </TVFocusable>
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
                          size={22}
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
                          size={22}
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
                  {() => (
                    <View style={styles.playPauseInner}>
                      {paused ? (
                        <Play size={26} color={theme.colors.text} weight="fill" />
                      ) : (
                        <Pause size={26} color={theme.colors.text} weight="fill" />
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
                          size={22}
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
                          size={22}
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
                          size={22}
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
                        size={22}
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
