import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppStorage,
  cancelNativeVoiceListening,
  checkVoiceSearchSupport,
  runVoiceDictationWithFallback,
  stopNativeVoiceListening,
  subscribeVoiceSearchEvents,
  type VoiceLanguage,
  type VoiceListeningState,
} from '@/services';

export interface UseVoiceDictationOptions {
  voiceTrigger?: string;
  onVoiceSearchSuccess: (primaryQuery: string, alternatives: string[]) => void;
}

export function useVoiceDictation({
  voiceTrigger,
  onVoiceSearchSuccess,
}: UseVoiceDictationOptions) {
  const [isVoiceAvailable, setIsVoiceAvailable] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLanguage>(() =>
    AppStorage.getVoiceLanguage(),
  );
  const [voiceAlternatives, setVoiceAlternatives] = useState<string[]>([]);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [isVoiceOverlayVisible, setIsVoiceOverlayVisible] = useState(false);
  const [voiceListeningState, setVoiceListeningState] =
    useState<VoiceListeningState>('idle');
  const [voicePartial, setVoicePartial] = useState('');
  const [voiceRms, setVoiceRms] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const voiceBusyRef = useRef(false);
  const lastVoiceTriggerAtRef = useRef(0);
  const lastRouteTriggerRef = useRef<string | undefined>(undefined);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSuccessRef = useRef(onVoiceSearchSuccess);

  useEffect(() => {
    onSuccessRef.current = onVoiceSearchSuccess;
  }, [onVoiceSearchSuccess]);

  const showVoiceNotice = useCallback((msg: string) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setVoiceNotice(msg);
    noticeTimerRef.current = setTimeout(() => {
      setVoiceNotice(null);
      noticeTimerRef.current = null;
    }, 4000);
  }, []);

  const toggleVoiceLanguage = useCallback(() => {
    setVoiceLanguage((prev) => {
      const next: VoiceLanguage = prev === 'it-IT' ? 'en-US' : 'it-IT';
      AppStorage.setVoiceLanguage(next);
      showVoiceNotice(
        next === 'en-US' ? 'Lingua vocale: Inglese (EN)' : 'Lingua vocale: Italiano (IT)',
      );
      return next;
    });
  }, [showVoiceNotice]);

  const cancelVoiceOverlay = useCallback(() => {
    setIsVoiceOverlayVisible(false);
    setVoiceListeningState('idle');
    setVoicePartial('');
    setVoiceError(null);
    void cancelNativeVoiceListening();
  }, []);

  const startVoiceDictation = useCallback(
    async (overrideLang?: VoiceLanguage) => {
      const now = Date.now();
      if (voiceBusyRef.current || now - lastVoiceTriggerAtRef.current < 400) return;
      lastVoiceTriggerAtRef.current = now;
      voiceBusyRef.current = true;
      const targetLang = overrideLang ?? voiceLanguage;

      try {
        const outcome = await runVoiceDictationWithFallback({ language: targetLang });
        if (outcome.mode === 'intent') {
          if (outcome.status === 'success' && outcome.transcripts.length > 0) {
            const [top, ...rest] = outcome.transcripts;
            const alts = rest.slice(0, 3);
            setVoiceAlternatives(alts);
            onSuccessRef.current(top, alts);
          }
        } else if (outcome.mode === 'native') {
          setVoiceError(null);
          setVoicePartial('');
          setVoiceRms(0);
          setVoiceListeningState('starting');
          setIsVoiceOverlayVisible(true);
        } else if (outcome.mode === 'none') {
          showVoiceNotice(outcome.reason);
        }
      } finally {
        voiceBusyRef.current = false;
      }
    },
    [voiceLanguage, showVoiceNotice],
  );

  const stopAndSearchVoice = useCallback(() => {
    const partial = voicePartial.trim();
    if (partial.length > 0) {
      setIsVoiceOverlayVisible(false);
      setVoiceListeningState('idle');
      void cancelNativeVoiceListening();
      setVoiceAlternatives([]);
      onSuccessRef.current(partial, []);
    } else {
      setVoiceListeningState('processing');
      void stopNativeVoiceListening();
    }
  }, [voicePartial]);

  const switchOverlayLanguage = useCallback(() => {
    const next: VoiceLanguage = voiceLanguage === 'it-IT' ? 'en-US' : 'it-IT';
    setVoiceLanguage(next);
    AppStorage.setVoiceLanguage(next);
    void cancelNativeVoiceListening().then(() => startVoiceDictation(next));
  }, [voiceLanguage, startVoiceDictation]);

  useEffect(() => {
    let mounted = true;
    checkVoiceSearchSupport().then((support) => {
      if (mounted) setIsVoiceAvailable(support.available);
    });
    return () => {
      mounted = false;
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      void cancelNativeVoiceListening();
    };
  }, []);

  useEffect(() => {
    const unsub = subscribeVoiceSearchEvents((ev) => {
      if (ev.type === 'ready' || ev.type === 'speechStart') {
        setVoiceListeningState('listening');
      } else if (ev.type === 'rms') {
        setVoiceRms(ev.rms);
      } else if (ev.type === 'partial' && ev.results[0]) {
        setVoicePartial(ev.results[0]);
      } else if (ev.type === 'speechEnd') {
        setVoiceListeningState('processing');
      } else if (ev.type === 'result') {
        setIsVoiceOverlayVisible(false);
        setVoiceListeningState('idle');
        if (ev.results.length > 0) {
          const [top, ...rest] = ev.results;
          const alts = rest.slice(0, 3);
          setVoiceAlternatives(alts);
          onSuccessRef.current(top, alts);
        } else {
          showVoiceNotice('Nessuna parola riconosciuta, riprova');
        }
      } else if (ev.type === 'error') {
        setVoiceListeningState('error');
        setVoiceError(ev.message);
      }
    });
    return unsub;
  }, [showVoiceNotice]);

  useEffect(() => {
    if (!voiceTrigger || voiceTrigger === lastRouteTriggerRef.current) return;
    lastRouteTriggerRef.current = voiceTrigger;
    const timer = setTimeout(() => {
      void startVoiceDictation();
    }, 120);
    return () => clearTimeout(timer);
  }, [voiceTrigger, startVoiceDictation]);

  return {
    isVoiceAvailable,
    voiceLanguage,
    voiceAlternatives,
    setVoiceAlternatives,
    voiceNotice,
    isVoiceOverlayVisible,
    voiceListeningState,
    voicePartial,
    voiceRms,
    voiceError,
    toggleVoiceLanguage,
    startVoiceDictation,
    stopAndSearchVoice,
    cancelVoiceOverlay,
    switchOverlayLanguage,
  };
}
