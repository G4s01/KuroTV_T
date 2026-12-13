import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { FastForward, Rewind } from 'phosphor-react-native';
import type { AniSkipResult } from '@/types';
import {
  SCRUB_KNOB_SIZE,
  SCRUB_PREVIEW_PILL_WIDTH,
  computeScrubCardOffsetX,
  computeScrubKnobOffsetX,
  formatScrubDelta,
  getScrubSpeedMultiplierLabel,
} from '../scrub-state';
import {
  computeTimelineChapters,
  findChapterAtTime,
  formatTime,
  getAniSkipChapterBadge,
} from '../helpers';
import { styles } from '../player.styles';

const EASE_OUT_UI = Easing.bezier(0.23, 1, 0.32, 1);

export interface PlayerTimelineScrubberProps {
  visible: boolean;
  isPreviewSeeking?: boolean;
  duration: number;
  aniSkipResults?: AniSkipResult[];
  scrubActive: SharedValue<boolean>;
  scrubAdvancing: SharedValue<boolean>;
  scrubCurrentTime: SharedValue<number>;
  scrubStartTime: SharedValue<number>;
  scrubElapsedMs: SharedValue<number>;
  scrubDuration: SharedValue<number>;
  scrubDirection: SharedValue<-1 | 1>;
  scrubTimeEpoch?: SharedValue<number>;
  scrubUiAdvanced?: SharedValue<boolean>;
  initialTargetTime: number;
  initialDeltaSeconds: number;
  initialDirection: -1 | 1;
  onScrubUiSync?: (epoch: number, time: number, uiAdvanced: boolean) => void;
}

interface ScrubLabelSnapshot {
  targetTime: number;
  deltaSeconds: number;
  speedLabel: string;
  direction: -1 | 1;
  isAdvancing: boolean;
}

export const PlayerTimelineScrubber = React.memo<PlayerTimelineScrubberProps>(
  ({
    visible,
    isPreviewSeeking = false,
    duration,
    aniSkipResults,
    scrubActive,
    scrubAdvancing,
    scrubCurrentTime,
    scrubStartTime,
    scrubElapsedMs,
    scrubDuration,
    scrubDirection,
    scrubTimeEpoch,
    scrubUiAdvanced,
    initialTargetTime,
    initialDeltaSeconds,
    initialDirection,
    onScrubUiSync,
  }) => {
    const { theme, rt } = useUnistyles();
    void rt.themeName;
    const reducedMotion = useReducedMotion();

    const [hasEverBeenVisible, setHasEverBeenVisible] = useState(
      visible || duration > 0,
    );
    const [prevVisible, setPrevVisible] = useState(visible);
    const [trackWidthState, setTrackWidthState] = useState<number>(0);

    useEffect(() => {
      if (duration > 0 && !hasEverBeenVisible) {
        setHasEverBeenVisible(true);
      }
    }, [duration, hasEverBeenVisible]);

    const [labelSnapshot, setLabelSnapshot] = useState<ScrubLabelSnapshot>({
      targetTime: initialTargetTime,
      deltaSeconds: initialDeltaSeconds,
      speedLabel: '1X',
      direction: initialDirection,
      isAdvancing: true,
    });

    if (visible !== prevVisible) {
      setPrevVisible(visible);
      if (visible) {
        if (!hasEverBeenVisible) {
          setHasEverBeenVisible(true);
        }
        setLabelSnapshot({
          targetTime: initialTargetTime,
          deltaSeconds: initialDeltaSeconds,
          speedLabel: '1X',
          direction: initialDirection,
          isAdvancing: true,
        });
      }
    }

    const hudOpacity = useSharedValue(visible ? 1 : 0);
    const hudTranslateY = useSharedValue(visible || reducedMotion ? 0 : 20);
    const wasVisibleRef = useRef<boolean>(visible);
    const trackWidthSV = useSharedValue(0);
    const trackOffsetXSV = useSharedValue(0);
    const stageWidthSV = useSharedValue(0);

    useEffect(() => {
      const wasVisible = wasVisibleRef.current;
      wasVisibleRef.current = visible;
      if (visible) {
        hudOpacity.set(
          reducedMotion
            ? 1
            : withTiming(1, { duration: 130, easing: EASE_OUT_UI }),
        );
        hudTranslateY.set(
          reducedMotion
            ? 0
            : withTiming(0, { duration: 145, easing: EASE_OUT_UI }),
        );
      } else if (wasVisible && hasEverBeenVisible) {
        hudOpacity.set(
          reducedMotion
            ? 0
            : withTiming(0, { duration: 140, easing: EASE_OUT_UI }),
        );
        hudTranslateY.set(
          reducedMotion
            ? 0
            : withTiming(18, { duration: 140, easing: EASE_OUT_UI }),
        );
      }
    }, [visible, hasEverBeenVisible, reducedMotion, hudOpacity, hudTranslateY]);

    const syncLabelsFromUI = useCallback(
      (
        nextTime: number,
        startTime: number,
        elapsedMs: number,
        totalDuration: number,
        dir: -1 | 1,
        advancing: boolean,
        epoch: number,
        uiAdvanced: boolean,
      ) => {
        onScrubUiSync?.(epoch, nextTime, uiAdvanced);
        const roundedTarget = Math.round(nextTime);
        const roundedDelta = Math.round(nextTime - startTime);
        const nextSpeedLabel = getScrubSpeedMultiplierLabel(
          elapsedMs,
          totalDuration,
        );
        setLabelSnapshot((prev) => {
          if (
            prev.targetTime === roundedTarget &&
            prev.deltaSeconds === roundedDelta &&
            prev.speedLabel === nextSpeedLabel &&
            prev.direction === dir &&
            prev.isAdvancing === advancing
          ) {
            return prev;
          }
          return {
            targetTime: roundedTarget,
            deltaSeconds: roundedDelta,
            speedLabel: nextSpeedLabel,
            direction: dir,
            isAdvancing: advancing,
          };
        });
      },
      [onScrubUiSync],
    );

    useAnimatedReaction(
      () => {
        if (!scrubActive.get()) return null;
        const elapsed = scrubElapsedMs.get();
        const bucket = Math.floor(elapsed / 85);
        const sec = Math.round(scrubCurrentTime.get());
        const advancing = scrubAdvancing.get();
        const dir = scrubDirection.get();
        const epoch = scrubTimeEpoch ? scrubTimeEpoch.get() : 0;
        const uiAdvanced = scrubUiAdvanced ? scrubUiAdvanced.get() : false;
        return {
          bucket,
          sec,
          elapsed,
          advancing,
          epoch,
          uiAdvanced,
          time: scrubCurrentTime.get(),
          start: scrubStartTime.get(),
          dur: scrubDuration.get(),
          dir,
        };
      },
      (next, prev) => {
        if (!next) return;
        if (
          prev &&
          next.bucket === prev.bucket &&
          next.sec === prev.sec &&
          next.advancing === prev.advancing &&
          next.dir === prev.dir &&
          next.epoch === prev.epoch &&
          next.uiAdvanced === prev.uiAdvanced
        ) {
          return;
        }
        scheduleOnRN(
          syncLabelsFromUI,
          next.time,
          next.start,
          next.elapsed,
          next.dur,
          next.dir,
          next.advancing,
          next.epoch,
          next.uiAdvanced,
        );
      },
      [syncLabelsFromUI],
    );

    const handleStageLayout = useCallback(
      (e: LayoutChangeEvent) => {
        stageWidthSV.set(e.nativeEvent.layout.width);
      },
      [stageWidthSV],
    );

    const handleTrackLayout = useCallback(
      (e: LayoutChangeEvent) => {
        const { x, width } = e.nativeEvent.layout;
        trackOffsetXSV.set(x);
        trackWidthSV.set(width);
        setTrackWidthState(width);
      },
      [trackOffsetXSV, trackWidthSV],
    );

    const animatedContainerStyle = useAnimatedStyle(() => ({
      opacity: hudOpacity.get(),
      transform: [{ translateY: hudTranslateY.get() }],
    }));

    const animatedFillStyle = useAnimatedStyle(() => {
      const dur = scrubDuration.get();
      const tw = trackWidthSV.get();
      if (dur <= 0 || tw <= 0) {
        return { width: 0 };
      }
      const ratio = Math.max(0, Math.min(1, scrubCurrentTime.get() / dur));
      return { width: ratio * tw };
    });

    const animatedKnobStyle = useAnimatedStyle(() => {
      const dur = scrubDuration.get();
      const tw = trackWidthSV.get();
      if (dur <= 0 || tw <= 0) {
        return { transform: [{ translateX: 0 }] };
      }
      const ratio = Math.max(0, Math.min(1, scrubCurrentTime.get() / dur));
      const x = computeScrubKnobOffsetX(ratio, tw, SCRUB_KNOB_SIZE);
      return { transform: [{ translateX: x }] };
    });

    const animatedOriginStyle = useAnimatedStyle(() => {
      const dur = scrubDuration.get();
      const tw = trackWidthSV.get();
      if (dur <= 0 || tw <= 0) {
        return { opacity: 0, transform: [{ translateX: 0 }] };
      }
      const originRatio = Math.max(0, Math.min(1, scrubStartTime.get() / dur));
      const curRatio = Math.max(0, Math.min(1, scrubCurrentTime.get() / dur));
      const moved = Math.abs(curRatio - originRatio) > 0.006 ? 1 : 0;
      const x = Math.max(0, Math.min(tw - 2, originRatio * tw - 1));
      return {
        opacity: moved,
        transform: [{ translateX: x }],
      };
    });

    const animatedCardStyle = useAnimatedStyle(() => {
      const dur = scrubDuration.get();
      const tw = trackWidthSV.get();
      const tx = trackOffsetXSV.get();
      const sw = stageWidthSV.get();
      if (dur <= 0 || tw <= 0) {
        return { transform: [{ translateX: 0 }] };
      }
      const ratio = Math.max(0, Math.min(1, scrubCurrentTime.get() / dur));
      const knobCenterInStage = tx + ratio * tw;
      const stageSpan = sw > 0 ? sw : tw + tx * 2;
      const stageRatio =
        stageSpan > 0 ? Math.max(0, Math.min(1, knobCenterInStage / stageSpan)) : 0;
      const cardX = computeScrubCardOffsetX(
        stageRatio,
        stageSpan,
        SCRUB_PREVIEW_PILL_WIDTH,
      );
      return { transform: [{ translateX: cardX }] };
    });

    const animatedStemStyle = useAnimatedStyle(() => {
      const dur = scrubDuration.get();
      const tw = trackWidthSV.get();
      const tx = trackOffsetXSV.get();
      if (dur <= 0 || tw <= 0) {
        return { transform: [{ translateX: 0 }] };
      }
      const ratio = Math.max(0, Math.min(1, scrubCurrentTime.get() / dur));
      const stemX = tx + ratio * tw - 1;
      return { transform: [{ translateX: stemX }] };
    });

    const bottomGradientColors = useMemo<[string, string, string]>(
      () => ['transparent', theme.colors.scrimMid, theme.colors.scrimEnd],
      [theme.colors.scrimMid, theme.colors.scrimEnd],
    );

    const chapters = useMemo(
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
    const activeChapter =
      hasChapters && chapters.length > 1
        ? findChapterAtTime(labelSnapshot.targetTime, chapters)
        : null;
    const chapterBadge = hasChapters
      ? activeChapter
        ? {
            type: activeChapter.type,
            label: activeChapter.label,
            color: activeChapter.playedColor,
            borderColor: activeChapter.playedColor,
          }
        : getAniSkipChapterBadge(
            labelSnapshot.targetTime,
            duration,
            aniSkipResults,
            theme.colors,
          )
      : null;

    if (!hasEverBeenVisible && !visible) return null;

    const clampedTarget = Math.max(0, Math.min(duration, labelSnapshot.targetTime));
    const remaining = duration > 0 ? Math.max(0, duration - clampedTarget) : 0;

    return (
      <Animated.View
        style={[styles.scrubOverlayContainer, animatedContainerStyle]}
        pointerEvents="none"
      >
        <LinearGradient
          colors={bottomGradientColors}
          style={styles.scrubGradient}
        >
          {/* Floating 60fps Live Scrubbing Pill Stage */}
          <View style={styles.scrubCardStage} onLayout={handleStageLayout}>
            <Animated.View
              style={[styles.scrubPreviewPillWrap, animatedCardStyle]}
            >
              {(chapterBadge && chapterBadge.type !== 'episode') ||
              labelSnapshot.isAdvancing ? (
                <View style={styles.scrubCardTopRow}>
                  {chapterBadge && chapterBadge.type !== 'episode' ? (
                    <View
                      style={[
                        styles.scrubChapterPill,
                        { borderColor: chapterBadge.borderColor },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.scrubChapterPillText,
                          { color: chapterBadge.color },
                        ]}
                      >
                        {chapterBadge.label}
                      </Text>
                    </View>
                  ) : null}

                  {labelSnapshot.isAdvancing ? (
                    <View style={styles.scrubSpeedPill}>
                      {labelSnapshot.direction > 0 ? (
                        <FastForward
                          size={11}
                          color={theme.colors.primary}
                          weight="fill"
                        />
                      ) : (
                        <Rewind
                          size={11}
                          color={theme.colors.primary}
                          weight="fill"
                        />
                      )}
                      <Text style={styles.scrubSpeedText}>
                        {labelSnapshot.speedLabel}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.scrubCardBottomRow}>
                <View style={styles.scrubTimeLoadingRow}>
                  <Text style={styles.scrubTargetTimeText}>
                    {formatTime(clampedTarget)}
                  </Text>
                  {isPreviewSeeking ? (
                    <ActivityIndicator
                      size="small"
                      color={theme.colors.primary}
                    />
                  ) : null}
                </View>
                <View style={styles.scrubDeltaBadge}>
                  <Text style={styles.scrubDeltaText}>
                    {formatScrubDelta(labelSnapshot.deltaSeconds)}
                  </Text>
                </View>
              </View>
            </Animated.View>

            {/* Vertical Connector Stem Tracking Playhead */}
            <Animated.View
              style={[styles.scrubPointerStem, animatedStemStyle]}
            />
          </View>

          {/* Enhanced Timeline Track Row */}
          <View style={styles.scrubTimelineRow}>
            <Text style={styles.timeLabel}>{formatTime(clampedTarget)}</Text>

            <View style={styles.scrubTrackWrapper} onLayout={handleTrackLayout}>
              <View style={styles.scrubTrackBase}>
                {chapters.length > 1 ? (
                  <View style={styles.scrubTrackChaptersRow}>
                    {chapters.map((ch) => (
                      <View
                        key={ch.id}
                        style={[
                          styles.scrubChapterSegment,
                          {
                            flex: ch.flex,
                            backgroundColor: ch.unplayedColor,
                          },
                        ]}
                      />
                    ))}
                  </View>
                ) : null}

                <Animated.View
                  style={[styles.scrubTrackFillClip, animatedFillStyle]}
                >
                  {chapters.length > 1 ? (
                    <View
                      style={[
                        styles.scrubTrackChaptersRow,
                        trackWidthState > 0
                          ? { width: trackWidthState }
                          : undefined,
                      ]}
                    >
                      {chapters.map((ch) => (
                        <View
                          key={`${ch.id}-fill`}
                          style={[
                            styles.scrubChapterSegment,
                            {
                              flex: ch.flex,
                              backgroundColor: ch.playedColor,
                            },
                          ]}
                        />
                      ))}
                    </View>
                  ) : (
                    <View style={styles.scrubTrackFillSolid} />
                  )}
                </Animated.View>
              </View>

              {/* Origin Playback Marker */}
              <Animated.View
                style={[styles.scrubOriginMarker, animatedOriginStyle]}
              />

              {/* 60fps UI-Thread Scrub Knob */}
              <Animated.View style={[styles.scrubKnob, animatedKnobStyle]} />
            </View>

            <Text style={styles.timeLabel}>
              {formatTime(duration)}
              {remaining > 0 ? ` (-${formatTime(remaining)})` : ''}
            </Text>
          </View>

          <View style={styles.scrubHintRow}>
            <Text style={styles.scrubHintText}>
              ◄ / ► REGOLA • OK CONFERMA • INDIETRO ANNULLA
            </Text>
          </View>
        </LinearGradient>
      </Animated.View>
    );
  },
);

PlayerTimelineScrubber.displayName = 'PlayerTimelineScrubber';
