import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppStorage,
  cancelNativeVoiceListening,
  checkVoiceSearchSupport,
  consumePendingSearchQuery,
  getInitialVoiceSupportSync,
  runVoiceDictationWithFallback,
  startNativeSpeechFallback,
  stopNativeVoiceListening,
  subscribeExternalSearchQueries,
  subscribeVoiceSearchEvents,
  type VoiceDictationOutcome,
  type VoiceLanguage,
  type VoiceListeningState,
  type VoiceSupportStatus,
} from '@/services';

export interface UseVoiceDictationOptions {
  voiceTrigger?: string;
  externalQuery?: string;
  externalTrigger?: string;
  onVoiceSearchSuccess: (primaryQuery: string, alternatives: string[]) => void;
}

const INTENT_ABORT_FALLBACK_THRESHOLD_MS = 650;

export function useVoiceDictation({
  voiceTrigger,
  externalQuery,
  externalTrigger,
  onVoiceSearchSuccess,
}: UseVoiceDictationOptions) {
  const [isVoiceAvailable, setIsVoiceAvailable] = useState(
    () => getInitialVoiceSupportSync().available,
  );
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
  const [voiceSessionSeq, setVoiceSessionSeq] = useState(0);

  const supportRef = useRef<VoiceSupportStatus | null>(null);
  const voiceBusyRef = useRef(false);
  const lastVoiceTriggerAtRef = useRef(0);
  const lastRouteTriggerRef = useRef<string | undefined>(undefined);
  const lastExternalTriggerRef = useRef<string | undefined>(undefined);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSuccessRef = useRef(onVoiceSearchSuccess);

  useEffect(() => {
    onSuccessRef.current = onVoiceSearchSuccess;
  }, [onVoiceSearchSuccess]);

  const bumpVoiceSessionSeq = useCallback(() => {
    setVoiceSessionSeq((prev) => prev + 1);
  }, []);

  const showVoiceNotice = useCallback((msg: string) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setVoiceNotice(msg);
    noticeTimerRef.current = setTimeout(() => {
      setVoiceNotice(null);
      noticeTimerRef.current = null;
    }, 4000);
  }, []);

  const applyDictationOutcome = useCallback(
    (outcome: VoiceDictationOutcome) => {
      if (outcome.mode === 'intent') {
        if (outcome.status === 'success' && outcome.transcripts.length > 0) {
          const [top, ...rest] = outcome.transcripts;
          const alts = rest.slice(0, 3);
          setVoiceAlternatives(alts);
          onSuccessRef.current(top, alts);
        }
        bumpVoiceSessionSeq();
        return;
      }
      if (outcome.mode === 'native') {
        setVoiceError(null);
        setVoicePartial('');
        setVoiceRms(0);
        setVoiceListeningState('starting');
        setIsVoiceOverlayVisible(true);
        return;
      }
      if (outcome.mode === 'none') {
        showVoiceNotice(outcome.reason);
        bumpVoiceSessionSeq();
      }
    },
    [showVoiceNotice, bumpVoiceSessionSeq],
  );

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
    bumpVoiceSessionSeq();
  }, [bumpVoiceSessionSeq]);

  const startVoiceDictation = useCallback(
    async (overrideLang?: VoiceLanguage) => {
      const now = Date.now();
      if (voiceBusyRef.current || now - lastVoiceTriggerAtRef.current < 400) return;
      lastVoiceTriggerAtRef.current = now;
      voiceBusyRef.current = true;
      const targetLang = overrideLang ?? voiceLanguage;

      try {
        const startedAt = Date.now();
        const outcome = await runVoiceDictationWithFallback({ language: targetLang });
        if (outcome.mode === 'intent' && outcome.status === 'canceled') {
          const elapsedMs = Date.now() - startedAt;
          const currentSupport = supportRef.current ?? getInitialVoiceSupportSync();
          if (
            elapsedMs < INTENT_ABORT_FALLBACK_THRESHOLD_MS &&
            currentSupport.recognizerSupported
          ) {
            const fallbackOutcome = await startNativeSpeechFallback({ language: targetLang });
            applyDictationOutcome(fallbackOutcome);
          } else {
            showVoiceNotice('Dettatura vocale annullata');
            bumpVoiceSessionSeq();
          }
          return;
        }
        applyDictationOutcome(outcome);
      } finally {
        voiceBusyRef.current = false;
      }
    },
    [voiceLanguage, applyDictationOutcome, showVoiceNotice, bumpVoiceSessionSeq],
  );

  const retryNativeDictation = useCallback(
    async (overrideLang?: VoiceLanguage) => {
      const targetLang = overrideLang ?? voiceLanguage;
      const currentSupport = supportRef.current ?? getInitialVoiceSupportSync();
      if (!currentSupport.recognizerSupported) {
        setIsVoiceOverlayVisible(false);
        await startVoiceDictation(targetLang);
        return;
      }
      if (voiceBusyRef.current) return;
      voiceBusyRef.current = true;
      try {
        const outcome = await startNativeSpeechFallback({ language: targetLang });
        if (outcome.mode === 'native') {
          setVoiceError(null);
          setVoicePartial('');
          setVoiceRms(0);
          setVoiceListeningState('starting');
          setIsVoiceOverlayVisible(true);
        } else if (outcome.mode === 'none') {
          setVoiceListeningState('error');
          setVoiceError(outcome.reason);
        }
      } finally {
        voiceBusyRef.current = false;
      }
    },
    [voiceLanguage, startVoiceDictation],
  );

  const stopAndSearchVoice = useCallback(() => {
    const partial = voicePartial.trim();
    if (partial.length > 0) {
      setIsVoiceOverlayVisible(false);
      setVoiceListeningState('idle');
      void cancelNativeVoiceListening();
      setVoiceAlternatives([]);
      onSuccessRef.current(partial, []);
      bumpVoiceSessionSeq();
    } else {
      setVoiceListeningState('processing');
      void stopNativeVoiceListening();
    }
  }, [voicePartial, bumpVoiceSessionSeq]);

  const switchOverlayLanguage = useCallback(() => {
    const next: VoiceLanguage = voiceLanguage === 'it-IT' ? 'en-US' : 'it-IT';
    setVoiceLanguage(next);
    AppStorage.setVoiceLanguage(next);
    void cancelNativeVoiceListening().then(() => retryNativeDictation(next));
  }, [voiceLanguage, retryNativeDictation]);

  useEffect(() => {
    let mounted = true;
    checkVoiceSearchSupport().then((support) => {
      if (mounted) {
        supportRef.current = support;
        setIsVoiceAvailable(support.available);
      }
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
      } else if (ev.type === 'cancelled') {
        setIsVoiceOverlayVisible(false);
        setVoiceListeningState('idle');
        bumpVoiceSessionSeq();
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
        bumpVoiceSessionSeq();
      } else if (ev.type === 'error') {
        setVoiceListeningState('error');
        setVoiceError(ev.message);
      }
    });
    return unsub;
  }, [showVoiceNotice, bumpVoiceSessionSeq]);

  useEffect(() => {
    if (!voiceTrigger || voiceTrigger === lastRouteTriggerRef.current) return;
    lastRouteTriggerRef.current = voiceTrigger;
    const timer = setTimeout(() => {
      void startVoiceDictation();
    }, 120);
    return () => clearTimeout(timer);
  }, [voiceTrigger, startVoiceDictation]);

  useEffect(() => {
    const applyExternalQuery = (raw: string) => {
      const clean = raw.trim();
      if (!clean) return;
      setIsVoiceOverlayVisible(false);
      setVoiceAlternatives([]);
      onSuccessRef.current(clean, []);
      bumpVoiceSessionSeq();
    };

    if (externalQuery) {
      const triggerKey = `${externalTrigger || ''}:${externalQuery}`;
      if (triggerKey !== lastExternalTriggerRef.current) {
        lastExternalTriggerRef.current = triggerKey;
        applyExternalQuery(externalQuery);
      }
    }

    void consumePendingSearchQuery().then((pending) => {
      if (pending) applyExternalQuery(pending);
    });
    return subscribeExternalSearchQueries((incoming) => {
      void consumePendingSearchQuery();
      applyExternalQuery(incoming);
    });
  }, [externalQuery, externalTrigger, bumpVoiceSessionSeq]);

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
    voiceSessionSeq,
    toggleVoiceLanguage,
    startVoiceDictation,
    retryNativeDictation,
    stopAndSearchVoice,
    cancelVoiceOverlay,
    switchOverlayLanguage,
  };
}
