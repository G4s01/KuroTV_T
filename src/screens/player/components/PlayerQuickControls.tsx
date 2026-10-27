import React from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { LinearGradient } from 'expo-linear-gradient';
import { Gauge, CaretDown } from 'phosphor-react-native';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { TVFocusable } from '@/components';
import type { Episode, VideoServer, DirectVideoQuality } from '@/types';
import { styles } from '../player.styles';

export interface AudioTrackItem {
  index: number;
  title?: string;
  language?: string;
}

export interface PlayerQuickControlsProps {
  visible: boolean;
  prevEpisode?: Episode | null;
  nextEpisode?: Episode | null;
  detailServers?: VideoServer[];
  activeServerId?: string;
  videoSource?: any;
  selectedQualityUrl?: string | null;
  audioTracks?: AudioTrackItem[];
  selectedAudioTrackIndex?: number | null;
  playbackRate?: number;
  onClose: () => void;
  onSwitchEpisode?: (ep: Episode) => void;
  onSelectServer?: (server: VideoServer) => void;
  onSelectQuality?: (quality: DirectVideoQuality) => void;
  onSelectAudioTrack?: (trackIndex: number) => void;
  onSelectPlaybackRate?: (rate: number) => void;
}

export const playbackRates = [0.75, 1.0, 1.25, 1.5, 2.0] as const;

export const PlayerQuickControls: React.FC<PlayerQuickControlsProps> = ({
  visible,
  playbackRate = 1.0,
  onSelectPlaybackRate,
}) => {
  const { theme } = useUnistyles();

  if (!visible) return null;

  return (
    <View style={styles.quickControlsOverlay}>
      <LinearGradient
        colors={[
          theme.colors.background,
          theme.colors.overlay,
          'transparent',
        ]}
        style={styles.quickControlsInner}
      >
        <View style={styles.quickControlsHeader}>
          <View style={styles.drawerTitleRow}>
            <Gauge size={24} color={theme.colors.primary} weight="bold" />
            <Text style={styles.drawerTitle}>VELOCITÀ RIPRODUZIONE</Text>
          </View>

          {/* Indicatore visivo per far capire chiaramente che premendo GIÙ si richiude l'overlay */}
          <View style={styles.quickCloseHint}>
            <CaretDown size={18} weight="bold" color={theme.colors.primary} />
            <Text style={styles.quickCloseHintText}>PREMI GIÙ PER CHIUDERE</Text>
          </View>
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
                    styles.quickQualityBtn,
                    isSelected && styles.quickServerBtnActive,
                  ]}
                >
                  {({ isFocused }) => (
                    <View style={styles.actionInner}>
                      <Gauge
                        size={18}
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
                        {rate}x {isSelected ? '(Attivo)' : ''}
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              );
            })}
          </SpatialNavigationView>
        </View>
      </LinearGradient>
    </View>
  );
};
