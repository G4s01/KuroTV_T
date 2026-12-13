import React from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { FastForward, Play, X, Sparkle } from 'phosphor-react-native';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { TVFocusable } from '@/components';
import type { Episode } from '@/types';
import { formatTime } from '../helpers';
import { styles } from '../player.styles';

export interface PlayerEndingModalProps {
  showSmartEndingBanner: boolean;
  autoCountdown: number | null;
  nextEpisode: Episode | null;
  displayRemaining: number;
  onPlayNextEpisode: (episode: Episode) => void;
  onDismissBanner: () => void;
  onCancelCountdown: () => void;
}

export const PlayerEndingModal: React.FC<PlayerEndingModalProps> = ({
  showSmartEndingBanner,
  autoCountdown,
  nextEpisode,
  displayRemaining,
  onPlayNextEpisode,
  onDismissBanner,
  onCancelCountdown,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  return (
    <>
      {/* Smart Anime Ending Notification Banner (Non-intrusive) */}
      {showSmartEndingBanner && nextEpisode && (
        <View style={styles.smartEndingBanner}>
          <View style={styles.endingBannerHeader}>
            <FastForward size={20} color={theme.colors.primary} weight="duotone" />
            <View style={styles.endingBannerTexts}>
              <Text style={styles.endingBannerTitle}>Prossimo Episodio: Ep. {nextEpisode.number}</Text>
              <Text style={styles.endingBannerSubtitle}>
                Sigla di chiusura in riproduzione ({formatTime(displayRemaining)} rimanenti)
              </Text>
            </View>
          </View>

          <SpatialNavigationView direction="horizontal" style={styles.endingBannerActions}>
            <TVFocusable
              autoFocus
              onSelect={() => onPlayNextEpisode(nextEpisode)}
              style={styles.endingPlayNextBtn}
            >
              {({ isFocused }) => (
                <View style={styles.actionInner}>
                  <Play
                    size={16}
                    color={isFocused ? theme.colors.text : theme.colors.textOnPrimary}
                    weight="fill"
                  />
                  <Text style={[styles.endingPlayNextText, isFocused && styles.textFocused]}>
                    Riproduci Ora
                  </Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={onDismissBanner}
              style={styles.endingDismissBtn}
            >
              {({ isFocused }) => (
                <View style={styles.actionInner}>
                  <X size={16} color={isFocused ? theme.colors.text : theme.colors.textSecondary} />
                  <Text style={[styles.endingDismissText, isFocused && styles.textFocused]}>
                    Rimani qui (Post-credits)
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </View>
      )}

      {/* Video End 10-Second Auto Countdown */}
      {autoCountdown !== null && nextEpisode && (
        <View style={styles.countdownModal}>
          <Sparkle size={36} color={theme.colors.primary} weight="duotone" />
          <Text style={styles.countdownTitle}>Episodio Completato</Text>
          <Text style={styles.countdownSubtitle}>
            Prossimo episodio (Ep. {nextEpisode.number}) tra {autoCountdown} secondi...
          </Text>

          <SpatialNavigationView direction="horizontal" style={styles.countdownActions}>
            <TVFocusable
              autoFocus
              onSelect={() => onPlayNextEpisode(nextEpisode)}
              style={styles.countdownPrimaryBtn}
            >
              {({ isFocused }) => (
                <View style={styles.actionInner}>
                  <Play
                    size={16}
                    color={isFocused ? theme.colors.text : theme.colors.textOnPrimary}
                    weight="fill"
                  />
                  <Text style={[styles.countdownPrimaryBtnText, isFocused && styles.textFocused]}>
                    Riproduci Subito
                  </Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={onCancelCountdown}
              style={styles.countdownSecondaryBtn}
            >
              {({ isFocused }) => (
                <View style={styles.actionInner}>
                  <X size={16} color={isFocused ? theme.colors.text : theme.colors.textSecondary} />
                  <Text style={[styles.countdownBtnText, isFocused && styles.textFocused]}>
                    Annulla
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </View>
      )}
    </>
  );
};

