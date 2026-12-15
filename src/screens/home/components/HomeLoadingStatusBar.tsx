import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { ArrowsClockwise, Globe } from 'phosphor-react-native';
import { TVButton } from '@/components';
import { scraperConfig, type MirrorResolutionStatus } from '@/services';
import { styles } from '../home.styles';

export interface HomeLoadingStatusBarProps {
  autoFocusActions?: boolean;
  onRetry: () => void;
  onChangeSource: () => void;
  onFocusAction?: () => void;
}

/**
 * Live status bar shown at the top of the Home loading state.
 * Reports real-time mirror connection / hedged failover progress and offers
 * instant D-Pad actions to retry or switch the AnimeWorld mirror.
 */
export const HomeLoadingStatusBar: React.FC<HomeLoadingStatusBarProps> = React.memo(({
  autoFocusActions = false,
  onRetry,
  onChangeSource,
  onFocusAction,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const [mirrorStatus, setMirrorStatus] = useState<MirrorResolutionStatus>(() =>
    scraperConfig.getMirrorStatus(),
  );

  useEffect(() => {
    return scraperConfig.subscribeMirrorStatus(setMirrorStatus);
  }, []);

  const isHedgingOrFailover =
    mirrorStatus.phase === 'hedging' || mirrorStatus.phase === 'failover';

  return (
    <View style={styles.loadingStatusBar}>
      <View style={styles.loadingStatusInfo}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
        <View style={styles.loadingStatusTexts}>
          <Text numberOfLines={1} style={styles.loadingText}>
            {mirrorStatus.message || 'CARICAMENTO CATALOGO ANIMEWORLD...'}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.loadingSubtext,
              isHedgingOrFailover && styles.loadingSubtextHighlight,
            ]}
          >
            {isHedgingOrFailover
              ? `RICERCA MIRROR VELOCE (${mirrorStatus.triedTlds.map((t) => `.${t.toUpperCase()}`).join(' / ')})`
              : `SORGENTE ATTIVA: ${mirrorStatus.activeHost}`}
          </Text>
        </View>
      </View>

      <SpatialNavigationView
        direction="horizontal"
        style={styles.loadingStatusActions}
      >
        <TVButton
          size="sm"
          variant="secondary"
          autoFocus={autoFocusActions}
          onSelect={onRetry}
          onFocus={onFocusAction}
        >
          {({ isFocused }) => (
            <>
              <ArrowsClockwise
                size={14}
                weight="bold"
                color={isFocused ? theme.colors.text : theme.colors.primary}
              />
              <Text
                style={[
                  styles.loadingActionText,
                  isFocused && styles.loadingActionTextFocused,
                ]}
              >
                RIPROVA
              </Text>
            </>
          )}
        </TVButton>

        <TVButton
          size="sm"
          variant="ghost"
          onSelect={onChangeSource}
          onFocus={onFocusAction}
        >
          {({ isFocused }) => (
            <>
              <Globe
                size={14}
                weight="bold"
                color={isFocused ? theme.colors.text : theme.colors.textSecondary}
              />
              <Text
                style={[
                  styles.loadingActionText,
                  isFocused && styles.loadingActionTextFocused,
                ]}
              >
                SORGENTE
              </Text>
            </>
          )}
        </TVButton>
      </SpatialNavigationView>
    </View>
  );
});

HomeLoadingStatusBar.displayName = 'HomeLoadingStatusBar';
