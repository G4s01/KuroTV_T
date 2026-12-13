import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { BookmarkSimple, ListBullets } from 'phosphor-react-native';
import { TVFocusable, TVBadge } from '@/components';
import {
  AppStorage,
  MalAuthService,
  MalSyncService,
  addMalDataListener,
  addMalSettingsListener,
  getMalSettings,
  type MalAuthStatus,
  type MalSettings,
} from '@/services';
import { styles } from '../settings.styles';

export interface MalSyncSummaryCardProps {
  onOpenMalSettings?: () => void;
}

export const MalSyncSummaryCard: React.FC<MalSyncSummaryCardProps> = React.memo(
  function MalSyncSummaryCard({ onOpenMalSettings }) {
    const { theme, rt } = useUnistyles();
    void rt.themeName;
    const router = useRouter();

    const [authStatus, setAuthStatus] = useState<MalAuthStatus>(() =>
      MalAuthService.getStatus(),
    );
    const [malSettings, setMalSettings] = useState<MalSettings>(() =>
      getMalSettings(),
    );
    const [pendingCount, setPendingCount] = useState<number>(() =>
      MalSyncService.getPendingUpdatesCount(),
    );

    useEffect(() => {
      const refresh = () => {
        setAuthStatus(MalAuthService.getStatus());
        setMalSettings(getMalSettings());
        setPendingCount(MalSyncService.getPendingUpdatesCount());
      };
      refresh();
      const unsubData = addMalDataListener(refresh);
      const unsubSettings = addMalSettingsListener(setMalSettings);
      const unsubStorage = AppStorage.addStorageListener(refresh);
      return () => {
        unsubData();
        unsubSettings();
        unsubStorage();
      };
    }, []);

    const handleOpenMal = () => {
      if (onOpenMalSettings) {
        onOpenMalSettings();
      } else {
        router.push('/settings/mal' as any);
      }
    };

    const autoSyncLabel =
      malSettings.autoSyncMode === 'episodes'
        ? malSettings.watchingThresholdEnabled
          ? `EPISODI (EP. ${malSettings.watchingThresholdEpisodes}+)`
          : 'EPISODI'
        : malSettings.autoSyncMode === 'completed_only'
          ? 'SOLO FINITI'
          : 'OFF';

    return (
      <SpatialNavigationView direction="vertical" style={styles.cardSection}>
        <View style={styles.syncSummaryHeaderRow}>
          <View style={styles.syncSummaryTitleRow}>
            <BookmarkSimple
              size={20}
              color={theme.colors.primary}
              weight="duotone"
            />
            <Text style={styles.sectionTitle}>MYANIMELIST</Text>
          </View>
          <TVBadge
            size="sm"
            variant={authStatus.isConnected ? 'success' : 'subtle'}
            label={authStatus.isConnected ? 'EREDITATO' : 'NON ATTIVO'}
          />
        </View>

        {authStatus.isConnected ? (
          <View style={styles.kuroSyncInfoGrid}>
            <View style={styles.kuroSyncInfoCell}>
              <Text style={styles.kuroSyncInfoLabel}>ACCOUNT</Text>
              <Text
                style={[styles.kuroSyncInfoValue, styles.kuroSyncInfoValueAccent]}
                numberOfLines={1}
              >
                @{authStatus.username || 'UTENTE'}
              </Text>
            </View>

            <View style={styles.kuroSyncInfoCell}>
              <Text style={styles.kuroSyncInfoLabel}>PROFILO</Text>
              <Text style={styles.kuroSyncInfoValue} numberOfLines={1}>
                {authStatus.isKuroSyncLinked
                  ? `${(authStatus.kuroSyncProfileName || 'PRINCIPALE').toUpperCase()} (KUROSYNC)`
                  : 'LOCALE'}
              </Text>
            </View>

            <View style={styles.kuroSyncInfoCell}>
              <Text style={styles.kuroSyncInfoLabel}>AUTO-SYNC PLAYER</Text>
              <Text style={styles.kuroSyncInfoValue} numberOfLines={1}>
                {autoSyncLabel}
              </Text>
            </View>

            <View style={styles.kuroSyncInfoCell}>
              <Text style={styles.kuroSyncInfoLabel}>AUDIO ANIMEWORLD</Text>
              <Text style={styles.kuroSyncInfoValue} numberOfLines={1}>
                {malSettings.audioPreference.toUpperCase()}
              </Text>
            </View>

            {pendingCount > 0 ? (
              <View style={styles.kuroSyncInfoCell}>
                <Text style={styles.kuroSyncInfoLabel}>CODA OFFLINE</Text>
                <Text
                  style={[styles.kuroSyncInfoValue, styles.malPendingAccent]}
                  numberOfLines={1}
                >
                  {pendingCount} IN ATTESA
                </Text>
              </View>
            ) : null}
          </View>
        ) : (
          <Text style={styles.kuroSyncDesc}>
            {authStatus.isKuroSyncLinked
              ? `COLLEGAMENTO MYANIMELIST LEGATO AL PROFILO ${(authStatus.kuroSyncProfileName || 'PRINCIPALE').toUpperCase()} DI KUROSYNC. COLLEGA MAL DA KUROTV MOBILE PER EREDITARNE LA SESSIONE.`
              : 'COLLEGA PRIMA UN PROFILO KUROSYNC PER EREDITARE AUTOMATICAMENTE LA SESSIONE MYANIMELIST E CONFIGURARE L\'AUTO-SYNC.'}
          </Text>
        )}

        <SpatialNavigationView
          direction="horizontal"
          style={styles.kuroSyncActionsRow}
        >
          <TVFocusable
            onSelect={handleOpenMal}
            style={styles.kuroSyncButtonFocusable}
            focusedStyle={styles.noOuterBorderFocused}
            accessibilityLabel="APRI IMPOSTAZIONI MYANIMELIST"
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.kuroSyncButtonInnerPrimary,
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                <ListBullets
                  size={16}
                  weight="bold"
                  color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                />
                <Text
                  style={[
                    styles.kuroSyncButtonTextPrimary,
                    isFocused && styles.textFocused,
                  ]}
                >
                  {authStatus.isConnected
                    ? 'APRI IMPOSTAZIONI MAL'
                    : 'CONFIGURA MYANIMELIST'}
                </Text>
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      </SpatialNavigationView>
    );
  },
);
