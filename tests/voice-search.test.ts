import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { DeviceEventEmitter } from 'react-native';
import {
  AppStorage,
  checkVoiceSearchSupport,
  consumePendingSearchQuery,
  ensureVoiceAudioPermission,
  getInitialVoiceSupportSync,
  launchPrimaryVoiceIntent,
  mapVoiceErrorMessage,
  normalizeVoiceTranscripts,
  runVoiceDictationWithFallback,
  startNativeSpeechFallback,
  subscribeExternalSearchQueries,
  subscribeVoiceSearchEvents,
  VOICE_EXTRA_CALLING_PACKAGE,
  VOICE_EXTRA_RESULTS,
  VOICE_INTENT_ACTION,
  VOICE_RESULT_CANCELED,
  VOICE_RESULT_OK,
} from '../src/services';

const readProjectFile = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');

describe('TV Voice Dictation (Intent Primary + Native SpeechRecognizer Fallback) & Remote Key Integration', () => {
  beforeEach(() => {
    AppStorage.clearAll();
  });

  afterEach(() => {
    AppStorage.clearAll();
  });

  describe('1. Transcript Normalization, Language Preference & Error Mapping', () => {
    it('persists IT/EN voice language preference in AppStorage with it-IT default', () => {
      assert.strictEqual(AppStorage.getVoiceLanguage(), 'it-IT');
      AppStorage.setVoiceLanguage('en-US');
      assert.strictEqual(AppStorage.getVoiceLanguage(), 'en-US');
      AppStorage.setVoiceLanguage('it-IT');
      assert.strictEqual(AppStorage.getVoiceLanguage(), 'it-IT');
    });

    it('normalizes, deduplicates case-insensitively, and caps transcripts at 5', () => {
      const normalized = normalizeVoiceTranscripts([
        '  Solo   Leveling ',
        'solo leveling',
        '',
        '   ',
        'Frieren',
        'Jujutsu Kaisen',
        'Attack on Titan',
        'DanDaDan',
        'Bleach',
      ]);

      assert.deepStrictEqual(normalized, [
        'Solo Leveling',
        'Frieren',
        'Jujutsu Kaisen',
        'Attack on Titan',
        'DanDaDan',
      ]);
      assert.deepStrictEqual(normalizeVoiceTranscripts(null), []);
    });

    it('maps Android SpeechRecognizer error codes to readable Italian messages', () => {
      assert.ok(mapVoiceErrorMessage(3).includes('Microfono'));
      assert.ok(mapVoiceErrorMessage(6).includes('Tempo scaduto'));
      assert.ok(mapVoiceErrorMessage(7).includes('Nessuna corrispondenza'));
      assert.ok(mapVoiceErrorMessage(9).includes('Permesso microfono'));
    });
  });

  describe('2. Primary Intent (ACTION_RECOGNIZE_SPEECH) & Automatic Native Fallback', () => {
    it('uses ACTION_RECOGNIZE_SPEECH Intent as primary path when intentSupported is true', async () => {
      let capturedAction = '';
      let capturedExtra: Record<string, unknown> | undefined;
      let nativeCalled = false;

      const outcome = await runVoiceDictationWithFallback(
        { language: 'en-US' },
        {
          platformOs: 'android',
          kuroDeviceModule: {
            isVoiceSearchAvailable: async () => ({
              available: true,
              intentSupported: true,
              recognizerSupported: true,
            }),
            startVoiceListening: async () => {
              nativeCalled = true;
              return true;
            },
          },
          intentLauncher: {
            startActivityAsync: async (action, params) => {
              capturedAction = action;
              capturedExtra = (params?.extra ?? {}) as Record<string, unknown>;
              return {
                resultCode: VOICE_RESULT_OK,
                extra: {
                  [VOICE_EXTRA_RESULTS]: ['Attack on Titan', 'attack on titan', 'Aot'],
                },
              };
            },
          },
        },
      );

      assert.strictEqual(capturedAction, VOICE_INTENT_ACTION);
      assert.strictEqual(capturedExtra?.['android.speech.extra.LANGUAGE'], 'en-US');
      assert.strictEqual(capturedExtra?.['android.speech.extra.MAX_RESULTS'], 5);
      assert.strictEqual(capturedExtra?.[VOICE_EXTRA_CALLING_PACKAGE], 'com.kurotv.app');
      assert.strictEqual(nativeCalled, false, 'Native SpeechRecognizer fallback must NOT be called when primary Intent succeeds');
      assert.deepStrictEqual(outcome, {
        mode: 'intent',
        status: 'success',
        transcripts: ['Attack on Titan', 'Aot'],
      });
    });

    it('respects user cancel on primary Intent without falling back to native recognizer', async () => {
      let nativeCalled = false;

      const outcome = await runVoiceDictationWithFallback(
        { language: 'it-IT' },
        {
          platformOs: 'android',
          kuroDeviceModule: {
            isVoiceSearchAvailable: async () => ({
              available: true,
              intentSupported: true,
              recognizerSupported: true,
            }),
            startVoiceListening: async () => {
              nativeCalled = true;
              return true;
            },
          },
          intentLauncher: {
            startActivityAsync: async () => ({
              resultCode: VOICE_RESULT_CANCELED,
            }),
          },
        },
      );

      assert.strictEqual(nativeCalled, false);
      assert.deepStrictEqual(outcome, { mode: 'intent', status: 'canceled' });
    });

    it('falls back automatically to native SpeechRecognizer + RECORD_AUDIO when primary Intent throws unavailable', async () => {
      let permissionRequested = false;
      let startedLocale = '';

      const outcome = await runVoiceDictationWithFallback(
        { language: 'it-IT' },
        {
          platformOs: 'android',
          kuroDeviceModule: {
            isVoiceSearchAvailable: async () => ({
              available: true,
              intentSupported: true,
              recognizerSupported: true,
            }),
            startVoiceListening: async (locale) => {
              startedLocale = locale || '';
              return true;
            },
          },
          intentLauncher: {
            startActivityAsync: async () => {
              throw new Error('No Activity found to handle Intent');
            },
          },
          permissionsAndroid: {
            PERMISSIONS: { RECORD_AUDIO: 'android.permission.RECORD_AUDIO' } as any,
            RESULTS: {
              GRANTED: 'granted',
              DENIED: 'denied',
              NEVER_ASK_AGAIN: 'never_ask_again',
            } as any,
            check: async () => false,
            request: async () => {
              permissionRequested = true;
              return 'granted';
            },
          },
        },
      );

      assert.strictEqual(permissionRequested, true);
      assert.strictEqual(startedLocale, 'it-IT');
      assert.deepStrictEqual(outcome, { mode: 'native', status: 'listening' });
    });

    it('falls back directly to native SpeechRecognizer when intentSupported is false', async () => {
      let intentCalled = false;
      let nativeStarted = false;

      const outcome = await runVoiceDictationWithFallback(
        { language: 'en-US' },
        {
          platformOs: 'android',
          kuroDeviceModule: {
            isVoiceSearchAvailable: async () => ({
              available: true,
              intentSupported: false,
              recognizerSupported: true,
            }),
            startVoiceListening: async () => {
              nativeStarted = true;
              return true;
            },
          },
          intentLauncher: {
            startActivityAsync: async () => {
              intentCalled = true;
              return { resultCode: VOICE_RESULT_OK };
            },
          },
          permissionsAndroid: {
            PERMISSIONS: { RECORD_AUDIO: 'android.permission.RECORD_AUDIO' } as any,
            RESULTS: { GRANTED: 'granted', DENIED: 'denied', NEVER_ASK_AGAIN: 'never_ask_again' } as any,
            check: async () => true,
            request: async () => 'granted',
          },
        },
      );

      assert.strictEqual(intentCalled, false);
      assert.strictEqual(nativeStarted, true);
      assert.deepStrictEqual(outcome, { mode: 'native', status: 'listening' });
    });

    it('reports permission_denied cleanly when user rejects RECORD_AUDIO on fallback', async () => {
      const perm = await ensureVoiceAudioPermission({
        platformOs: 'android',
        permissionsAndroid: {
          PERMISSIONS: { RECORD_AUDIO: 'android.permission.RECORD_AUDIO' } as any,
          RESULTS: { GRANTED: 'granted', DENIED: 'denied', NEVER_ASK_AGAIN: 'never_ask_again' } as any,
          check: async () => false,
          request: async () => 'denied',
        },
      });
      assert.strictEqual(perm, 'denied');

      const outcome = await runVoiceDictationWithFallback(
        { language: 'it-IT' },
        {
          platformOs: 'android',
          kuroDeviceModule: {
            isVoiceSearchAvailable: async () => ({
              available: true,
              intentSupported: false,
              recognizerSupported: true,
            }),
          },
          permissionsAndroid: {
            PERMISSIONS: { RECORD_AUDIO: 'android.permission.RECORD_AUDIO' } as any,
            RESULTS: { GRANTED: 'granted', DENIED: 'denied', NEVER_ASK_AGAIN: 'never_ask_again' } as any,
            check: async () => false,
            request: async () => 'denied',
          },
        },
      );

      assert.strictEqual(outcome.mode, 'none');
      assert.strictEqual(outcome.status, 'permission_denied');
    });

    it('reports unavailable on non-Android platforms or unsupported devices', async () => {
      const support = await checkVoiceSearchSupport({ platformOs: 'web' });
      assert.deepStrictEqual(support, {
        available: false,
        intentSupported: false,
        recognizerSupported: false,
      });

      const intentRes = await launchPrimaryVoiceIntent({}, { platformOs: 'web' });
      assert.strictEqual(intentRes.status, 'unavailable');

      const unsub = subscribeVoiceSearchEvents(() => {});
      assert.strictEqual(typeof unsub, 'function');
      assert.strictEqual(typeof DeviceEventEmitter.addListener, 'function');
      unsub();
    });

    it('reads voiceSearchSupport synchronously, supports native Kotlin launchVoiceSearchIntent, startNativeSpeechFallback & pending ACTION_SEARCH queries', async () => {
      const syncSupport = getInitialVoiceSupportSync({
        platformOs: 'android',
        kuroDeviceModule: {
          voiceSearchSupport: {
            available: true,
            intentSupported: true,
            recognizerSupported: true,
            defaultLocale: 'it-IT',
          },
        },
      });
      assert.deepStrictEqual(syncSupport, {
        available: true,
        intentSupported: true,
        recognizerSupported: true,
        defaultLocale: 'it-IT',
      });

      const nativeIntentOutcome = await launchPrimaryVoiceIntent(
        { language: 'it-IT' },
        {
          platformOs: 'android',
          kuroDeviceModule: {
            launchVoiceSearchIntent: async (locale) => ({
              resultCode: VOICE_RESULT_OK,
              results: [`Frieren (${locale})`, 'Frieren'],
              elapsedMs: 1400,
            }),
          },
        },
      );
      assert.deepStrictEqual(nativeIntentOutcome, {
        status: 'success',
        transcripts: ['Frieren (it-IT)', 'Frieren'],
      });

      let nativeStarted = false;
      const directNative = await startNativeSpeechFallback(
        { language: 'it-IT' },
        {
          platformOs: 'android',
          kuroDeviceModule: {
            isVoiceSearchAvailable: async () => ({
              available: true,
              intentSupported: true,
              recognizerSupported: true,
            }),
            startVoiceListening: async () => {
              nativeStarted = true;
              return true;
            },
          },
          permissionsAndroid: {
            PERMISSIONS: { RECORD_AUDIO: 'android.permission.RECORD_AUDIO' } as any,
            RESULTS: { GRANTED: 'granted', DENIED: 'denied', NEVER_ASK_AGAIN: 'never_ask_again' } as any,
            check: async () => true,
            request: async () => 'granted',
          },
        },
      );
      assert.strictEqual(nativeStarted, true);
      assert.deepStrictEqual(directNative, { mode: 'native', status: 'listening' });

      const pending = await consumePendingSearchQuery({
        platformOs: 'android',
        kuroDeviceModule: {
          consumePendingSearchQuery: async () => '  Solo Leveling  ',
        },
      });
      assert.strictEqual(pending, 'Solo Leveling');
      const unsubExt = subscribeExternalSearchQueries(() => {});
      assert.strictEqual(typeof unsubExt, 'function');
      unsubExt();
    });
  });

  describe('3. Android Manifest, Native Kotlin Modules, Plugin Sync & Global Remote Shortcut', () => {
    it('declares RECORD_AUDIO, optional hardware.microphone, and Android 11+ <queries> in Manifest, app.json & plugin', () => {
      const appJson = JSON.parse(readProjectFile('app.json'));
      assert.ok(
        Array.isArray(appJson.expo.android.permissions) &&
          appJson.expo.android.permissions.includes('android.permission.RECORD_AUDIO'),
        'app.json must declare RECORD_AUDIO permission',
      );

      const manifestXml = readProjectFile('android/app/src/main/AndroidManifest.xml');
      assert.ok(manifestXml.includes('android.permission.RECORD_AUDIO'));
      assert.ok(
        manifestXml.includes('android.hardware.microphone" android:required="false"'),
        'AndroidManifest must keep hardware.microphone optional (required="false") for Android TV boxes',
      );
      assert.ok(manifestXml.includes('android.speech.action.RECOGNIZE_SPEECH'));
      assert.ok(manifestXml.includes('android.speech.RecognitionService'));

      const pluginSrc = readProjectFile('plugins/withTVOrientation.js');
      assert.ok(pluginSrc.includes('android.hardware.microphone'));
      assert.ok(pluginSrc.includes('android.speech.action.RECOGNIZE_SPEECH'));
      assert.ok(pluginSrc.includes('android.speech.RecognitionService'));
    });

    it('intercepts KEYCODE_VOICE_ASSIST, KEYCODE_ASSIST, KEYCODE_SEARCH, onSearchRequested & ACTION_SEARCH in MainActivity.kt and plugin', () => {
      const mainActivity = readProjectFile('android/app/src/main/java/com/kurotv/app/MainActivity.kt');
      const pluginSrc = readProjectFile('plugins/withTVOrientation.js');
      const manifestXml = readProjectFile('android/app/src/main/AndroidManifest.xml');
      const searchableXml = readProjectFile('android/app/src/main/res/xml/searchable.xml');

      assert.ok(manifestXml.includes('android.intent.action.SEARCH'));
      assert.ok(manifestXml.includes('com.google.android.gms.actions.SEARCH_ACTION'));
      assert.ok(manifestXml.includes('android.app.searchable'));
      assert.ok(searchableXml.includes('<searchable'));

      for (const src of [mainActivity, pluginSrc]) {
        assert.ok(src.includes('KEYCODE_VOICE_ASSIST'));
        assert.ok(src.includes('KEYCODE_ASSIST'));
        assert.ok(src.includes('KEYCODE_SEARCH'));
        assert.ok(src.includes('onSearchRequested'));
        assert.ok(src.includes('handleSearchIntent'));
        assert.ok(src.includes('emitVoiceSearchKeyEvent'));
        assert.ok(src.includes('"voiceSearch"'));
      }
    });

    it('exposes native SpeechRecognizer methods, voiceSearchSupport constants, launchVoiceSearchIntent & ACTION_SEARCH query buffer in KuroDeviceModule.kt and plugin', () => {
      const kotlinSrc = readProjectFile('android/app/src/main/java/com/kurotv/app/KuroDeviceModule.kt');
      const pluginSrc = readProjectFile('plugins/withTVOrientation.js');

      for (const src of [kotlinSrc, pluginSrc]) {
        assert.ok(src.includes('fun isVoiceSearchAvailable('));
        assert.ok(src.includes('fun launchVoiceSearchIntent('));
        assert.ok(src.includes('fun consumePendingSearchQuery('));
        assert.ok(src.includes('constants["voiceSearchSupport"]'));
        assert.ok(src.includes('lastPartialTranscripts'));
        assert.ok(src.includes('fun startVoiceListening('));
        assert.ok(src.includes('fun stopVoiceListening('));
        assert.ok(src.includes('fun cancelVoiceListening('));
        assert.ok(src.includes('ActivityEventListener'));
        assert.ok(src.includes('LifecycleEventListener'));
        assert.ok(src.includes('UiThreadUtil.runOnUiThread'));
        assert.ok(src.includes('onVoiceSearchEvent'));
      }
    });

    it('wires global voiceSearch remote routing & external ACTION_SEARCH queries in _layout.tsx skipping /player', () => {
      const layoutSrc = readProjectFile('src/app/_layout.tsx');
      assert.ok(layoutSrc.includes("if (eventType === 'voiceSearch')"));
      assert.ok(layoutSrc.includes("cleanPath === '/player'"));
      assert.ok(layoutSrc.includes("pathname: '/search'"));
      assert.ok(layoutSrc.includes('voiceTrigger'));
      assert.ok(layoutSrc.includes('consumePendingSearchQuery'));
      assert.ok(layoutSrc.includes('subscribeExternalSearchQueries'));
    });
  });

  describe('4. Voice Search Focus Preservation & Native Recovery', () => {
    it('restores Android root view focus on both onResume and onWindowFocusChanged and guards stale SpeechRecognizer callbacks', () => {
      const mainActivity = readProjectFile('android/app/src/main/java/com/kurotv/app/MainActivity.kt');
      const kotlinSrc = readProjectFile('android/app/src/main/java/com/kurotv/app/KuroDeviceModule.kt');
      const pluginSrc = readProjectFile('plugins/withTVOrientation.js');

      for (const src of [mainActivity, pluginSrc]) {
        assert.ok(src.includes('restoreRootViewFocus()'));
        assert.ok(src.includes('override fun onWindowFocusChanged(hasFocus: Boolean)'));
        assert.ok(src.includes('current is android.widget.EditText'));
      }

      for (const src of [kotlinSrc, pluginSrc]) {
        assert.ok(src.includes('if (speechRecognizer !== recognizer) return'));
      }
    });

    it('preserves SearchScreen spatial focus across repeated voice searches, empty states, and voice overlay transitions', () => {
      const searchIndex = readProjectFile('src/screens/search/index.tsx');
      const searchKeyboard = readProjectFile('src/screens/search/components/SearchVirtualKeyboard.tsx');
      const focusGuard = readProjectFile('src/screens/search/components/SearchFocusGuard.tsx');
      const voiceHook = readProjectFile('src/screens/search/use-voice-dictation.ts');
      const tvScreen = readProjectFile('src/components/tv-screen.tsx');

      assert.ok(tvScreen.includes('isNavigationPaused'));
      assert.ok(tvScreen.includes('useLockSpatialNavigation'));
      assert.ok(searchIndex.includes('isNavigationPaused={voice.isVoiceOverlayVisible || isHistoryConfirmOpen || isSystemInputOpen}'));
      assert.ok(searchIndex.includes('autoFocusAction={false}'));
      assert.ok(searchIndex.includes('<SearchFocusGuard'));
      assert.ok(searchIndex.includes('!hwStateRef.current.screenFocused'));
      assert.ok(searchKeyboard.includes('focusRef={voiceMicRef}'));
      assert.ok(searchKeyboard.includes('focusRef={rIdx === 0 && char === \'A\' ? fallbackKeyRef : undefined}'));
      assert.ok(focusGuard.includes('AppState.addEventListener(\'change\''));
      assert.ok(voiceHook.includes('voiceSessionSeq'));
    });
  });
});
