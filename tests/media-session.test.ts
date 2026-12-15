import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { DeviceEventEmitter, NativeModules } from 'react-native';
import {
  createMediaSessionController,
  isMediaSessionSupported,
  MEDIA_SESSION_ACTION_EVENT,
  MEDIA_SESSION_AUDIO_DUCK_EVENT,
  MEDIA_SESSION_PROGRESS_SYNC_THROTTLE_MS,
  normalizeMediaSessionMetadata,
  normalizeMediaSessionPlaybackState,
  parseMediaSessionActionPayload,
  releaseMediaSession,
  shouldSyncMediaSessionPlaybackState,
  startOrUpdateMediaSessionMetadata,
  subscribeMediaSessionActions,
  subscribeMediaSessionAudioDuck,
  updateMediaSessionPlaybackState,
  type MediaSessionActionEvent,
} from '../src/services';
import { resolveMediaSessionPlaybackStatus } from '../src/screens/player/playback-state';

const ROOT_DIR = process.cwd();
const readRel = (relPath: string): string =>
  fs.readFileSync(path.resolve(ROOT_DIR, relPath), 'utf8');

describe('Android MediaSessionCompat Integration (Assistant, Google Home, CEC/BT & AudioFocus)', () => {
  const originalKuroDeviceModule = (NativeModules as Record<string, unknown>).KuroDeviceModule;

  afterEach(() => {
    if (originalKuroDeviceModule === undefined) {
      delete (NativeModules as Record<string, unknown>).KuroDeviceModule;
    } else {
      (NativeModules as Record<string, unknown>).KuroDeviceModule = originalKuroDeviceModule;
    }
  });

  describe('1. JS Service Platform Guards & Normalization', () => {
    it('safely no-ops on non-Android platforms or when KuroDeviceModule lacks MediaSession bindings', () => {
      assert.strictEqual(isMediaSessionSupported({ platformOs: 'web' }), false);
      assert.strictEqual(isMediaSessionSupported({ platformOs: 'ios' }), false);
      assert.strictEqual(isMediaSessionSupported({ platformOs: 'android', kuroDeviceModule: {} }), false);

      assert.strictEqual(
        startOrUpdateMediaSessionMetadata(
          {
            title: 'Frieren • Ep. 1',
            animeTitle: 'Frieren',
            episodeNumber: 1,
            durationMs: 1440000,
            canSkipNext: true,
            canSkipPrevious: false,
          },
          { platformOs: 'web' },
        ),
        false,
      );

      assert.strictEqual(
        updateMediaSessionPlaybackState(
          {
            state: 'playing',
            positionMs: 1000,
            playbackSpeed: 1,
            canSkipNext: true,
            canSkipPrevious: false,
          },
          { platformOs: 'android', kuroDeviceModule: {} },
        ),
        false,
      );

      assert.strictEqual(releaseMediaSession({ platformOs: 'web' }), false);
    });

    it('normalizes metadata and playback state safely (including Ep 0, ongoing ?, and invalid numbers)', () => {
      const meta = normalizeMediaSessionMetadata({
        title: '   ',
        episodeTitle: '  Prologo  ',
        animeTitle: '  Fate/stay night  ',
        episodeNumber: 0,
        totalEpisodes: '?',
        durationMs: -50,
        artworkUrl: ' https://cdn.example/thumb.jpg ',
        canSkipNext: true,
        canSkipPrevious: false,
      });

      assert.deepStrictEqual(meta, {
        title: 'Prologo',
        episodeTitle: 'Prologo',
        animeTitle: 'Fate/stay night',
        episodeNumber: 0,
        totalEpisodes: 0,
        durationMs: 0,
        artworkUrl: 'https://cdn.example/thumb.jpg',
        canSkipNext: true,
        canSkipPrevious: false,
      });

      const pb = normalizeMediaSessionPlaybackState({
        state: 'unknown' as any,
        positionMs: -100,
        bufferedPositionMs: 25000.6,
        playbackSpeed: 0,
        canSkipNext: false,
        canSkipPrevious: true,
      });

      assert.deepStrictEqual(pb, {
        state: 'paused',
        positionMs: 0,
        bufferedPositionMs: 25001,
        playbackSpeed: 1,
        canSkipNext: false,
        canSkipPrevious: true,
      });
    });
  });

  describe('2. Event Payload Parsing & Subscriptions', () => {
    it('parses all supported onMediaSessionAction payloads and ignores malformed events', () => {
      assert.deepStrictEqual(parseMediaSessionActionPayload({ action: 'play' }), { action: 'play' });
      assert.deepStrictEqual(parseMediaSessionActionPayload({ action: 'pause' }), { action: 'pause' });
      assert.deepStrictEqual(parseMediaSessionActionPayload({ action: 'togglePlayPause' }), {
        action: 'togglePlayPause',
      });
      assert.deepStrictEqual(parseMediaSessionActionPayload({ action: 'stop' }), { action: 'stop' });
      assert.deepStrictEqual(parseMediaSessionActionPayload({ action: 'skipToNext' }), {
        action: 'skipToNext',
      });
      assert.deepStrictEqual(parseMediaSessionActionPayload({ action: 'skipToPrevious' }), {
        action: 'skipToPrevious',
      });
      assert.deepStrictEqual(
        parseMediaSessionActionPayload({ action: 'seekTo', positionSeconds: 125.5 }),
        { action: 'seekTo', positionSeconds: 125.5 },
      );
      assert.deepStrictEqual(
        parseMediaSessionActionPayload({ action: 'seekTo', positionMs: 45000 }),
        { action: 'seekTo', positionSeconds: 45 },
      );
      assert.deepStrictEqual(
        parseMediaSessionActionPayload({ action: 'fastForward', stepSeconds: 30 }),
        { action: 'fastForward', stepSeconds: 30 },
      );
      assert.deepStrictEqual(parseMediaSessionActionPayload({ action: 'rewind' }), {
        action: 'rewind',
        stepSeconds: 10,
      });

      assert.strictEqual(parseMediaSessionActionPayload(null), null);
      assert.strictEqual(parseMediaSessionActionPayload({ action: 'seekTo' }), null);
      assert.strictEqual(parseMediaSessionActionPayload({ action: 'unknownAction' }), null);
    });

    it('delivers typed action and duck events through DeviceEventEmitter and unsubscribes cleanly', () => {
      const receivedActions: MediaSessionActionEvent[] = [];
      const receivedDuck: boolean[] = [];

      const unsubActions = subscribeMediaSessionActions((evt) => receivedActions.push(evt));
      const unsubDuck = subscribeMediaSessionAudioDuck((evt) => receivedDuck.push(evt.ducked));

      DeviceEventEmitter.emit(MEDIA_SESSION_ACTION_EVENT, { action: 'pause' });
      DeviceEventEmitter.emit(MEDIA_SESSION_ACTION_EVENT, { action: 'seekTo', positionSeconds: 90 });
      DeviceEventEmitter.emit(MEDIA_SESSION_ACTION_EVENT, { action: 'bad_action' });
      DeviceEventEmitter.emit(MEDIA_SESSION_AUDIO_DUCK_EVENT, { ducked: true });
      DeviceEventEmitter.emit(MEDIA_SESSION_AUDIO_DUCK_EVENT, { ducked: false });

      assert.deepStrictEqual(receivedActions, [
        { action: 'pause' },
        { action: 'seekTo', positionSeconds: 90 },
      ]);
      assert.deepStrictEqual(receivedDuck, [true, false]);

      unsubActions();
      unsubDuck();

      DeviceEventEmitter.emit(MEDIA_SESSION_ACTION_EVENT, { action: 'play' });
      DeviceEventEmitter.emit(MEDIA_SESSION_AUDIO_DUCK_EVENT, { ducked: true });
      assert.strictEqual(receivedActions.length, 2);
      assert.strictEqual(receivedDuck.length, 2);
    });
  });

  describe('3. Bridge Throttling & Diffing Controller', () => {
    it('diffs metadata and throttles playing ticks to >= 1000ms while syncing transitions & seeks immediately', () => {
      let nowMs = 1000;
      const metaCalls: Record<string, unknown>[] = [];
      const stateCalls: Record<string, unknown>[] = [];
      let releaseCount = 0;

      const controller = createMediaSessionController({
        platformOs: 'android',
        now: () => nowMs,
        throttleMs: MEDIA_SESSION_PROGRESS_SYNC_THROTTLE_MS,
        kuroDeviceModule: {
          startOrUpdateMediaSessionMetadata: async (m) => {
            metaCalls.push(m);
            return true;
          },
          updateMediaSessionPlaybackState: async (s) => {
            stateCalls.push(s);
            return true;
          },
          releaseMediaSession: async () => {
            releaseCount += 1;
            return true;
          },
        },
      });

      // Initial metadata dispatches; identical metadata is diffed out
      assert.strictEqual(
        controller.syncMetadata({
          title: 'DanDaDan • Ep. 1',
          animeTitle: 'DanDaDan',
          episodeNumber: 1,
          durationMs: 0,
          canSkipNext: true,
          canSkipPrevious: false,
        }),
        true,
      );
      assert.strictEqual(
        controller.syncMetadata({
          title: 'DanDaDan • Ep. 1',
          animeTitle: 'DanDaDan',
          episodeNumber: 1,
          durationMs: 0,
          canSkipNext: true,
          canSkipPrevious: false,
        }),
        false,
      );
      assert.strictEqual(metaCalls.length, 1);

      // Duration arrives -> dispatches update
      assert.strictEqual(
        controller.syncMetadata({
          title: 'DanDaDan • Ep. 1',
          animeTitle: 'DanDaDan',
          episodeNumber: 1,
          durationMs: 1420000,
          canSkipNext: true,
          canSkipPrevious: false,
        }),
        true,
      );
      assert.strictEqual(metaCalls.length, 2);

      // Initial playing state dispatches immediately
      assert.strictEqual(
        controller.syncPlaybackState({
          state: 'playing',
          positionMs: 0,
          playbackSpeed: 1,
          canSkipNext: true,
          canSkipPrevious: false,
        }),
        true,
      );
      assert.strictEqual(stateCalls.length, 1);

      // 500ms tick during normal playback is throttled
      nowMs = 1500;
      assert.strictEqual(
        controller.syncPlaybackState({
          state: 'playing',
          positionMs: 500,
          playbackSpeed: 1,
          canSkipNext: true,
          canSkipPrevious: false,
        }),
        false,
      );
      assert.strictEqual(stateCalls.length, 1);

      // 1000ms tick passes throttle
      nowMs = 2000;
      assert.strictEqual(
        controller.syncPlaybackState({
          state: 'playing',
          positionMs: 1000,
          playbackSpeed: 1,
          canSkipNext: true,
          canSkipPrevious: false,
        }),
        true,
      );
      assert.strictEqual(stateCalls.length, 2);

      // Seek jump while playing (>1500ms deviation) dispatches immediately without waiting 1000ms
      nowMs = 2200;
      assert.strictEqual(
        controller.syncPlaybackState({
          state: 'playing',
          positionMs: 11200,
          playbackSpeed: 1,
          canSkipNext: true,
          canSkipPrevious: false,
        }),
        true,
      );
      assert.strictEqual(stateCalls.length, 3);

      // Transition to paused dispatches immediately; duplicate paused ticks are dropped
      nowMs = 2300;
      assert.strictEqual(
        controller.syncPlaybackState({
          state: 'paused',
          positionMs: 11300,
          playbackSpeed: 1,
          canSkipNext: true,
          canSkipPrevious: false,
        }),
        true,
      );
      assert.strictEqual(
        controller.syncPlaybackState({
          state: 'paused',
          positionMs: 11350,
          playbackSpeed: 1,
          canSkipNext: true,
          canSkipPrevious: false,
        }),
        false,
      );
      assert.strictEqual(stateCalls.length, 4);

      // Release calls native releaseMediaSession and resets state
      assert.strictEqual(controller.release(), true);
      assert.strictEqual(releaseCount, 1);

      assert.strictEqual(
        shouldSyncMediaSessionPlaybackState({
          prev: null,
          next: normalizeMediaSessionPlaybackState({
            state: 'playing',
            positionMs: 0,
            playbackSpeed: 1,
            canSkipNext: false,
            canSkipPrevious: false,
          }),
          lastSyncedAt: 0,
          now: 100,
        }),
        true,
      );
    });
  });

  describe('4. Playback State Mapping (playback-state.ts)', () => {
    it('maps error, ended, paused/scrubbing, buffering/resolving, and playing deterministically', () => {
      assert.strictEqual(
        resolveMediaSessionPlaybackStatus({
          hasError: true,
          hasEnded: false,
          paused: false,
          isScrubbing: false,
          isBuffering: true,
          isResolvingVideo: false,
        }),
        'error',
      );
      assert.strictEqual(
        resolveMediaSessionPlaybackStatus({
          hasError: false,
          hasEnded: true,
          paused: false,
          isScrubbing: false,
          isBuffering: false,
          isResolvingVideo: false,
        }),
        'stopped',
      );
      assert.strictEqual(
        resolveMediaSessionPlaybackStatus({
          hasError: false,
          hasEnded: false,
          paused: false,
          isScrubbing: true,
          isBuffering: true,
          isResolvingVideo: false,
        }),
        'paused',
      );
      assert.strictEqual(
        resolveMediaSessionPlaybackStatus({
          hasError: false,
          hasEnded: false,
          paused: false,
          isScrubbing: false,
          isBuffering: false,
          isResolvingVideo: true,
        }),
        'buffering',
      );
      assert.strictEqual(
        resolveMediaSessionPlaybackStatus({
          hasError: false,
          hasEnded: false,
          paused: false,
          isScrubbing: false,
          isBuffering: false,
          isResolvingVideo: false,
        }),
        'playing',
      );
    });
  });

  describe('5. Native Android Contracts (Plugin, Gradle, MediaSessionManager, Module & MainActivity)', () => {
    it('adds androidx.media:media:1.7.0 idempotently in withTVOrientation.js and android/app/build.gradle', () => {
      const pluginSrc = readRel('plugins/withTVOrientation.js');
      const buildGradle = readRel('android/app/build.gradle');

      assert.ok(pluginSrc.includes('implementation("androidx.media:media:1.7.0")'));
      assert.ok(buildGradle.includes('implementation("androidx.media:media:1.7.0")'));
      assert.strictEqual(
        buildGradle.match(/androidx\.media:media/g)?.length,
        1,
        'androidx.media:media dependency must appear once in android/app/build.gradle',
      );
    });

    it('implements MediaSessionCompat, PlaybackStateCompat actions, AudioFocus & BecomingNoisy in KuroMediaSessionManager.kt and plugin', () => {
      const managerKt = readRel('android/app/src/main/java/com/kurotv/app/KuroMediaSessionManager.kt');
      const pluginSrc = readRel('plugins/withTVOrientation.js');

      for (const src of [managerKt, pluginSrc]) {
        assert.ok(src.includes('MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS'));
        assert.ok(src.includes('MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS'));
        assert.ok(src.includes('PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT'));
        assert.ok(src.includes('setSessionActivity('));
        assert.ok(src.includes('PlaybackStateCompat.ACTION_PLAY'));
        assert.ok(src.includes('PlaybackStateCompat.ACTION_PAUSE'));
        assert.ok(src.includes('PlaybackStateCompat.ACTION_PLAY_PAUSE'));
        assert.ok(src.includes('PlaybackStateCompat.ACTION_STOP'));
        assert.ok(src.includes('PlaybackStateCompat.ACTION_SEEK_TO'));
        assert.ok(src.includes('PlaybackStateCompat.ACTION_FAST_FORWARD'));
        assert.ok(src.includes('PlaybackStateCompat.ACTION_REWIND'));
        assert.ok(src.includes('PlaybackStateCompat.ACTION_SKIP_TO_NEXT'));
        assert.ok(src.includes('PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS'));
        assert.ok(src.includes('MediaMetadataCompat.METADATA_KEY_TITLE'));
        assert.ok(src.includes('MediaMetadataCompat.METADATA_KEY_DISPLAY_TITLE'));
        assert.ok(src.includes('MediaMetadataCompat.METADATA_KEY_DISPLAY_SUBTITLE'));
        assert.ok(src.includes('MediaMetadataCompat.METADATA_KEY_ARTIST'));
        assert.ok(src.includes('MediaMetadataCompat.METADATA_KEY_ALBUM'));
        assert.ok(src.includes('MediaMetadataCompat.METADATA_KEY_DURATION'));
        assert.ok(src.includes('MediaMetadataCompat.METADATA_KEY_TRACK_NUMBER'));
        assert.ok(src.includes('MediaMetadataCompat.METADATA_KEY_NUM_TRACKS'));
        assert.ok(src.includes('MediaMetadataCompat.METADATA_KEY_ART_URI'));
        assert.ok(src.includes('MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON_URI'));
        assert.ok(src.includes('AudioManagerCompat.AUDIOFOCUS_GAIN'));
        assert.ok(src.includes('AudioAttributesCompat.USAGE_MEDIA'));
        assert.ok(src.includes('AudioAttributesCompat.CONTENT_TYPE_MOVIE'));
        assert.ok(src.includes('AudioManager.AUDIOFOCUS_LOSS'));
        assert.ok(src.includes('AudioManager.AUDIOFOCUS_LOSS_TRANSIENT'));
        assert.ok(src.includes('AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK'));
        assert.ok(src.includes('AudioManager.ACTION_AUDIO_BECOMING_NOISY'));
        assert.ok(src.includes('"onMediaSessionAction"'));
        assert.ok(src.includes('MAX_ARTWORK_DIMENSION_PX = 512'));
      }
    });

    it('exposes MediaSession methods on KuroDeviceModule.kt and keeps MediaSession alive during onHostPause() for Google Assistant', () => {
      const moduleKt = readRel('android/app/src/main/java/com/kurotv/app/KuroDeviceModule.kt');
      const pluginSrc = readRel('plugins/withTVOrientation.js');

      for (const src of [moduleKt, pluginSrc]) {
        assert.ok(src.includes('fun startOrUpdateMediaSessionMetadata('));
        assert.ok(src.includes('fun updateMediaSessionPlaybackState('));
        assert.ok(src.includes('fun releaseMediaSession('));
        assert.ok(src.includes('mediaSessionManager.release()'));
        assert.ok(src.includes('mediaSessionManager.shutdown()'));
      }

      const onHostPauseMatch = moduleKt.match(/override fun onHostPause\(\)\s*\{[\s\S]*?\n  \}/);
      assert.ok(onHostPauseMatch, 'Should locate onHostPause() in KuroDeviceModule.kt');
      assert.ok(
        !onHostPauseMatch[0].includes('mediaSessionManager.release') &&
          !onHostPauseMatch[0].includes('mediaSessionManager.shutdown'),
        'onHostPause() must NOT release or deactivate MediaSessionCompat during Google Assistant overlay',
      );
    });

    it('routes hardware KEYCODE_MEDIA_* cleanly in MainActivity.kt without double-firing onHWKeyEvent and MediaSessionCompat', () => {
      const mainActivityKt = readRel('android/app/src/main/java/com/kurotv/app/MainActivity.kt');
      const pluginSrc = readRel('plugins/withTVOrientation.js');

      for (const src of [mainActivityKt, pluginSrc]) {
        assert.ok(src.includes('isMediaTransportKey('));
        assert.ok(src.includes('KuroMediaSessionManager.isSessionActive()'));
        assert.ok(src.includes('KuroMediaSessionManager.handleActivityMediaKeyEvent(event)'));
      }
    });
  });

  describe('6. PlayerScreen Contracts (Single Engine, Stable Ref Listener & Cleanup)', () => {
    it('keeps showNotificationControls={false}, disables competing ExoPlayer focus, stabilizes action handler ref, and releases on unmount', () => {
      const playerSrc = readRel('src/screens/player/index.tsx');

      assert.ok(
        playerSrc.includes('showNotificationControls={false}'),
        'PlayerScreen must explicitly keep showNotificationControls={false}',
      );
      assert.ok(
        !playerSrc.includes('VideoPlaybackService'),
        'PlayerScreen must never reference VideoPlaybackService',
      );
      assert.ok(
        playerSrc.includes('disableFocus={isNativeMediaSessionSupported}'),
        'PlayerScreen must disable competing ExoPlayer AudioFocus when KuroMediaSessionManager is active',
      );
      assert.ok(
        playerSrc.includes('mediaSessionActionHandlerRef.current = processMediaSessionAction;') &&
          playerSrc.includes('const handleMediaSessionAction = useCallback((evt: MediaSessionActionEvent) => {') &&
          playerSrc.includes('subscribeMediaSessionActions(handleMediaSessionAction)'),
        'PlayerScreen must stabilize MediaSession action listener via ref',
      );
      assert.ok(
        playerSrc.includes('remoteKeyHandlerRef.current = processRemoteKeyEvent;') &&
          playerSrc.includes("DeviceEventEmitter.addListener('onHWKeyEvent'"),
        'PlayerScreen must preserve remoteKeyHandlerRef stability',
      );
      assert.ok(
        playerSrc.includes('mediaSessionController.release();'),
        'PlayerScreen must release MediaSession on stop and unmount cleanup',
      );

      // Verify handleScrubFrame never crosses MediaSession bridge inside 60fps UI worklet
      const frameWorkletMatch = playerSrc.match(/const handleScrubFrame = useCallback\([\s\S]*?\n  \);/);
      assert.ok(frameWorkletMatch, 'Should locate handleScrubFrame');
      assert.ok(
        !frameWorkletMatch[0].includes('mediaSession'),
        '60fps scrub frame callback must never call MediaSession bridge methods',
      );
    });
  });
});
