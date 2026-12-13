import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  resolvePlayingChangeState,
  resolveStatusChangeState,
  syncPlayerSnapshot,
  evaluatePlaybackStall,
  resolvePauseTransitionState,
  shouldSwallowSelectForManualReload,
  STALL_BUFFERING_THRESHOLD_MS,
  STALL_SOFT_KICK_THRESHOLD_MS,
  STALL_MANUAL_RELOAD_THRESHOLD_MS,
  STALL_AUTO_RELOAD_THRESHOLD_MS,
  MAX_STALL_AUTO_RELOADS,
} from '../src/screens/player/playback-state';

describe('Player Playback State & Watchdog Engine (P0.1)', () => {
  it('should expose exact P0.1 stall threshold constants', () => {
    assert.strictEqual(STALL_BUFFERING_THRESHOLD_MS, 1200);
    assert.strictEqual(STALL_SOFT_KICK_THRESHOLD_MS, 5000);
    assert.strictEqual(STALL_MANUAL_RELOAD_THRESHOLD_MS, 6000);
    assert.strictEqual(STALL_AUTO_RELOAD_THRESHOLD_MS, 11000);
    assert.strictEqual(MAX_STALL_AUTO_RELOADS, 2);
  });

  describe('resolvePlayingChangeState', () => {
    it('should mark playing, clear buffering, and request advance timestamp reset when playing becomes true', () => {
      const res = resolvePlayingChangeState({
        playing: true,
        status: 'loading',
        userWantsPlayback: false,
        hasEnded: true,
        isScrubbing: false,
      });
      assert.deepStrictEqual(res, {
        isPlaying: true,
        isBuffering: false,
        userWantsPlayback: true,
        shouldResetAdvanceTimestamp: true,
      });
    });

    it('should preserve userWantsPlayback without showing buffering during scrubbing', () => {
      const res = resolvePlayingChangeState({
        playing: false,
        status: 'loading',
        userWantsPlayback: true,
        hasEnded: false,
        isScrubbing: true,
      });
      assert.deepStrictEqual(res, {
        isPlaying: false,
        isBuffering: false,
        userWantsPlayback: true,
        shouldResetAdvanceTimestamp: false,
      });
    });

    it('should handle ended state cleanly without buffering', () => {
      const res = resolvePlayingChangeState({
        playing: false,
        status: 'readyToPlay',
        userWantsPlayback: true,
        hasEnded: true,
        isScrubbing: false,
      });
      assert.deepStrictEqual(res, {
        isPlaying: false,
        isBuffering: false,
        userWantsPlayback: false,
        shouldResetAdvanceTimestamp: false,
      });
    });

    it('should treat playing=false as buffering ONLY when user wants playback AND status is loading', () => {
      const bufferingRes = resolvePlayingChangeState({
        playing: false,
        status: 'loading',
        userWantsPlayback: true,
        hasEnded: false,
        isScrubbing: false,
      });
      assert.deepStrictEqual(bufferingRes, {
        isPlaying: true,
        isBuffering: true,
        userWantsPlayback: true,
        shouldResetAdvanceTimestamp: false,
      });

      const externalPauseRes = resolvePlayingChangeState({
        playing: false,
        status: 'readyToPlay',
        userWantsPlayback: true,
        hasEnded: false,
        isScrubbing: false,
      });
      assert.deepStrictEqual(externalPauseRes, {
        isPlaying: false,
        isBuffering: false,
        userWantsPlayback: false,
        shouldResetAdvanceTimestamp: false,
      });
    });
  });

  describe('resolveStatusChangeState', () => {
    it('should clear buffering and playback intent on error status or hasError', () => {
      const res1 = resolveStatusChangeState({
        status: 'error',
        hasError: false,
        playerPlaying: true,
        userWantsPlayback: true,
        hasEnded: false,
        isScrubbing: false,
      });
      assert.deepStrictEqual(res1, {
        isBuffering: false,
        isPlaying: false,
        userWantsPlayback: false,
      });

      const res2 = resolveStatusChangeState({
        status: 'loading',
        hasError: true,
        playerPlaying: true,
        userWantsPlayback: true,
        hasEnded: false,
        isScrubbing: false,
      });
      assert.deepStrictEqual(res2, {
        isBuffering: false,
        isPlaying: false,
        userWantsPlayback: false,
      });
    });

    it('should NOT show buffering spinner on loading when user is paused (userWantsPlayback=false)', () => {
      const res = resolveStatusChangeState({
        status: 'loading',
        hasError: false,
        playerPlaying: false,
        userWantsPlayback: false,
        hasEnded: false,
        isScrubbing: false,
      });
      assert.deepStrictEqual(res, {
        isBuffering: false,
        isPlaying: false,
        userWantsPlayback: false,
      });
    });

    it('should clear buffering on readyToPlay even while paused', () => {
      const res = resolveStatusChangeState({
        status: 'readyToPlay',
        hasError: false,
        playerPlaying: false,
        userWantsPlayback: false,
        hasEnded: false,
        isScrubbing: false,
      });
      assert.deepStrictEqual(res, {
        isBuffering: false,
        isPlaying: false,
        userWantsPlayback: false,
      });
    });

    it('should handle idle / unknown statuses cleanly', () => {
      const res = resolveStatusChangeState({
        status: 'idle',
        hasError: false,
        playerPlaying: false,
        userWantsPlayback: true,
        hasEnded: false,
        isScrubbing: false,
      });
      assert.deepStrictEqual(res, {
        isBuffering: false,
        isPlaying: false,
        userWantsPlayback: true,
      });
    });
  });

  describe('syncPlayerSnapshot', () => {
    it('should prioritize active playerPlaying, then error/ended, then active loading, else paused', () => {
      assert.deepStrictEqual(
        syncPlayerSnapshot({
          playerPlaying: true,
          playerStatus: 'loading',
          userWantsPlayback: false,
          hasEnded: true,
          isScrubbing: true,
        }),
        { isBuffering: false, isPlaying: true, userWantsPlayback: true },
      );

      assert.deepStrictEqual(
        syncPlayerSnapshot({
          playerPlaying: false,
          playerStatus: 'error',
          userWantsPlayback: true,
          hasEnded: false,
          isScrubbing: false,
        }),
        { isBuffering: false, isPlaying: false, userWantsPlayback: false },
      );

      assert.deepStrictEqual(
        syncPlayerSnapshot({
          playerPlaying: false,
          playerStatus: 'loading',
          userWantsPlayback: true,
          hasEnded: false,
          isScrubbing: false,
        }),
        { isBuffering: true, isPlaying: true, userWantsPlayback: true },
      );

      assert.deepStrictEqual(
        syncPlayerSnapshot({
          playerPlaying: false,
          playerStatus: 'readyToPlay',
          userWantsPlayback: true,
          hasEnded: false,
          isScrubbing: false,
        }),
        { isBuffering: false, isPlaying: false, userWantsPlayback: false },
      );
    });
  });

  describe('evaluatePlaybackStall', () => {
    const baseInput = {
      time: 120,
      duration: 1400,
      lastAdvanceTime: 120,
      lastAdvanceTimestamp: 10000,
      now: 10500,
      userWantsPlayback: true,
      hasEnded: false,
      isScrubbing: false,
      playerPlaying: true,
      playerStatus: 'readyToPlay' as const,
      isBuffering: false,
      softKickAttempted: false,
      reloadAttempts: 0,
    };

    it('should return inactive/none when paused, ended, scrubbing, or uninitialized', () => {
      assert.strictEqual(
        evaluatePlaybackStall({ ...baseInput, now: 30000, userWantsPlayback: false }).showManualReload,
        false,
      );
      assert.strictEqual(
        evaluatePlaybackStall({ ...baseInput, now: 30000, hasEnded: true }).recoveryAction,
        'none',
      );
      assert.strictEqual(
        evaluatePlaybackStall({ ...baseInput, now: 30000, isScrubbing: true }).nextIsBuffering,
        false,
      );
      assert.strictEqual(
        evaluatePlaybackStall({ ...baseInput, lastAdvanceTimestamp: 0, now: 30000 }).recoveryAction,
        'none',
      );
    });

    it('should detect time advancement (> 0.05s) and clear buffering', () => {
      const res = evaluatePlaybackStall({
        ...baseInput,
        time: 120.2,
        now: 25000,
        isBuffering: true,
      });
      assert.deepStrictEqual(res, {
        advanced: true,
        nextIsBuffering: false,
        stallDurationMs: 0,
        showManualReload: false,
        recoveryAction: 'none',
      });
    });

    it('should NOT trigger stall recovery near end of episode (<= 1s left) or on error', () => {
      const nearEnd = evaluatePlaybackStall({
        ...baseInput,
        time: 1399.5,
        lastAdvanceTime: 1399.5,
        now: 25000,
      });
      assert.strictEqual(nearEnd.recoveryAction, 'none');
      assert.strictEqual(nearEnd.showManualReload, false);

      const errState = evaluatePlaybackStall({
        ...baseInput,
        playerStatus: 'error',
        now: 25000,
      });
      assert.strictEqual(errState.recoveryAction, 'none');
    });

    it('should progress smoothly through 1200ms -> 5000ms -> 6000ms -> 11000ms recovery stages and cap at MAX_STALL_AUTO_RELOADS', () => {
      // Sub-threshold (800ms)
      const sub = evaluatePlaybackStall({ ...baseInput, now: 10800 });
      assert.strictEqual(sub.nextIsBuffering, false);
      assert.strictEqual(sub.showManualReload, false);
      assert.strictEqual(sub.recoveryAction, 'none');

      // Buffering UI threshold (1200ms)
      const buf = evaluatePlaybackStall({ ...baseInput, now: 11200 });
      assert.strictEqual(buf.nextIsBuffering, true);
      assert.strictEqual(buf.showManualReload, false);
      assert.strictEqual(buf.recoveryAction, 'none');

      // Soft kick threshold (5000ms)
      const kick = evaluatePlaybackStall({ ...baseInput, now: 15000 });
      assert.strictEqual(kick.nextIsBuffering, true);
      assert.strictEqual(kick.showManualReload, false);
      assert.strictEqual(kick.recoveryAction, 'soft_kick');

      // Once softKickAttempted is true, do not repeat soft_kick before manual/reload thresholds
      const postKick = evaluatePlaybackStall({
        ...baseInput,
        now: 15500,
        softKickAttempted: true,
      });
      assert.strictEqual(postKick.recoveryAction, 'none');

      // Manual reload threshold (6000ms)
      const manual = evaluatePlaybackStall({
        ...baseInput,
        now: 16000,
        softKickAttempted: true,
      });
      assert.strictEqual(manual.nextIsBuffering, true);
      assert.strictEqual(manual.showManualReload, true);
      assert.strictEqual(manual.recoveryAction, 'none');

      // Auto reload threshold (11000ms) with reloadAttempts < 2
      const reload = evaluatePlaybackStall({
        ...baseInput,
        now: 21000,
        softKickAttempted: true,
        reloadAttempts: 1,
      });
      assert.strictEqual(reload.showManualReload, true);
      assert.strictEqual(reload.recoveryAction, 'reload_stream');

      // Exhausted auto reload budget (reloadAttempts === 2)
      const exhausted = evaluatePlaybackStall({
        ...baseInput,
        now: 21000,
        softKickAttempted: true,
        reloadAttempts: 2,
      });
      assert.strictEqual(exhausted.showManualReload, true);
      assert.strictEqual(exhausted.recoveryAction, 'none');
    });
  });

  describe('resolvePauseTransitionState & shouldSwallowSelectForManualReload', () => {
    it('should clear manual reload and buffering on pause and reset advance timestamp on unpause', () => {
      assert.deepStrictEqual(resolvePauseTransitionState({ paused: true, hasEnded: false }), {
        paused: true,
        userWantsPlayback: false,
        isBuffering: false,
        showManualReload: false,
        shouldResetSoftKick: true,
        shouldResetAdvanceTimestamp: false,
      });

      assert.deepStrictEqual(resolvePauseTransitionState({ paused: false, hasEnded: false }), {
        paused: false,
        userWantsPlayback: true,
        isBuffering: false,
        showManualReload: false,
        shouldResetSoftKick: true,
        shouldResetAdvanceTimestamp: true,
      });

      assert.deepStrictEqual(resolvePauseTransitionState({ paused: false, hasEnded: true }), {
        paused: false,
        userWantsPlayback: false,
        isBuffering: false,
        showManualReload: false,
        shouldResetSoftKick: true,
        shouldResetAdvanceTimestamp: false,
      });
    });

    it('should allow OK/Select to unpause when paused while still blocking pause on active RICARICA STREAM', () => {
      assert.strictEqual(
        shouldSwallowSelectForManualReload({
          showManualReload: true,
          paused: false,
          hasError: false,
          suppressNextSelectPause: false,
        }),
        true,
      );
      assert.strictEqual(
        shouldSwallowSelectForManualReload({
          showManualReload: true,
          paused: true,
          hasError: false,
          suppressNextSelectPause: false,
        }),
        false,
      );
      assert.strictEqual(
        shouldSwallowSelectForManualReload({
          showManualReload: true,
          paused: false,
          hasError: true,
          suppressNextSelectPause: false,
        }),
        false,
      );
      assert.strictEqual(
        shouldSwallowSelectForManualReload({
          showManualReload: false,
          paused: false,
          hasError: false,
          suppressNextSelectPause: true,
        }),
        true,
      );
    });
  });
});
