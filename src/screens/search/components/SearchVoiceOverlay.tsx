import React, { useEffect } from 'react';
import { Modal, View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import {
  SpatialNavigationRoot,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Microphone, Globe, X, MagnifyingGlass, ArrowCounterClockwise } from 'phosphor-react-native';
import { TVBadge, TVButton } from '@/components';
import type { VoiceLanguage, VoiceListeningState } from '@/services';
import { styles } from '../search.styles';

export interface SearchVoiceOverlayProps {
  visible: boolean;
  listeningState: VoiceListeningState;
  language: VoiceLanguage;
  partialTranscript: string;
  rmsLevel: number;
  errorMessage: string | null;
  onStopAndSearch: () => void;
  onRetry: () => void;
  onSwitchLanguage: () => void;
  onCancel: () => void;
}

export const SearchVoiceOverlay: React.FC<SearchVoiceOverlayProps> = ({
  visible,
  listeningState,
  language,
  partialTranscript,
  rmsLevel,
  errorMessage,
  onStopAndSearch,
  onRetry,
  onSwitchLanguage,
  onCancel,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const orbScale = useSharedValue(1);

  useEffect(() => {
    if (!visible || listeningState !== 'listening') {
      orbScale.value = withTiming(1, { duration: 150 });
      return;
    }
    const normalized = Math.max(0, Math.min(1, (rmsLevel + 2) / 12));
    orbScale.value = withSpring(1 + normalized * 0.35, {
      damping: 12,
      stiffness: 180,
      mass: 0.6,
    });
  }, [visible, listeningState, rmsLevel, orbScale]);

  const pulseAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: orbScale.value }],
  }));

  if (!visible) return null;

  const isError = listeningState === 'error';
  const hasPartial = partialTranscript.trim().length > 0;
  const langLabel = language === 'en-US' ? 'ENGLISH (EN-US)' : 'ITALIANO (IT-IT)';
  const nextLangLabel = language === 'en-US' ? 'PASSA A IT' : 'PASSA A EN';
  const statusHeading =
    listeningState === 'starting'
      ? 'AVVIO MICROFONO...'
      : listeningState === 'processing'
        ? 'ELABORAZIONE VOCE...'
        : isError
          ? 'ASCOLTO NON RIUSCITO'
          : 'IN ASCOLTO... PARLA ORA';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <SpatialNavigationRoot isActive={visible}>
        <View style={styles.voiceModalBackdrop}>
          <View style={styles.voiceModalCard}>
            <View style={styles.voiceHeaderBadgeRow}>
              <TVBadge
                label="DETTATURA NATIVA"
                variant="primary"
                size="sm"
              />
              <TVBadge
                label={langLabel}
                variant="default"
                size="sm"
                icon={<Globe size={11} weight="bold" color={theme.colors.textSecondary} />}
              />
            </View>

            <View style={styles.voiceOrbWrapper}>
              <Animated.View style={[styles.voiceOrbPulseRing, pulseAnimatedStyle]} />
              <View style={styles.voiceOrbCore}>
                <Microphone size={28} weight="fill" color={theme.colors.textOnPrimary} />
              </View>
            </View>

            <Text style={styles.voiceStatusTitle}>{statusHeading}</Text>

            <View style={styles.voiceTranscriptBox}>
              <Text
                numberOfLines={2}
                style={[
                  styles.voiceTranscriptText,
                  !hasPartial && styles.voiceTranscriptPlaceholder,
                ]}
              >
                {hasPartial
                  ? partialTranscript
                  : language === 'en-US'
                    ? 'PRONOUNCE AN ANIME TITLE...'
                    : "PRONUNCIA IL TITOLO DI UN ANIME..."}
              </Text>
            </View>

            {errorMessage ? (
              <Text style={styles.voiceErrorText}>{errorMessage}</Text>
            ) : null}

            <SpatialNavigationView direction="horizontal" style={styles.voiceActionsRow}>
              <TVButton
                label="ANNULLA"
                variant="secondary"
                size="sm"
                autoFocus={!isError}
                icon={<X size={14} weight="bold" color={theme.colors.text} />}
                onSelect={onCancel}
              />

              {isError ? (
                <>
                  <TVButton
                    label="RIPROVA"
                    variant="primary"
                    size="sm"
                    autoFocus={!hasPartial}
                    icon={
                      <ArrowCounterClockwise
                        size={14}
                        weight="bold"
                        color={theme.colors.textOnPrimary}
                      />
                    }
                    onSelect={onRetry}
                  />
                  {hasPartial && (
                    <TVButton
                      label="CERCA ORA"
                      variant="primary"
                      size="sm"
                      autoFocus
                      icon={
                        <MagnifyingGlass
                          size={14}
                          weight="bold"
                          color={theme.colors.textOnPrimary}
                        />
                      }
                      onSelect={onStopAndSearch}
                    />
                  )}
                </>
              ) : (
                <TVButton
                  label={hasPartial ? 'CERCA ORA' : 'STOP'}
                  variant="primary"
                  size="sm"
                  icon={
                    <MagnifyingGlass
                      size={14}
                      weight="bold"
                      color={theme.colors.textOnPrimary}
                    />
                  }
                  onSelect={onStopAndSearch}
                />
              )}

              <TVButton
                label={nextLangLabel}
                variant="ghost"
                size="sm"
                icon={<Globe size={14} weight="bold" color={theme.colors.textSecondary} />}
                onSelect={onSwitchLanguage}
              />
            </SpatialNavigationView>
          </View>
        </View>
      </SpatialNavigationRoot>
    </Modal>
  );
};
