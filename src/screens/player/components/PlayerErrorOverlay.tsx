import React from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { TelevisionSimple, ArrowClockwise, Sliders, ArrowLeft } from 'phosphor-react-native';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { TVFocusable } from '@/components';
import type { VideoServer } from '@/types';
import { styles } from '../player.styles';

export interface PlayerErrorOverlayProps {
  hasError: boolean;
  videoError: string | null;
  isSourceNotFound: boolean;
  detailServers: VideoServer[];
  activeServerId: string;
  onRetry: () => void;
  handleRetry?: () => void;
  onSelectServer: (server: VideoServer) => void;
  onBack: () => void;
}

export const PlayerErrorOverlay: React.FC<PlayerErrorOverlayProps> = ({
  hasError,
  videoError,
  isSourceNotFound,
  detailServers,
  activeServerId,
  onRetry,
  handleRetry: propHandleRetry,
  onSelectServer,
  onBack,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const handleRetry = onRetry || propHandleRetry;

  if (!hasError) return null;

  return (
    <SpatialNavigationView direction="vertical" style={styles.errorOverlay}>
      <TelevisionSimple size={44} color={theme.colors.error} weight="duotone" />
      <Text style={styles.errorTitle}>Errore Riproduzione Stream</Text>
      <Text style={styles.errorSubtitle}>
        {videoError ||
          (isSourceNotFound
            ? 'Nessun flusso video trovato per questo server. Prova a selezionare un server alternativo.'
            : 'Impossibile riprodurre l’episodio dal server corrente.')}
      </Text>

      <SpatialNavigationView direction="horizontal" style={styles.errorActionsRow}>
        <TVFocusable autoFocus onSelect={handleRetry} style={styles.overlayActionButton}>
          {({ isFocused }) => (
            <View style={styles.actionInner}>
              <ArrowClockwise size={16} color={isFocused ? theme.colors.focusRing : theme.colors.text} />
              <Text style={[styles.actionText, isFocused && styles.textFocused]}>Riprova</Text>
            </View>
          )}
        </TVFocusable>

        {detailServers.length > 1 && (
          <TVFocusable
            onSelect={() => {
              const otherServer = detailServers.find((s) => s.id !== activeServerId);
              if (otherServer) onSelectServer(otherServer);
            }}
            style={styles.overlayActionButton}
          >
            {({ isFocused }) => (
              <View style={styles.actionInner}>
                <Sliders size={16} color={isFocused ? theme.colors.focusRing : theme.colors.text} />
                <Text style={[styles.actionText, isFocused && styles.textFocused]}>
                  Prova Server Alternativo
                </Text>
              </View>
            )}
          </TVFocusable>
        )}

        <TVFocusable onSelect={onBack} style={styles.overlayActionButton}>
          {({ isFocused }) => (
            <View style={styles.actionInner}>
              <ArrowLeft size={16} color={isFocused ? theme.colors.focusRing : theme.colors.text} />
              <Text style={[styles.actionText, isFocused && styles.textFocused]}>Torna Indietro</Text>
            </View>
          )}
        </TVFocusable>
      </SpatialNavigationView>
    </SpatialNavigationView>
  );
};
