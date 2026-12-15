export const SCRUB_HOLD_TRIGGER_MS = 240;
export const SCRUB_REHOLD_TRIGGER_MS = 190;
export const SCRUB_FINE_STEP_SECONDS = 5;
export const SCRUB_TAP_DISAMBIGUATION_MS = 85;
export const SCRUB_BURST_STREAK_WINDOW_MS = 340;
export const SCRUB_BURST_TRIGGER_TAPS = 3;
export const SCRUB_ADVANCE_STOP_MS = 65;
export const SCRUB_LIVE_SEEK_THROTTLE_MS = 260;
export const SCRUB_LIVE_SEEK_MIN_DELTA_SECONDS = 0.75;
export const SCRUB_MIN_SPEED_PER_SEC = 12;
export const SCRUB_MAX_SPEED_CAP = 240;
export const SCRUB_PREVIEW_CARD_WIDTH = 192;
export const SCRUB_PREVIEW_PILL_WIDTH = 176;
export const SCRUB_KNOB_SIZE = 16;

export interface TapStreakState {
  dir: -1 | 1 | null;
  count: number;
  lastTimestamp: number;
}

/**
 * Determines whether an incoming ACTION_DOWN immediately after an ACTION_UP
 * (within `SCRUB_TAP_DISAMBIGUATION_MS`) is a synthetic auto-repeat (e.g. X11/emulator).
 */
export function isSyntheticRepeatPress(params: {
  direction: -1 | 1;
  lastUpDirection: -1 | 1 | null;
  lastUpTimestamp: number;
  now: number;
  hasPendingTap: boolean;
}): boolean {
  if (!params.hasPendingTap) return false;
  if (params.lastUpDirection !== params.direction) return false;
  const gap = params.now - params.lastUpTimestamp;
  return gap >= 0 && gap <= SCRUB_TAP_DISAMBIGUATION_MS;
}

/**
 * Advances or resets the rapid-tap streak counter and reports whether a burst hold
 * threshold (`SCRUB_BURST_TRIGGER_TAPS`) has been reached (e.g. IR/CEC remotes).
 */
export function evaluateBurstTapStreak(
  prev: TapStreakState,
  direction: -1 | 1,
  now: number,
): { nextStreak: TapStreakState; shouldStartBurstScrub: boolean } {
  const withinWindow =
    prev.dir === direction &&
    prev.lastTimestamp > 0 &&
    now - prev.lastTimestamp <= SCRUB_BURST_STREAK_WINDOW_MS;
  const nextCount = (withinWindow ? prev.count : 0) + 1;
  const shouldStartBurstScrub = nextCount >= SCRUB_BURST_TRIGGER_TAPS;
  return {
    nextStreak: shouldStartBurstScrub
      ? { dir: null, count: 0, lastTimestamp: 0 }
      : { dir: direction, count: nextCount, lastTimestamp: now },
    shouldStartBurstScrub,
  };
}

/**
 * Checks on ACTION_DOWN whether enough rapid same-direction taps just completed
 * that this new press should immediately promote into continuous burst scrubbing.
 */
export function shouldPromoteBurstOnPressDown(
  prev: TapStreakState,
  direction: -1 | 1,
  now: number,
): boolean {
  if (prev.dir !== direction || prev.lastTimestamp <= 0) return false;
  if (now - prev.lastTimestamp > SCRUB_BURST_STREAK_WINDOW_MS) return false;
  return prev.count + 1 >= SCRUB_BURST_TRIGGER_TAPS;
}

/**
 * Clamps a timeline position safely into `[0, duration]`.
 */
export function clampScrubTime(time: number, duration: number): number {
  'worklet';
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(time)) {
    return 0;
  }
  return Math.max(0, Math.min(duration, time));
}

/**
 * Computes progressive scrubbing speed in video-seconds per real-world second.
 * Pure primitive return avoids per-frame heap allocations inside UI worklets.
 */
export function computeScrubSpeedPerSecond(
  elapsedMs: number,
  duration: number,
): number {
  'worklet';
  const safeElapsed = elapsedMs > 0 ? elapsedMs : 0;
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const topSpeed = Math.max(
    90,
    Math.min(SCRUB_MAX_SPEED_CAP, safeDuration * 0.04),
  );

  if (safeElapsed <= 800) {
    return SCRUB_MIN_SPEED_PER_SEC;
  }
  if (safeElapsed <= 2200) {
    const t = (safeElapsed - 800) / 1400;
    return SCRUB_MIN_SPEED_PER_SEC + t * (36 - SCRUB_MIN_SPEED_PER_SEC);
  }
  if (safeElapsed <= 4000) {
    const t = (safeElapsed - 2200) / 1800;
    return 36 + t * (78 - 36);
  }
  const tailT = Math.min(1, (safeElapsed - 4000) / 1500);
  return 78 + tailT * (topSpeed - 78);
}

/**
 * Returns a compact human-readable speed badge (`1X`, `2X`, `4X`, `6X`, `8X`)
 * reflecting the current progressive acceleration tier.
 */
export function getScrubSpeedMultiplierLabel(
  elapsedMs: number,
  duration: number,
): string {
  const speed = computeScrubSpeedPerSecond(elapsedMs, duration);
  if (speed >= 150) return '8X';
  if (speed >= 85) return '6X';
  if (speed >= 50) return '4X';
  if (speed >= 22) return '2X';
  return '1X';
}

/**
 * Computes the clamped horizontal translation for the floating scrub preview card
 * so it tracks the playhead center while never clipping beyond the track bounds.
 */
export function computeScrubCardOffsetX(
  progressRatio: number,
  trackWidth: number,
  cardWidth: number = SCRUB_PREVIEW_CARD_WIDTH,
): number {
  'worklet';
  if (
    !Number.isFinite(trackWidth) ||
    !Number.isFinite(cardWidth) ||
    trackWidth <= 0 ||
    cardWidth <= 0 ||
    trackWidth <= cardWidth
  ) {
    return 0;
  }
  const safeRatio = Number.isFinite(progressRatio)
    ? Math.max(0, Math.min(1, progressRatio))
    : 0;
  const idealX = safeRatio * trackWidth - cardWidth / 2;
  return Math.max(0, Math.min(trackWidth - cardWidth, idealX));
}

/**
 * Computes the clamped X offset for the circular playhead knob centered on the progress ratio.
 */
export function computeScrubKnobOffsetX(
  progressRatio: number,
  trackWidth: number,
  knobSize: number = SCRUB_KNOB_SIZE,
): number {
  'worklet';
  if (!Number.isFinite(trackWidth) || trackWidth <= 0) {
    return 0;
  }
  const safeRatio = Number.isFinite(progressRatio)
    ? Math.max(0, Math.min(1, progressRatio))
    : 0;
  const maxOffset = Math.max(0, trackWidth - knobSize);
  const idealX = safeRatio * trackWidth - knobSize / 2;
  return Math.max(0, Math.min(maxOffset, idealX));
}

/**
 * Merges any uncommitted quick-tap seek accumulator into the starting scrub position
 * when the user transitions into a continuous hold.
 */
export function resolveInitialScrubTime(
  currentTime: number,
  seekAccumulator: number,
  duration: number,
): number {
  return clampScrubTime(currentTime + seekAccumulator, duration);
}

/**
 * Applies a discrete fine-tuning step (`±SCRUB_FINE_STEP_SECONDS`) while already
 * paused inside Sticky Timeline Scrub Mode.
 */
export function applyFineScrubStep(
  currentScrubTime: number,
  direction: -1 | 1,
  duration: number,
  stepSeconds: number = SCRUB_FINE_STEP_SECONDS,
): number {
  return clampScrubTime(currentScrubTime + direction * stepSeconds, duration);
}

/**
 * Determines whether a live fullscreen preview seek should be dispatched to ExoPlayer
 * without spamming duplicate seeks for sub-second movement around the current position.
 */
export function shouldIssueLivePreviewSeek(params: {
  targetTime: number;
  lastSeekTime: number | null;
  originTime: number;
  minDeltaSeconds?: number;
}): boolean {
  const minDelta = params.minDeltaSeconds ?? SCRUB_LIVE_SEEK_MIN_DELTA_SECONDS;
  const reference =
    params.lastSeekTime !== null ? params.lastSeekTime : params.originTime;
  if (!Number.isFinite(params.targetTime) || !Number.isFinite(reference)) {
    return false;
  }
  return Math.abs(params.targetTime - reference) >= minDelta;
}

/**
 * Determines whether committing scrub mode needs an explicit final seek, or if ExoPlayer
 * already seeked to (or is landing within threshold of) the confirmed target timestamp.
 */
export function shouldCommitSeekAfterPreview(
  targetTime: number,
  lastSeekTime: number | null,
  minDeltaSeconds: number = SCRUB_LIVE_SEEK_MIN_DELTA_SECONDS,
): boolean {
  if (lastSeekTime === null) return true;
  if (!Number.isFinite(targetTime) || !Number.isFinite(lastSeekTime)) return true;
  return Math.abs(targetTime - lastSeekTime) > minDeltaSeconds;
}

/**
 * Formats relative scrub offset into a compact uppercase string (e.g. `+24S`, `-01:30`).
 */
export function formatScrubDelta(deltaSeconds: number): string {
  if (!Number.isFinite(deltaSeconds)) return '0S';
  const rounded = Math.round(deltaSeconds);
  if (rounded === 0) return '0S';
  const sign = rounded > 0 ? '+' : '-';
  const abs = Math.abs(rounded);
  if (abs < 60) {
    return `${sign}${abs}S`;
  }
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  if (h > 0) {
    return `${sign}${pad(h)}:${pad(m)}:${pad(s)}`;
  }
  return `${sign}${pad(m)}:${pad(s)}`;
}

export const RAW_HORIZONTAL_UP_ACK_WINDOW_MS = 180;

export type HorizontalKeyDirection = 'left' | 'right';

export interface RawHorizontalKeyState {
  activeRawDirs: Set<HorizontalKeyDirection>;
  pendingRawUpAckAt: Record<HorizontalKeyDirection, number>;
}

export interface NormalizedHorizontalKeyEvent {
  eventType: HorizontalKeyDirection;
  eventKeyAction: 0 | 1 | undefined;
  isRepeat: boolean;
  hadDown: boolean;
  isLongPress: boolean;
}

export interface HorizontalKeyClassificationResult {
  isHorizontalKey: boolean;
  forwardEvent: NormalizedHorizontalKeyEvent | null;
}

/**
 * Creates mutable tracking state used to pair raw native D-Pad left/right key
 * transitions from MainActivity with ReactAndroidHWInputDeviceHelper fallbacks.
 */
export function createRawHorizontalKeyState(): RawHorizontalKeyState {
  return {
    activeRawDirs: new Set<HorizontalKeyDirection>(),
    pendingRawUpAckAt: { left: 0, right: 0 },
  };
}

/**
 * Resets raw D-Pad horizontal tracking state (e.g. on backgrounding or unmount).
 */
export function resetRawHorizontalKeyState(state: RawHorizontalKeyState): void {
  state.activeRawDirs.clear();
  state.pendingRawUpAckAt.left = 0;
  state.pendingRawUpAckAt.right = 0;
}

/**
 * Normalizes horizontal D-Pad events (`rawDpad*`, `left`/`right`, `dpad*`, `longLeft`/`longRight`),
 * suppressing duplicate `ReactAndroidHWInputDeviceHelper` emissions when raw MainActivity
 * events already own the key press, while preserving `longLeft`/`longRight` hold support.
 */
export function classifyAndNormalizeHorizontalHWKey(
  evt: {
    eventType?: unknown;
    eventKeyAction?: unknown;
    isRepeat?: unknown;
  },
  activeDownKeys: Set<string>,
  rawState: RawHorizontalKeyState,
  now: number,
): HorizontalKeyClassificationResult {
  const eventType = typeof evt.eventType === 'string' ? evt.eventType : '';
  const action =
    evt.eventKeyAction !== undefined ? Number(evt.eventKeyAction) : undefined;

  if (eventType === 'rawDpadLeft' || eventType === 'rawDpadRight') {
    const dir: HorizontalKeyDirection =
      eventType === 'rawDpadLeft' ? 'left' : 'right';
    if (action === 0) {
      const isRepeat =
        typeof evt.isRepeat === 'boolean'
          ? evt.isRepeat
          : rawState.activeRawDirs.has(dir);
      rawState.activeRawDirs.add(dir);
      rawState.pendingRawUpAckAt[dir] = 0;
      return {
        isHorizontalKey: true,
        forwardEvent: {
          eventType: dir,
          eventKeyAction: 0,
          isRepeat,
          hadDown: false,
          isLongPress: false,
        },
      };
    }
    if (action === 1) {
      const hadDown = rawState.activeRawDirs.has(dir);
      rawState.activeRawDirs.delete(dir);
      rawState.pendingRawUpAckAt[dir] = now;
      return {
        isHorizontalKey: true,
        forwardEvent: {
          eventType: dir,
          eventKeyAction: 1,
          isRepeat: false,
          hadDown,
          isLongPress: false,
        },
      };
    }
    return { isHorizontalKey: true, forwardEvent: null };
  }

  const isLeftVariant =
    eventType === 'left' ||
    eventType === 'dpadLeft' ||
    eventType === 'longLeft';
  const isRightVariant =
    eventType === 'right' ||
    eventType === 'dpadRight' ||
    eventType === 'longRight';

  if (!isLeftVariant && !isRightVariant) {
    return { isHorizontalKey: false, forwardEvent: null };
  }

  const dir: HorizontalKeyDirection = isLeftVariant ? 'left' : 'right';
  const isLongPress = eventType === 'longLeft' || eventType === 'longRight';

  if (rawState.activeRawDirs.has(dir)) {
    return { isHorizontalKey: true, forwardEvent: null };
  }

  if (action === 1 && rawState.pendingRawUpAckAt[dir] > 0) {
    const elapsed = now - rawState.pendingRawUpAckAt[dir];
    rawState.pendingRawUpAckAt[dir] = 0;
    if (elapsed >= 0 && elapsed <= RAW_HORIZONTAL_UP_ACK_WINDOW_MS) {
      return { isHorizontalKey: true, forwardEvent: null };
    }
  }

  if (action === 0) {
    const isRepeat = activeDownKeys.has(eventType) || Boolean(evt.isRepeat);
    activeDownKeys.add(eventType);
    return {
      isHorizontalKey: true,
      forwardEvent: {
        eventType: dir,
        eventKeyAction: 0,
        isRepeat,
        hadDown: false,
        isLongPress,
      },
    };
  }

  if (action === 1) {
    const hadDown = activeDownKeys.has(eventType);
    activeDownKeys.delete(eventType);
    if (isLongPress) {
      activeDownKeys.delete(dir);
      activeDownKeys.delete(dir === 'left' ? 'dpadLeft' : 'dpadRight');
    }
    return {
      isHorizontalKey: true,
      forwardEvent: {
        eventType: dir,
        eventKeyAction: 1,
        isRepeat: false,
        hadDown,
        isLongPress,
      },
    };
  }

  return {
    isHorizontalKey: true,
    forwardEvent: {
      eventType: dir,
      eventKeyAction: undefined,
      isRepeat: false,
      hadDown: false,
      isLongPress,
    },
  };
}
