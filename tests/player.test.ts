import { describe, it } from 'node:test';
import assert from 'node:assert';

// Core player utility & algorithm functions mirroring src/screens/player/index.tsx
function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  if (h > 0) {
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }
  return `${pad(m)}:${pad(s)}`;
}

function computeSeekTarget(currentTime: number, delta: number, duration: number): number {
  return Math.max(0, Math.min(duration, currentTime + delta));
}

function computeDisplayTime(currentTime: number, seekAccumulator: number, duration: number): {
  displayTime: number;
  displayRemaining: number;
  progressPercent: number;
} {
  const displayTime = Math.max(0, Math.min(duration, currentTime + seekAccumulator));
  const displayRemaining = duration > 0 ? Math.max(0, duration - displayTime) : 0;
  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (displayTime / duration) * 100)) : 0;
  return { displayTime, displayRemaining, progressPercent };
}

function shouldShowSmartEndingBanner(params: {
  endingThreshold: number;
  duration: number;
  currentTime: number;
  seekAccumulator: number;
  hasNextEpisode: boolean;
  endingBannerDismissed: boolean;
  activeOverlay: 'none' | 'episodesDrawer' | 'quickControls';
  hasError: boolean;
  autoCountdown: number | null;
}): boolean {
  const { displayRemaining } = computeDisplayTime(params.currentTime, params.seekAccumulator, params.duration);
  const effectiveThreshold = Math.min(params.endingThreshold, params.duration * 0.35);

  return (
    params.endingThreshold > 0 &&
    params.duration > 45 &&
    displayRemaining <= effectiveThreshold &&
    displayRemaining > 3 &&
    params.hasNextEpisode &&
    !params.endingBannerDismissed &&
    params.activeOverlay === 'none' &&
    !params.hasError &&
    params.autoCountdown === null
  );
}

function shouldAutoResume(params: {
  savedTime: number;
  isCompleted: boolean;
  duration: number;
}): { resume: boolean; targetTime: number } {
  if (
    params.savedTime > 5 &&
    !params.isCompleted &&
    params.savedTime < params.duration - 15
  ) {
    return { resume: true, targetTime: params.savedTime };
  }
  return { resume: false, targetTime: 0 };
}

describe('Player Core Algorithms & Edge Cases', () => {
  describe('formatTime', () => {
    it('should format mm:ss correctly', () => {
      assert.strictEqual(formatTime(0), '00:00');
      assert.strictEqual(formatTime(65), '01:05');
      assert.strictEqual(formatTime(1440), '24:00');
    });

    it('should format hh:mm:ss for videos longer than 1 hour', () => {
      assert.strictEqual(formatTime(3600), '01:00:00');
      assert.strictEqual(formatTime(3665), '01:01:05');
      assert.strictEqual(formatTime(7200), '02:00:00');
    });

    it('should handle negative, NaN, or boundary seconds gracefully', () => {
      assert.strictEqual(formatTime(-10), '00:00');
      assert.strictEqual(formatTime(NaN), '00:00');
    });
  });

  describe('Real-time Seek Accumulator & Display Time', () => {
    it('should accumulate seek steps and update display time in real time', () => {
      const duration = 1440; // 24m
      let currentTime = 500;
      let accumulator = 0;

      // Click right twice (+20s)
      accumulator += 10;
      accumulator += 10;
      const step1 = computeDisplayTime(currentTime, accumulator, duration);
      assert.strictEqual(step1.displayTime, 520);
      assert.strictEqual(step1.displayRemaining, 920);

      // Click left once (-10s) -> net +10s
      accumulator -= 10;
      const step2 = computeDisplayTime(currentTime, accumulator, duration);
      assert.strictEqual(step2.displayTime, 510);
      assert.strictEqual(step2.displayRemaining, 930);
    });

    it('should clamp seek within [0, duration] boundaries', () => {
      const duration = 1200;
      // Seek backwards past start
      const backward = computeSeekTarget(15, -30, duration);
      assert.strictEqual(backward, 0);

      // Seek forward past duration
      const forward = computeSeekTarget(1180, 50, duration);
      assert.strictEqual(forward, 1200);
    });
  });

  describe('Smart Ending Banner Intelligence', () => {
    it('should show banner during the last 90 seconds of a standard 24-minute anime', () => {
      const show = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1360, // 80s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });

      assert.strictEqual(show, true);
    });

    it('should NOT show banner when more than threshold seconds remain', () => {
      const show = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1200, // 240s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });

      assert.strictEqual(show, false);
    });

    it('should cap ending threshold proportionally on anime shorts to prevent premature triggering', () => {
      // 3-minute anime short (180s): 35% cap is 63 seconds
      const duration = 180;

      // At 75s remaining, 90s would trigger without cap, but with 35% cap (63s) it should NOT trigger
      const at75sRemaining = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration,
        currentTime: 105, // 75s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });
      assert.strictEqual(at75sRemaining, false);

      // At 50s remaining (< 63s), it should trigger correctly
      const at50sRemaining = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration,
        currentTime: 130, // 50s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });
      assert.strictEqual(at50sRemaining, true);
    });

    it('should suppress banner when endingThreshold is 0 (Solo a fine video)', () => {
      const show = shouldShowSmartEndingBanner({
        endingThreshold: 0,
        duration: 1440,
        currentTime: 1400, // 40s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });

      assert.strictEqual(show, false);
    });

    it('should suppress banner in the final 3 seconds to transition to countdown modal', () => {
      const show = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1438, // 2s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });

      assert.strictEqual(show, false);
    });

    it('should suppress banner when dismissed by user for post-credits scenes', () => {
      const show = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1380, // 60s remaining
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: true, // User clicked "Rimani qui"
        activeOverlay: 'none',
        hasError: false,
        autoCountdown: null,
      });

      assert.strictEqual(show, false);
    });

    it('should suppress banner when another overlay is active or error occurred', () => {
      const withDrawer = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1380,
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'episodesDrawer',
        hasError: false,
        autoCountdown: null,
      });
      assert.strictEqual(withDrawer, false);

      const withError = shouldShowSmartEndingBanner({
        endingThreshold: 90,
        duration: 1440,
        currentTime: 1380,
        seekAccumulator: 0,
        hasNextEpisode: true,
        endingBannerDismissed: false,
        activeOverlay: 'none',
        hasError: true,
        autoCountdown: null,
      });
      assert.strictEqual(withError, false);
    });
  });

  describe('Auto-Resume Transparent Logic', () => {
    it('should resume from saved position when valid and uncompleted', () => {
      const res = shouldAutoResume({
        savedTime: 650,
        isCompleted: false,
        duration: 1440,
      });
      assert.strictEqual(res.resume, true);
      assert.strictEqual(res.targetTime, 650);
    });

    it('should NOT resume if episode is marked completed (>90%)', () => {
      const res = shouldAutoResume({
        savedTime: 1350,
        isCompleted: true,
        duration: 1440,
      });
      assert.strictEqual(res.resume, false);
      assert.strictEqual(res.targetTime, 0);
    });

    it('should NOT resume if saved time is 5 seconds or less (start of video)', () => {
      const res = shouldAutoResume({
        savedTime: 4,
        isCompleted: false,
        duration: 1440,
      });
      assert.strictEqual(res.resume, false);
      assert.strictEqual(res.targetTime, 0);
    });

    it('should NOT resume if saved time is within 15 seconds of video end', () => {
      const res = shouldAutoResume({
        savedTime: 1430, // 10s from 1440s
        isCompleted: false,
        duration: 1440,
      });
      assert.strictEqual(res.resume, false);
      assert.strictEqual(res.targetTime, 0);
    });
  });
});
