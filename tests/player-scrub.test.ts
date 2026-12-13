import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  SCRUB_ADVANCE_STOP_MS,
  SCRUB_FINE_STEP_SECONDS,
  SCRUB_HOLD_TRIGGER_MS,
  SCRUB_KNOB_SIZE,
  SCRUB_LIVE_SEEK_MIN_DELTA_SECONDS,
  SCRUB_LIVE_SEEK_THROTTLE_MS,
  SCRUB_MIN_SPEED_PER_SEC,
  SCRUB_PREVIEW_CARD_WIDTH,
  SCRUB_PREVIEW_PILL_WIDTH,
  SCRUB_REHOLD_TRIGGER_MS,
  SCRUB_TAP_DISAMBIGUATION_MS,
  applyFineScrubStep,
  clampScrubTime,
  computeScrubCardOffsetX,
  computeScrubKnobOffsetX,
  computeScrubSpeedPerSecond,
  evaluateBurstTapStreak,
  formatScrubDelta,
  getScrubSpeedMultiplierLabel,
  isSyntheticRepeatPress,
  resolveInitialScrubTime,
  shouldCommitSeekAfterPreview,
  shouldIssueLivePreviewSeek,
  shouldPromoteBurstOnPressDown,
} from '../src/screens/player/scrub-state';

describe('Player D-Pad Continuous Timeline Scrubbing', () => {
  it('clamps scrub time safely across valid, negative, overflow, and zero-duration inputs', () => {
    assert.strictEqual(clampScrubTime(125, 1440), 125);
    assert.strictEqual(clampScrubTime(-18, 1440), 0);
    assert.strictEqual(clampScrubTime(1600, 1440), 1440);
    assert.strictEqual(clampScrubTime(100, 0), 0);
    assert.strictEqual(clampScrubTime(Number.NaN, 1440), 0);
    assert.strictEqual(clampScrubTime(100, Number.NaN), 0);
  });

  it('computes progressive scrubbing acceleration curve and speed multiplier labels', () => {
    const animeDur = 1440; // 24 min
    const movieDur = 7200; // 2 hours

    assert.strictEqual(computeScrubSpeedPerSecond(0, animeDur), SCRUB_MIN_SPEED_PER_SEC);
    assert.strictEqual(computeScrubSpeedPerSecond(800, animeDur), SCRUB_MIN_SPEED_PER_SEC);
    assert.strictEqual(getScrubSpeedMultiplierLabel(400, animeDur), '1X');

    const midRamp = computeScrubSpeedPerSecond(1500, animeDur);
    assert.ok(midRamp > 20 && midRamp < 36, `Expected midRamp in (20, 36), got ${midRamp}`);
    assert.strictEqual(getScrubSpeedMultiplierLabel(1500, animeDur), '2X');

    const fastRamp = computeScrubSpeedPerSecond(3100, animeDur);
    assert.ok(fastRamp > 50 && fastRamp < 78, `Expected fastRamp in (50, 78), got ${fastRamp}`);
    assert.strictEqual(getScrubSpeedMultiplierLabel(3100, animeDur), '4X');

    const animeTop = computeScrubSpeedPerSecond(6000, animeDur);
    assert.strictEqual(animeTop, 90);
    assert.strictEqual(getScrubSpeedMultiplierLabel(6000, animeDur), '6X');

    const movieTop = computeScrubSpeedPerSecond(6000, movieDur);
    assert.strictEqual(movieTop, 240);
    assert.strictEqual(getScrubSpeedMultiplierLabel(6000, movieDur), '8X');
  });

  it('clamps floating preview card and knob offsets cleanly within track bounds', () => {
    const trackWidth = 800;

    // Start edge: card stays pinned at left bound 0
    assert.strictEqual(computeScrubCardOffsetX(0, trackWidth, SCRUB_PREVIEW_CARD_WIDTH), 0);
    // Center: centered over playhead
    assert.strictEqual(
      computeScrubCardOffsetX(0.5, trackWidth, SCRUB_PREVIEW_CARD_WIDTH),
      400 - SCRUB_PREVIEW_CARD_WIDTH / 2,
    );
    // End edge: card clamped at trackWidth - cardWidth
    assert.strictEqual(
      computeScrubCardOffsetX(1, trackWidth, SCRUB_PREVIEW_CARD_WIDTH),
      trackWidth - SCRUB_PREVIEW_CARD_WIDTH,
    );
    // Narrow container guard
    assert.strictEqual(computeScrubCardOffsetX(0.5, 150, SCRUB_PREVIEW_CARD_WIDTH), 0);

    // Knob centering & bounds
    assert.strictEqual(computeScrubKnobOffsetX(0, trackWidth, SCRUB_KNOB_SIZE), 0);
    assert.strictEqual(
      computeScrubKnobOffsetX(0.5, trackWidth, SCRUB_KNOB_SIZE),
      400 - SCRUB_KNOB_SIZE / 2,
    );
    assert.strictEqual(
      computeScrubKnobOffsetX(1, trackWidth, SCRUB_KNOB_SIZE),
      trackWidth - SCRUB_KNOB_SIZE,
    );
  });

  it('merges pending tap seekAccumulator when transitioning to continuous hold', () => {
    assert.strictEqual(SCRUB_HOLD_TRIGGER_MS, 240);
    assert.strictEqual(resolveInitialScrubTime(120, 20, 1440), 140);
    assert.strictEqual(resolveInitialScrubTime(15, -30, 1440), 0);
    assert.strictEqual(resolveInitialScrubTime(1430, 30, 1440), 1440);
  });

  it('formats scrub delta timestamps cleanly in uppercase', () => {
    assert.strictEqual(formatScrubDelta(0), '0S');
    assert.strictEqual(formatScrubDelta(24.4), '+24S');
    assert.strictEqual(formatScrubDelta(-15.2), '-15S');
    assert.strictEqual(formatScrubDelta(135), '+02:15');
    assert.strictEqual(formatScrubDelta(-3930), '-01:05:30');
  });

  it('detects synthetic X11 UP->DOWN auto-repeats and multi-tap IR/CEC burst holds without affecting normal taps', () => {
    // 1. X11 synthetic repeat: ACTION_DOWN arrives 2ms after ACTION_UP while tap timer is pending
    assert.strictEqual(
      isSyntheticRepeatPress({
        direction: 1,
        lastUpDirection: 1,
        lastUpTimestamp: 1000,
        now: 1002,
        hasPendingTap: true,
      }),
      true,
    );

    // Normal quick second tap (> SCRUB_TAP_DISAMBIGUATION_MS) or opposite direction does NOT trigger
    assert.strictEqual(
      isSyntheticRepeatPress({
        direction: 1,
        lastUpDirection: 1,
        lastUpTimestamp: 1000,
        now: 1000 + SCRUB_TAP_DISAMBIGUATION_MS + 30,
        hasPendingTap: false,
      }),
      false,
    );
    assert.strictEqual(
      isSyntheticRepeatPress({
        direction: -1,
        lastUpDirection: 1,
        lastUpTimestamp: 1000,
        now: 1002,
        hasPendingTap: true,
      }),
      false,
    );

    // 2. IR/CEC burst streak: 2 completed taps remain regular taps, 3rd press promotes to continuous scrub
    const t1 = evaluateBurstTapStreak({ dir: null, count: 0, lastTimestamp: 0 }, 1, 1000);
    assert.strictEqual(t1.shouldStartBurstScrub, false);
    assert.strictEqual(t1.nextStreak.count, 1);

    const t2 = evaluateBurstTapStreak(t1.nextStreak, 1, 1200);
    assert.strictEqual(t2.shouldStartBurstScrub, false);
    assert.strictEqual(t2.nextStreak.count, 2);
    assert.strictEqual(shouldPromoteBurstOnPressDown(t2.nextStreak, 1, 1380), true);
    assert.strictEqual(shouldPromoteBurstOnPressDown(t2.nextStreak, -1, 1380), false);
    assert.strictEqual(shouldPromoteBurstOnPressDown(t2.nextStreak, 1, 1900), false);

    // ACTION_UP-only fallback triggers on 3rd rapid UP
    const t3 = evaluateBurstTapStreak(t2.nextStreak, 1, 1380);
    assert.strictEqual(t3.shouldStartBurstScrub, true);
    assert.ok(SCRUB_ADVANCE_STOP_MS <= 100);
    assert.ok(SCRUB_REHOLD_TRIGGER_MS >= 150);

    // Sticky Scrub Mode discrete fine-tuning step (±5s) clamped to [0, duration]
    assert.strictEqual(applyFineScrubStep(100, 1, 1440), 100 + SCRUB_FINE_STEP_SECONDS);
    assert.strictEqual(applyFineScrubStep(2, -1, 1440), 0);
    assert.strictEqual(applyFineScrubStep(1438, 1, 1440), 1440);

    // Fullscreen live seek preview thresholds
    assert.ok(SCRUB_LIVE_SEEK_THROTTLE_MS >= 180 && SCRUB_LIVE_SEEK_THROTTLE_MS <= 400);
    assert.ok(SCRUB_PREVIEW_PILL_WIDTH >= 140);
    assert.strictEqual(
      shouldIssueLivePreviewSeek({
        targetTime: 100 + SCRUB_LIVE_SEEK_MIN_DELTA_SECONDS - 0.1,
        lastSeekTime: null,
        originTime: 100,
      }),
      false,
    );
    assert.strictEqual(
      shouldIssueLivePreviewSeek({
        targetTime: 105,
        lastSeekTime: null,
        originTime: 100,
      }),
      true,
    );
    assert.strictEqual(
      shouldIssueLivePreviewSeek({
        targetTime: 105.4,
        lastSeekTime: 105,
        originTime: 100,
      }),
      false,
    );
    assert.strictEqual(shouldCommitSeekAfterPreview(105.4, 105), false);
    assert.strictEqual(shouldCommitSeekAfterPreview(112, 105), true);
    assert.strictEqual(shouldCommitSeekAfterPreview(105, null), true);
  });

  it('verifies PlayerTimelineScrubber UI-thread architecture, barrel export, and semantic styling', () => {
    const scrubberPath = path.resolve(
      process.cwd(),
      'src/screens/player/components/PlayerTimelineScrubber.tsx',
    );
    const stylesPath = path.resolve(
      process.cwd(),
      'src/screens/player/player.styles.ts',
    );
    const indexPath = path.resolve(
      process.cwd(),
      'src/screens/player/components/index.ts',
    );

    const scrubberSrc = fs.readFileSync(scrubberPath, 'utf8');
    const stylesSrc = fs.readFileSync(stylesPath, 'utf8');
    const indexSrc = fs.readFileSync(indexPath, 'utf8');

    assert.ok(scrubberSrc.includes('export const PlayerTimelineScrubber'));
    assert.ok(scrubberSrc.includes('export interface PlayerTimelineScrubberProps'));
    assert.ok(scrubberSrc.includes('useAnimatedReaction'));
    assert.ok(scrubberSrc.includes("from 'react-native-worklets'"));
    assert.ok(scrubberSrc.includes('scheduleOnRN('));
    assert.ok(scrubberSrc.includes('useReducedMotion()'));
    assert.ok(scrubberSrc.includes('pointerEvents="none"'));
    assert.ok(!scrubberSrc.includes('runOnJS'));
    assert.ok(!scrubberSrc.includes('rgba('));
    assert.ok(indexSrc.includes("export * from './PlayerTimelineScrubber'"));

    const scrubTextStyles = [
      'scrubChapterPillText',
      'scrubSpeedText',
      'scrubTargetTimeText',
      'scrubDeltaText',
      'scrubHintText',
    ];
    for (const styleName of scrubTextStyles) {
      const match = stylesSrc.match(new RegExp(`  ${styleName}: \\{[\\s\\S]*?\\n  \\},`));
      assert.ok(match, `Style ${styleName} must exist in player.styles.ts`);
      assert.ok(match[0].includes('fontFamily: theme.typography.fontFamily'));
      assert.ok(match[0].includes("textTransform: 'uppercase'"));
    }
  });

  it('verifies PlayerScreen wiring for hold detection, UI-thread scrub frame callback, and single release seek', () => {
    const playerPath = path.resolve(
      process.cwd(),
      'src/screens/player/index.tsx',
    );
    const playerSrc = fs.readFileSync(playerPath, 'utf8');

    assert.ok(playerSrc.includes('useFrameCallback(handleScrubFrame, false)'));
    assert.ok(playerSrc.includes('SCRUB_HOLD_TRIGGER_MS'));
    assert.ok(playerSrc.includes('SCRUB_ADVANCE_STOP_MS'));
    assert.ok(playerSrc.includes('scrubAdvancing'));
    assert.ok(playerSrc.includes('beginAdvancing('));
    assert.ok(playerSrc.includes('stopAdvancing('));
    assert.ok(playerSrc.includes('applyFineScrubStep('));
    assert.ok(playerSrc.includes('startScrubbing('));
    assert.ok(playerSrc.includes('commitScrubbing('));
    assert.ok(playerSrc.includes('cancelScrubbing('));
    assert.ok(playerSrc.includes('cancelScrubbing({ restorePosition: true })'));
    assert.ok(playerSrc.includes('scheduleLivePreviewSeek('));
    assert.ok(playerSrc.includes('dispatchLivePreviewSeek('));
    assert.ok(playerSrc.includes('onSeek={handleVideoSeek}'));
    assert.ok(playerSrc.includes('isPreviewSeeking={isPreviewSeeking}'));
    assert.ok(playerSrc.includes('malId: effectiveMalId'));
    assert.ok(playerSrc.includes('isScrubAdvancingRef.current'));
    assert.ok(playerSrc.includes('writeScrubCurrentTimeFromJS('));
    assert.ok(playerSrc.includes('readCurrentScrubTimeOnJS('));
    assert.ok(playerSrc.includes('onScrubUiSync={handleScrubUiSync}'));
    assert.ok(!playerSrc.includes('useTmdbBackdrop('));
    assert.ok(playerSrc.includes('paused={paused || isScrubbing}'));
    assert.ok(playerSrc.includes('<PlayerTimelineScrubber'));
    assert.ok(playerSrc.includes('isHorizontalKey'));
    assert.ok(
      fs
        .readFileSync(
          path.resolve(
            process.cwd(),
            'src/screens/player/components/PlayerTimelineScrubber.tsx',
          ),
          'utf8',
        )
        .includes('OK CONFERMA • INDIETRO ANNULLA'),
    );

    // Verify no activeDownKeys.clear() inside onHWKeyEvent callback
    const hwKeyBlock = playerSrc.match(
      /DeviceEventEmitter\.addListener\('onHWKeyEvent'[\s\S]*?\n\s*\}\);/,
    );
    assert.ok(hwKeyBlock, 'Should locate PlayerScreen onHWKeyEvent listener');
    assert.ok(
      !hwKeyBlock[0].includes('activeDownKeys.clear()'),
      'PlayerScreen onHWKeyEvent listener must not call activeDownKeys.clear()',
    );
  });
});
