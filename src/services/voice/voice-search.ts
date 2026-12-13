import { DeviceEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';
import * as IntentLauncher from 'expo-intent-launcher';
import type { VoiceLanguage } from '../storage';

export const VOICE_INTENT_ACTION = 'android.speech.action.RECOGNIZE_SPEECH';
export const VOICE_EXTRA_LANGUAGE_MODEL = 'android.speech.extra.LANGUAGE_MODEL';
export const VOICE_EXTRA_LANGUAGE = 'android.speech.extra.LANGUAGE';
export const VOICE_EXTRA_LANGUAGE_PREFERENCE = 'android.speech.extra.LANGUAGE_PREFERENCE';
export const VOICE_EXTRA_PROMPT = 'android.speech.extra.PROMPT';
export const VOICE_EXTRA_MAX_RESULTS = 'android.speech.extra.MAX_RESULTS';
export const VOICE_EXTRA_RESULTS = 'android.speech.extra.RESULTS';
export const VOICE_RESULT_OK = -1;
export const VOICE_RESULT_CANCELED = 0;

export interface VoiceSupportStatus {
  available: boolean;
  intentSupported: boolean;
  recognizerSupported: boolean;
  defaultLocale?: string;
}

export type VoiceListeningState =
  | 'idle'
  | 'starting'
  | 'listening'
  | 'processing'
  | 'error';

export type VoiceSearchEvent =
  | { type: 'ready' }
  | { type: 'speechStart' }
  | { type: 'rms'; rms: number }
  | { type: 'partial'; results: string[] }
  | { type: 'result'; results: string[] }
  | { type: 'speechEnd' }
  | { type: 'error'; code: number; message: string };

export type VoiceIntentOutcome =
  | { status: 'success'; transcripts: string[] }
  | { status: 'canceled' }
  | { status: 'unavailable'; reason: string }
  | { status: 'error'; reason: string };

export type VoiceDictationOutcome =
  | { mode: 'intent'; status: 'success'; transcripts: string[] }
  | { mode: 'intent'; status: 'canceled' }
  | { mode: 'native'; status: 'listening' }
  | {
      mode: 'none';
      status: 'permission_denied' | 'unavailable' | 'error';
      reason: string;
    };

export interface VoiceSearchDeps {
  platformOs?: string;
  intentLauncher?: {
    startActivityAsync: (
      activityAction: string,
      params?: Record<string, unknown>,
    ) => Promise<{ resultCode?: number; extra?: Record<string, unknown> }>;
  };
  kuroDeviceModule?: {
    isVoiceSearchAvailable?: () => Promise<Partial<VoiceSupportStatus>>;
    startVoiceListening?: (locale?: string) => Promise<boolean>;
    stopVoiceListening?: () => Promise<boolean>;
    cancelVoiceListening?: () => Promise<boolean>;
  };
  permissionsAndroid?: Pick<typeof PermissionsAndroid, 'check' | 'request' | 'PERMISSIONS' | 'RESULTS'>;
}

/**
 * Sanitizes, deduplicates (case-insensitively), and caps speech recognition hypotheses.
 */
export function normalizeVoiceTranscripts(rawResults: unknown, maxItems = 5): string[] {
  const candidates: string[] = Array.isArray(rawResults)
    ? rawResults.filter((item): item is string => typeof item === 'string')
    : typeof rawResults === 'string'
      ? [rawResults]
      : [];

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const raw of candidates) {
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(cleaned);
    if (normalized.length >= maxItems) break;
  }

  return normalized;
}

/**
 * Maps Android SpeechRecognizer error codes to readable Italian TV messages.
 */
export function mapVoiceErrorMessage(code?: number, nativeMessage?: string): string {
  switch (code) {
    case 1:
    case 2:
      return 'Errore di rete durante il riconoscimento vocale';
    case 3:
      return 'Microfono non disponibile o audio non rilevato';
    case 4:
      return 'Servizio vocale momentaneamente non disponibile';
    case 5:
      return 'Impossibile avviare il riconoscimento vocale';
    case 6:
      return 'Tempo scaduto, non ho sentito alcuna voce';
    case 7:
      return 'Nessuna corrispondenza vocale trovata, riprova';
    case 8:
      return 'Servizio vocale occupato, riprova tra poco';
    case 9:
      return 'Permesso microfono richiesto per la dettatura';
    default:
      return nativeMessage?.trim() || 'Errore durante la dettatura vocale';
  }
}

/**
 * Queries KuroDeviceModule for both primary Intent and fallback native SpeechRecognizer support.
 */
export async function checkVoiceSearchSupport(deps?: VoiceSearchDeps): Promise<VoiceSupportStatus> {
  const platformOs = deps?.platformOs ?? Platform.OS;
  if (platformOs !== 'android') {
    return {
      available: false,
      intentSupported: false,
      recognizerSupported: false,
    };
  }

  const kuroDevice =
    deps?.kuroDeviceModule ??
    (NativeModules?.KuroDeviceModule as VoiceSearchDeps['kuroDeviceModule'] | undefined);

  if (kuroDevice && typeof kuroDevice.isVoiceSearchAvailable === 'function') {
    try {
      const info = await kuroDevice.isVoiceSearchAvailable();
      const intentSupported = Boolean(info?.intentSupported);
      const recognizerSupported = Boolean(info?.recognizerSupported);
      return {
        available: Boolean(info?.available ?? (intentSupported || recognizerSupported)),
        intentSupported,
        recognizerSupported,
        defaultLocale: typeof info?.defaultLocale === 'string' ? info.defaultLocale : undefined,
      };
    } catch {
      // Fall through to optimistic Intent-launcher capability below
    }
  }

  // Fallback when running on Android without updated native check method
  return {
    available: true,
    intentSupported: true,
    recognizerSupported: false,
  };
}

/**
 * Requests Android runtime RECORD_AUDIO permission (used only when native fallback activates).
 */
export async function ensureVoiceAudioPermission(
  deps?: VoiceSearchDeps,
): Promise<'granted' | 'denied' | 'never_ask_again'> {
  const platformOs = deps?.platformOs ?? Platform.OS;
  if (platformOs !== 'android') return 'denied';

  const perms = deps?.permissionsAndroid ?? PermissionsAndroid;
  const audioPerm = perms?.PERMISSIONS?.RECORD_AUDIO;
  if (!perms || !audioPerm) return 'denied';

  try {
    const alreadyGranted = await perms.check(audioPerm);
    if (alreadyGranted) return 'granted';

    const result = await perms.request(audioPerm, {
      title: 'Accesso al Microfono',
      message:
        'KuroTV necessita del microfono per trascrivere la ricerca vocale in-app su questo dispositivo.',
      buttonPositive: 'CONSENTI',
      buttonNegative: 'ANNULLA',
    });

    if (result === perms.RESULTS.GRANTED) return 'granted';
    if (result === perms.RESULTS.NEVER_ASK_AGAIN) return 'never_ask_again';
    return 'denied';
  } catch {
    return 'denied';
  }
}

/**
 * Primary path: launches Android ACTION_RECOGNIZE_SPEECH Intent via expo-intent-launcher.
 * Does not require RECORD_AUDIO permission and reliably wakes Bluetooth TV remote mics.
 */
export async function launchPrimaryVoiceIntent(
  options: {
    language?: VoiceLanguage;
    prompt?: string;
    maxResults?: number;
  } = {},
  deps?: VoiceSearchDeps,
): Promise<VoiceIntentOutcome> {
  const platformOs = deps?.platformOs ?? Platform.OS;
  if (platformOs !== 'android') {
    return { status: 'unavailable', reason: 'Dettatura vocale supportata solo su Android TV' };
  }

  const language: VoiceLanguage = options.language === 'en-US' ? 'en-US' : 'it-IT';
  const prompt =
    options.prompt ??
    (language === 'en-US' ? 'Speak the anime title...' : "Pronuncia il titolo dell'anime...");
  const maxResults = options.maxResults ?? 5;
  const intentLauncher = deps?.intentLauncher ?? IntentLauncher;

  try {
    const response = await intentLauncher.startActivityAsync(VOICE_INTENT_ACTION, {
      extra: {
        [VOICE_EXTRA_LANGUAGE_MODEL]: 'free_form',
        [VOICE_EXTRA_LANGUAGE]: language,
        [VOICE_EXTRA_LANGUAGE_PREFERENCE]: language,
        [VOICE_EXTRA_PROMPT]: prompt,
        [VOICE_EXTRA_MAX_RESULTS]: maxResults,
      },
    });

    const resultCode = response?.resultCode;
    if (resultCode === VOICE_RESULT_CANCELED) {
      return { status: 'canceled' };
    }

    const extra = (response?.extra ?? {}) as Record<string, unknown>;
    const rawResults = extra[VOICE_EXTRA_RESULTS] ?? extra.RESULTS ?? extra.results;
    const transcripts = normalizeVoiceTranscripts(rawResults, maxResults);

    if (transcripts.length === 0) {
      if (resultCode !== VOICE_RESULT_OK) {
        return { status: 'canceled' };
      }
      return { status: 'error', reason: 'Nessuna corrispondenza vocale trovata, riprova' };
    }

    return { status: 'success', transcripts };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error || '');
    const errCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';

    if (
      /ActivityAlreadyStarted/i.test(errCode) ||
      /already started/i.test(errMsg)
    ) {
      return { status: 'error', reason: 'Dettatura vocale già attiva' };
    }

    return {
      status: 'unavailable',
      reason: errMsg || 'Servizio Intent vocale non disponibile su questo dispositivo',
    };
  }
}

export async function startNativeVoiceListening(
  language: VoiceLanguage = 'it-IT',
  deps?: VoiceSearchDeps,
): Promise<boolean> {
  const kuroDevice =
    deps?.kuroDeviceModule ??
    (NativeModules?.KuroDeviceModule as VoiceSearchDeps['kuroDeviceModule'] | undefined);
  if (!kuroDevice || typeof kuroDevice.startVoiceListening !== 'function') {
    throw new Error('Modulo vocale nativo non disponibile');
  }
  return kuroDevice.startVoiceListening(language);
}

export async function stopNativeVoiceListening(deps?: VoiceSearchDeps): Promise<void> {
  const kuroDevice =
    deps?.kuroDeviceModule ??
    (NativeModules?.KuroDeviceModule as VoiceSearchDeps['kuroDeviceModule'] | undefined);
  try {
    await kuroDevice?.stopVoiceListening?.();
  } catch {
    // Ignore native stop errors safely
  }
}

export async function cancelNativeVoiceListening(deps?: VoiceSearchDeps): Promise<void> {
  const kuroDevice =
    deps?.kuroDeviceModule ??
    (NativeModules?.KuroDeviceModule as VoiceSearchDeps['kuroDeviceModule'] | undefined);
  try {
    await kuroDevice?.cancelVoiceListening?.();
  } catch {
    // Ignore native cancel errors safely
  }
}

export function subscribeVoiceSearchEvents(
  listener: (event: VoiceSearchEvent) => void,
): () => void {
  const sub = DeviceEventEmitter.addListener('onVoiceSearchEvent', (raw: any) => {
    if (!raw || typeof raw !== 'object' || typeof raw.type !== 'string') return;
    switch (raw.type) {
      case 'ready':
        listener({ type: 'ready' });
        break;
      case 'speechStart':
        listener({ type: 'speechStart' });
        break;
      case 'rms':
        listener({ type: 'rms', rms: Number(raw.rms) || 0 });
        break;
      case 'partial':
        listener({ type: 'partial', results: normalizeVoiceTranscripts(raw.results) });
        break;
      case 'result':
        listener({ type: 'result', results: normalizeVoiceTranscripts(raw.results) });
        break;
      case 'speechEnd':
        listener({ type: 'speechEnd' });
        break;
      case 'error':
        listener({
          type: 'error',
          code: typeof raw.code === 'number' ? raw.code : -1,
          message: mapVoiceErrorMessage(
            typeof raw.code === 'number' ? raw.code : undefined,
            typeof raw.message === 'string' ? raw.message : undefined,
          ),
        });
        break;
    }
  });
  return () => sub.remove();
}

/**
 * Dual-strategy orchestrator:
 * 1) Primary: Android ACTION_RECOGNIZE_SPEECH Intent (via expo-intent-launcher)
 * 2) Fallback: Native in-app SpeechRecognizer (via KuroDeviceModule) when Intent is unavailable or fails to launch
 */
export async function runVoiceDictationWithFallback(
  options: {
    language?: VoiceLanguage;
    prompt?: string;
    maxResults?: number;
  } = {},
  deps?: VoiceSearchDeps,
): Promise<VoiceDictationOutcome> {
  const language: VoiceLanguage = options.language === 'en-US' ? 'en-US' : 'it-IT';
  const support = await checkVoiceSearchSupport(deps);

  if (support.intentSupported) {
    const intentOutcome = await launchPrimaryVoiceIntent({ ...options, language }, deps);
    if (intentOutcome.status === 'success') {
      return { mode: 'intent', status: 'success', transcripts: intentOutcome.transcripts };
    }
    if (intentOutcome.status === 'canceled') {
      return { mode: 'intent', status: 'canceled' };
    }
    if (!support.recognizerSupported) {
      return {
        mode: 'none',
        status: intentOutcome.status === 'error' ? 'error' : 'unavailable',
        reason: intentOutcome.reason,
      };
    }
  }

  if (!support.recognizerSupported) {
    return {
      mode: 'none',
      status: 'unavailable',
      reason: 'Dettatura vocale non supportata su questo dispositivo',
    };
  }

  const permission = await ensureVoiceAudioPermission(deps);
  if (permission !== 'granted') {
    return {
      mode: 'none',
      status: 'permission_denied',
      reason:
        permission === 'never_ask_again'
          ? 'Abilita il permesso Microfono nelle impostazioni Android TV'
          : 'Permesso microfono necessario per il fallback vocale',
    };
  }

  try {
    await startNativeVoiceListening(language, deps);
    return { mode: 'native', status: 'listening' };
  } catch (err) {
    return {
      mode: 'none',
      status: 'error',
      reason: err instanceof Error ? err.message : 'Impossibile avviare la dettatura vocale',
    };
  }
}
