import React, { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { SpatialNavigationNodeRef } from 'react-tv-space-navigation';

export function useSearchFocusAnchor(isVoiceAvailable: boolean, onResetResultsFocus: () => void) {
  const voiceMicRef = useRef<SpatialNavigationNodeRef | null>(null);
  const fallbackKeyRef = useRef<SpatialNavigationNodeRef | null>(null);
  const isResultsFocusedRef = useRef(false);
  const isKeyboardFocusedRef = useRef(false);
  const isVoiceMicFocusedRef = useRef(false);
  const lastVoiceSourceRef = useRef<'mic' | 'remote' | null>(null);
  const isVoiceAvailableRef = useRef(isVoiceAvailable);
  useEffect(() => {
    isVoiceAvailableRef.current = isVoiceAvailable;
  }, [isVoiceAvailable]);

  const anchorKeyboardFocus = useCallback((preferVoiceMic = true) => {
    const targetRef =
      preferVoiceMic && isVoiceAvailableRef.current && voiceMicRef.current
        ? voiceMicRef
        : fallbackKeyRef;
    try {
      targetRef.current?.focus();
    } catch {}
    isResultsFocusedRef.current = false;
    onResetResultsFocus();
  }, [onResetResultsFocus]);

  return {
    voiceMicRef,
    fallbackKeyRef,
    isResultsFocusedRef,
    isKeyboardFocusedRef,
    isVoiceMicFocusedRef,
    lastVoiceSourceRef,
    anchorKeyboardFocus,
  };
}

export interface SearchFocusGuardProps {
  isScreenFocused: boolean;
  isPaused: boolean;
  isVoiceAvailable: boolean;
  voiceSessionSeq: number;
  isResultsFocused: boolean;
  hasResultsFocusables: boolean;
  resultsStateKey: string;
  voiceMicRef: React.RefObject<SpatialNavigationNodeRef | null>;
  fallbackKeyRef: React.RefObject<SpatialNavigationNodeRef | null>;
  isKeyboardFocusedRef: React.MutableRefObject<boolean>;
  isVoiceMicFocusedRef: React.MutableRefObject<boolean>;
  lastVoiceSourceRef: React.MutableRefObject<'mic' | 'remote' | null>;
  onResetResultsFocus: () => void;
}

export const SearchFocusGuard: React.FC<SearchFocusGuardProps> = ({
  isScreenFocused,
  isPaused,
  isVoiceAvailable,
  voiceSessionSeq,
  isResultsFocused,
  hasResultsFocusables,
  resultsStateKey,
  voiceMicRef,
  fallbackKeyRef,
  isKeyboardFocusedRef,
  isVoiceMicFocusedRef,
  lastVoiceSourceRef,
  onResetResultsFocus,
}) => {
  const prevVoiceSeqRef = useRef(voiceSessionSeq);
  const stateRef = useRef({
    isScreenFocused,
    isPaused,
    isVoiceAvailable,
    isResultsFocused,
    hasResultsFocusables,
    onResetResultsFocus,
  });

  useEffect(() => {
    stateRef.current = {
      isScreenFocused,
      isPaused,
      isVoiceAvailable,
      isResultsFocused,
      hasResultsFocusables,
      onResetResultsFocus,
    };
  }, [
    isScreenFocused,
    isPaused,
    isVoiceAvailable,
    isResultsFocused,
    hasResultsFocusables,
    onResetResultsFocus,
  ]);

  const restoreKeyboardFocus = useCallback(
    (preferVoiceMic = true) => {
      const primaryRef =
        preferVoiceMic && stateRef.current.isVoiceAvailable && voiceMicRef.current
          ? voiceMicRef
          : fallbackKeyRef;
      try {
        primaryRef.current?.focus();
        stateRef.current.onResetResultsFocus();
      } catch {
        try {
          fallbackKeyRef.current?.focus();
          stateRef.current.onResetResultsFocus();
        } catch {
          // Ignore transient unmount races
        }
      }
    },
    [voiceMicRef, fallbackKeyRef],
  );

  const scheduleFocusVerify = useCallback(
    (delayMs = 50, checkVoiceMic = false) => {
      return setTimeout(() => {
        const s = stateRef.current;
        if (!s.isScreenFocused || s.isPaused) return;
        const voiceSource = lastVoiceSourceRef.current;
        if (checkVoiceMic && voiceSource === 'mic') {
          lastVoiceSourceRef.current = null;
          if (!isVoiceMicFocusedRef.current && !s.isResultsFocused) {
            restoreKeyboardFocus(true);
            return;
          }
        }
        const strandedResultsFocus = s.isResultsFocused && !s.hasResultsFocusables;
        const missingSearchFocus = !isKeyboardFocusedRef.current && !s.isResultsFocused;
        if (strandedResultsFocus || missingSearchFocus) {
          restoreKeyboardFocus(true);
        }
      }, delayMs);
    },
    [restoreKeyboardFocus, isKeyboardFocusedRef, isVoiceMicFocusedRef, lastVoiceSourceRef],
  );

  useEffect(() => {
    if (!isScreenFocused || isPaused) return;
    const voiceJustEnded = prevVoiceSeqRef.current !== voiceSessionSeq;
    prevVoiceSeqRef.current = voiceSessionSeq;
    const timer = scheduleFocusVerify(50, voiceJustEnded);
    return () => clearTimeout(timer);
  }, [
    isScreenFocused,
    isPaused,
    voiceSessionSeq,
    resultsStateKey,
    scheduleFocusVerify,
  ]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      if (timer) clearTimeout(timer);
      timer = scheduleFocusVerify(90, lastVoiceSourceRef.current === 'mic');
    });
    return () => {
      sub.remove();
      if (timer) clearTimeout(timer);
    };
  }, [scheduleFocusVerify, lastVoiceSourceRef]);

  return null;
};
