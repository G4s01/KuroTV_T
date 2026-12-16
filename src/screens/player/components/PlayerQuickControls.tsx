import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { LinearGradient } from 'expo-linear-gradient';
import { Gauge, CaretDown } from 'phosphor-react-native';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { TVFocusable } from '@/components';
import { styles } from '../player.styles';

export interface PlayerQuickControlsProps {
  visible: boolean;
  playbackRate?: number;
  onClose: () => void;
  onSelectPlaybackRate?: (rate: number) => void;
}

export const playbackRates = [0.75, 1.0, 1.25, 1.5, 2.0] as const;

export const PlayerQuickControls: React.FC<PlayerQuickControlsProps> = ({
  visible,
  playbackRate = 1.0,
  onClose,
  onSelectPlaybackRate,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  if (!visible) return null;

  return (
    <View style={styles.quickControlsOverlay}>
      <LinearGradient
        colors={[
          theme.colors.scrimStrong,
          theme.colors.scrimMid,
          'transparent',
        ]}
        style={styles.quickControlsInner}
      >
        <View style={styles.quickControlsHeader}>
          <View style={styles.drawerTitleRow}>
            <Gauge size={20} color={theme.colors.primary} weight="bold" />
            <Text style={styles.drawerTitle}>VELOCITÀ RIPRODUZIONE</Text>
          </View>

          {/* Indicatore visivo per far capire chiaramente che premendo GIÙ si richiude l'overlay */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Chiudi controlli rapidi"
            onPress={onClose}
            style={styles.quickCloseHint}
          >
            <CaretDown size={14} weight="bold" color={theme.colors.primary} />
            <Text style={styles.quickCloseHintText}>PREMI GIÙ PER CHIUDERE</Text>
          </Pressable>
        </View>

        <View style={styles.quickControlsBody}>
          <SpatialNavigationView direction="horizontal" style={styles.quickRow}>
            {playbackRates.map((rate) => {
              const isSelected = playbackRate === rate;
              return (
                <TVFocusable
                  key={`playback-rate-${rate}`}
                  autoFocus={isSelected || (rate === 1.0 && !playbackRate)}
                  onSelect={() => onSelectPlaybackRate?.(rate)}
                  style={[
                    styles.quickRateBtn,
                    isSelected && styles.quickServerBtnActive,
                  ]}
                >
                  {({ isFocused }) => (
                    <View style={styles.actionInner}>
                      <Gauge
                        size={16}
                        color={
                          isSelected
                            ? theme.colors.primary
                            : isFocused
                              ? theme.colors.text
                              : theme.colors.textSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.quickBtnText,
                          isSelected && styles.quickServerTextActive,
                          isFocused && styles.textFocused,
                        ]}
                      >
                        {rate.toFixed(2)}x
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              );
            })}
          </SpatialNavigationView>
        </View>
      </LinearGradient>
      <Pressable
        accessibilityLabel="Chiudi controlli rapidi"
        onPress={onClose}
        style={styles.overlayDismissArea}
      />
    </View>
  );
};
