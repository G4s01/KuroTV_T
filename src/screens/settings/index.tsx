import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import {
  Palette,
  FastForward,
  CloudCheck,
  BookmarkSimple,
  Globe,
  ClockCounterClockwise,
  Info,
  SignIn,
  Users,
  QrCode,
  ArrowCircleUp,
  CaretRight,
} from 'phosphor-react-native';
import { TVScreen, TVFocusable, ScreenHeader, TVMouseScrollArea } from '@/components';
import {
  SettingsCategoryRow,
  TvPairingModal,
  SyncMasterLoginModal,
  SyncProfileSwitcherModal,
  useSettingsFeedback,
} from './components';
import { styles } from './settings.styles';
import {
  AppStorage,
  MalAuthService,
  SyncManager,
  UpdaterService,
  addMalDataListener,
  addMalSettingsListener,
  usePendingUpdate,
  type AniSkipSettings,
  type HistoryRetentionDays,
  type MalAuthStatus,
  type SyncStatus,
} from '@/services';

export * from './pages';

type HubQuickModal = 'pairing' | 'login' | 'profiles' | null;

function formatRetentionPreview(days: HistoryRetentionDays): string {
  if (days === -1) return 'OFF';
  if (days === 0) return 'ILLIMITATA';
  return `${days}GG`;
}

function resolveSourceDomainLabel(
  tld: string,
  customDomain?: string,
): string {
  if (customDomain) {
    try {
      const normalized = customDomain.startsWith('http')
        ? customDomain
        : `https://${customDomain}`;
      return new URL(normalized).hostname;
    } catch {
      return customDomain;
    }
  }
  return `animeworld.${tld || 'so'}`;
}

export const SettingsScreen: React.FC = () => {
  const router = useRouter();
  const { rt, theme } = useUnistyles();
  const currentTheme = rt.themeName;

  const [settings, setSettings] = useState(() => AppStorage.getSettings());
  const [aniSkipSettings, setAniSkipSettings] = useState<AniSkipSettings>(() =>
    AppStorage.getAniSkipSettings(),
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    SyncManager.getStatus(),
  );
  const [malStatus, setMalStatus] = useState<MalAuthStatus>(() =>
    MalAuthService.getStatus(),
  );
  const [quickModal, setQuickModal] = useState<HubQuickModal>(null);
  const { update: pendingUpdate } = usePendingUpdate();
  const { feedbackMessage, showFeedback } = useSettingsFeedback(2500);

  const refreshHubSnapshot = useCallback(() => {
    setSettings(AppStorage.getSettings());
    setAniSkipSettings(AppStorage.getAniSkipSettings());
    setSyncStatus(SyncManager.getStatus());
    setMalStatus(MalAuthService.getStatus());
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshHubSnapshot();
    }, [refreshHubSnapshot]),
  );

  useEffect(() => {
    const unsubStorage = AppStorage.addStorageListener((updated) => {
      setSettings(updated);
      setAniSkipSettings(AppStorage.getAniSkipSettings());
      setMalStatus(MalAuthService.getStatus());
    });
    const unsubSync = SyncManager.addSyncListener(setSyncStatus);
    const unsubMalData = addMalDataListener(() => {
      setMalStatus(MalAuthService.getStatus());
    });
    const unsubMalSettings = addMalSettingsListener(() => {
      setMalStatus(MalAuthService.getStatus());
    });

    return () => {
      unsubStorage();
      unsubSync();
      unsubMalData();
      unsubMalSettings();
    };
  }, []);

  const handleBack = () => {
    if (quickModal) {
      setQuickModal(null);
      return;
    }
    router.replace('/');
  };

  // Dynamic live preview strings for Hub category rows
  const themeFamily =
    settings.themeFamily || (currentTheme === 'custom' ? 'custom' : 'default');
  const appearanceSubtitle = (() => {
    if (themeFamily === 'custom' || currentTheme === 'custom') {
      return 'PERSONALIZZATO • 6 RUOLI COLORE';
    }
    if (themeFamily === 'pikachu') {
      const mode = (settings.pikachuMode || 'dark') === 'light' ? 'CHIARO' : 'SCURO';
      return `PIKACHU • ${mode}`;
    }
    if (themeFamily === 'orchid') {
      const mode = (settings.orchidMode || 'dark') === 'light' ? 'ICY' : 'SCURO';
      return `ORCHIDEA • ${mode}`;
    }
    if (themeFamily === 'rainbow') {
      const mode = (settings.rainbowMode || 'dark') === 'light' ? 'CHIARO' : 'SCURO';
      return `RAINBOW • ${mode}`;
    }
    const baseMode =
      currentTheme === 'light' || settings.themeMode === 'light'
        ? 'PURE WHITE • CHIARO'
        : 'OLED BLACK • SCURO';
    return baseMode;
  })();

  const aniSkipDur = aniSkipSettings.buttonDuration ?? 10;
  const aniSkipLabel =
    aniSkipSettings.mode === 'auto'
      ? 'ANISKIP AUTOMATICO'
      : aniSkipSettings.mode === 'manual'
        ? `ANISKIP MANUALE (${aniSkipDur === 0 ? 'INTERA' : `${aniSkipDur}S`})`
        : 'ANISKIP DISATTIVATO';
  const playbackSubtitle = `${aniSkipLabel} • AUTOPLAY ${settings.autoplayNext ? 'ON' : 'OFF'}`;

  const syncSubtitle = syncStatus.isConnected
    ? `CONNESSO • ${(syncStatus.profileName || 'PRINCIPALE').toUpperCase()}`
    : 'NON CONNESSO';

  const malSubtitle = malStatus.isConnected
    ? `CONNESSO • @${(malStatus.username || 'UTENTE').toUpperCase()}${
        malStatus.isKuroSyncLinked
          ? ` • ${(malStatus.kuroSyncProfileName || 'KUROSYNC').toUpperCase()}`
          : ''
      }`
    : malStatus.isKuroSyncLinked
      ? `NON CONNESSO • ${(malStatus.kuroSyncProfileName || 'PRINCIPALE').toUpperCase()}`
      : 'NON CONNESSO • VIA KUROSYNC';

  const sourceDomain = resolveSourceDomainLabel(
    settings.tld,
    settings.customDomain,
  );
  const sourceSubtitle = `${sourceDomain.toUpperCase()} • CONNESSO`;

  const watchRetention = settings.historyRetentionDays ?? 90;
  const searchRetention = settings.searchHistoryRetentionDays ?? 90;
  const historySubtitle = `VISIONE: ${formatRetentionPreview(watchRetention)} • RICERCHE: ${formatRetentionPreview(searchRetention)}`;

  const currentVersion = UpdaterService.getCurrentVersion();
  const currentVersionCode = UpdaterService.getCurrentVersionCode();
  const hasUpdateFound = Boolean(
    pendingUpdate?.isUpdateAvailable && pendingUpdate?.manifest,
  );
  const aboutSubtitle = `V${currentVersion} (BUILD ${currentVersionCode}) • ${
    hasUpdateFound ? 'AGGIORNAMENTO DISPONIBILE' : 'AGGIORNATA'
  }`;

  const profileInitial =
    (syncStatus.profileName || 'K').trim().charAt(0).toUpperCase() || 'K';

  const openQuickAccountModal = () => {
    setQuickModal(syncStatus.isConnected ? 'profiles' : 'pairing');
  };

  return (
    <TVScreen withSidebar onBack={handleBack}>
      {feedbackMessage ? (
        <View pointerEvents="none" style={styles.feedbackBanner}>
          <Text style={styles.feedbackText}>{feedbackMessage}</Text>
        </View>
      ) : null}

      <TVMouseScrollArea fillContainer>
        {(scrollRef) => (
      <SpatialNavigationScrollView
        ref={scrollRef as any}
        offsetFromStart={120}
        contentContainerStyle={styles.content}
      >
        <ScreenHeader size="hero" title="Impostazioni" />

        <SpatialNavigationView
          direction="vertical"
          style={styles.sectionsContainer}
        >
          {/* ================================================================= */}
          {/* 1. HERO CARD: KUROSYNC & PROFILO ATTIVO                            */}
          {/* ================================================================= */}
          <View
            style={[
              styles.hubHeroWrapper,
              syncStatus.isConnected && styles.hubHeroWrapperConnected,
            ]}
          >
            <SpatialNavigationView
              key="hub-hero-card"
              direction="vertical"
              style={styles.groupSubSection}
            >
            <SpatialNavigationView
              direction="horizontal"
              style={styles.hubHeroTopRow}
            >
              {/* Avatar Profilo / Accesso rapido */}
              <TVFocusable
                onSelect={openQuickAccountModal}
                style={styles.hubHeroAvatarFocusable}
                focusedStyle={styles.noOuterBorderFocused}
                accessibilityLabel="CAMBIA PROFILO O ACCEDI"
              >
                {({ isFocused: avatarFocused }) => (
                  <View
                    style={[
                      styles.hubHeroAvatarInner,
                      syncStatus.isConnected &&
                        styles.hubHeroAvatarInnerConnected,
                      avatarFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    {syncStatus.isConnected ? (
                      <Text style={styles.hubHeroAvatarText}>
                        {profileInitial}
                      </Text>
                    ) : (
                      <SignIn
                        size={22}
                        weight="bold"
                        color={
                          avatarFocused
                            ? theme.colors.focusRing
                            : theme.colors.textMuted
                        }
                      />
                    )}
                  </View>
                )}
              </TVFocusable>

              {/* Info Profilo & Stato -> Apre sotto-pagina SINCRONIA */}
              <TVFocusable
                autoFocus
                focusScale={1.02}
                onSelect={() => router.push('/settings/sync' as any)}
                style={styles.hubHeroMainFocusable}
                focusedStyle={styles.noOuterBorderFocused}
                accessibilityLabel={`KUROSYNC: ${
                  syncStatus.isConnected
                    ? `CONNESSO COME ${syncStatus.profileName}`
                    : 'NON CONNESSO'
                }`}
              >
                {({ isFocused: mainFocused }) => (
                  <View
                    style={[
                      styles.hubHeroMainInner,
                      mainFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <View style={styles.hubHeroInfo}>
                      <View style={styles.hubHeroTitleRow}>
                        <Text
                          style={styles.hubHeroProfileName}
                          numberOfLines={1}
                        >
                          {syncStatus.isConnected
                            ? (syncStatus.profileName || 'PRINCIPALE').toUpperCase()
                            : 'KUROSYNC'}
                        </Text>
                      </View>

                      <View style={styles.hubHeroStatusRow}>
                        {syncStatus.isSyncing ? (
                          <ActivityIndicator
                            size="small"
                            color={theme.colors.primary}
                          />
                        ) : (
                          <View
                            style={[
                              styles.hubHeroStatusDot,
                              {
                                backgroundColor: syncStatus.isConnected
                                  ? theme.colors.success
                                  : theme.colors.textMuted,
                              },
                            ]}
                          />
                        )}
                        <Text
                          style={[
                            styles.hubHeroStatusText,
                            {
                              color: syncStatus.isConnected
                                ? theme.colors.success
                                : theme.colors.textMuted,
                            },
                          ]}
                        >
                          {syncStatus.isSyncing
                            ? 'SINCRONIZZAZIONE...'
                            : syncStatus.isConnected
                              ? 'SINCRONIZZATO'
                              : 'OFFLINE'}
                        </Text>
                      </View>
                    </View>

                    <CaretRight
                      size={18}
                      weight="bold"
                      color={
                        mainFocused
                          ? theme.colors.focusRing
                          : theme.colors.textMuted
                      }
                    />
                  </View>
                )}
              </TVFocusable>

              {/* Pulsante Azione Rapida (CAMBIA / ACCEDI) */}
              <TVFocusable
                onSelect={openQuickAccountModal}
                style={styles.hubHeroActionFocusable}
                focusedStyle={styles.noOuterBorderFocused}
                accessibilityLabel={
                  syncStatus.isConnected ? 'CAMBIA PROFILO' : 'ACCEDI A KUROSYNC'
                }
              >
                {({ isFocused: actionFocused }) => (
                  <View
                    style={[
                      styles.hubHeroActionInner,
                      !syncStatus.isConnected &&
                        styles.hubHeroActionInnerPrimary,
                      actionFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    {syncStatus.isConnected ? (
                      <Users
                        size={15}
                        weight="bold"
                        color={
                          actionFocused
                            ? theme.colors.focusRing
                            : theme.colors.text
                        }
                      />
                    ) : (
                      <QrCode
                        size={15}
                        weight="bold"
                        color={
                          actionFocused
                            ? theme.colors.focusRing
                            : theme.colors.textOnPrimary
                        }
                      />
                    )}
                    <Text
                      style={[
                        styles.hubHeroActionText,
                        !syncStatus.isConnected &&
                          styles.hubHeroActionTextPrimary,
                        actionFocused && styles.textFocused,
                      ]}
                    >
                      {syncStatus.isConnected ? 'CAMBIA' : 'ACCEDI'}
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>

            {/* Banner Alert Aggiornamento (Condizionale) */}
            {hasUpdateFound && pendingUpdate?.manifest ? (
              <TVFocusable
                focusScale={1.02}
                onSelect={() => router.push('/settings/about' as any)}
                style={styles.hubHeroUpdateAlertFocusable}
                focusedStyle={styles.noOuterBorderFocused}
                accessibilityLabel={`NUOVO AGGIORNAMENTO DISPONIBILE V${pendingUpdate.manifest.version}`}
              >
                {({ isFocused: updateFocused }) => (
                  <View
                    style={[
                      styles.hubHeroUpdateAlertInner,
                      updateFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <ArrowCircleUp
                      size={18}
                      weight="fill"
                      color={
                        updateFocused
                          ? theme.colors.focusRing
                          : theme.colors.primary
                      }
                    />
                    <Text style={styles.hubHeroUpdateText} numberOfLines={1}>
                      NUOVO AGGIORNAMENTO DISPONIBILE: V
                      {pendingUpdate.manifest?.version}
                    </Text>
                    <CaretRight
                      size={15}
                      weight="bold"
                      color={
                        updateFocused
                          ? theme.colors.focusRing
                          : theme.colors.primary
                      }
                    />
                  </View>
                )}
              </TVFocusable>
            ) : null}
            </SpatialNavigationView>
          </View>

          {/* ================================================================= */}
          {/* 2. INTESTAZIONE & RIGHE CATEGORIA (HUB & SPOKE)                   */}
          {/* ================================================================= */}
          <View style={styles.hubSectionHeader}>
            <Text style={styles.hubSectionHeaderText}>
              CONFIGURAZIONI &amp; PREFERENZE
            </Text>
          </View>

          <SpatialNavigationView
            key="hub-categories-list"
            direction="vertical"
            style={styles.categoriesList}
          >
            {/* 1. Apparenza */}
            <SettingsCategoryRow
              key="cat-appearance"
              icon={Palette}
              title="APPARENZA"
              subtitle={appearanceSubtitle}
              onSelect={() => router.push('/settings/appearance' as any)}
            />

            {/* 2. Player */}
            <SettingsCategoryRow
              key="cat-playback"
              icon={FastForward}
              title="PLAYER"
              subtitle={playbackSubtitle}
              onSelect={() => router.push('/settings/playback' as any)}
            />

            {/* 3. Sincronia */}
            <SettingsCategoryRow
              key="cat-sync"
              icon={CloudCheck}
              title="SINCRONIA"
              subtitle={syncSubtitle}
              onSelect={() => router.push('/settings/sync' as any)}
            />

            {/* 4. MyAnimeList */}
            <SettingsCategoryRow
              key="cat-mal"
              icon={BookmarkSimple}
              title="MYANIMELIST"
              subtitle={malSubtitle}
              onSelect={() => router.push('/settings/mal' as any)}
            />

            {/* 5. Sorgente */}
            <SettingsCategoryRow
              key="cat-source"
              icon={Globe}
              title="SORGENTE"
              subtitle={sourceSubtitle}
              onSelect={() => router.push('/settings/source' as any)}
            />

            {/* 6. Cronologia */}
            <SettingsCategoryRow
              key="cat-history"
              icon={ClockCounterClockwise}
              title="CRONOLOGIA"
              subtitle={historySubtitle}
              onSelect={() => router.push('/settings/history' as any)}
            />

            {/* 8. Applicazione */}
            <SettingsCategoryRow
              key="cat-about"
              icon={Info}
              title="APPLICAZIONE"
              subtitle={aboutSubtitle}
              badge={
                hasUpdateFound && pendingUpdate?.manifest
                  ? {
                      text: `V${pendingUpdate.manifest.version}`,
                      variant: 'primary',
                    }
                  : undefined
              }
              onSelect={() => router.push('/settings/about' as any)}
            />
          </SpatialNavigationView>
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
        )}
      </TVMouseScrollArea>

      {/* Modali Rapidi KuroSync da Hero Card */}
      <TvPairingModal
        visible={quickModal === 'pairing'}
        onClose={() => setQuickModal(null)}
        onSuccess={({ profileName }) => {
          showFeedback(`TV COLLEGATA AL PROFILO ${profileName.toUpperCase()}`);
          refreshHubSnapshot();
        }}
      />

      <SyncMasterLoginModal
        visible={quickModal === 'login'}
        onClose={() => setQuickModal(null)}
        onSuccess={(profile) => {
          showFeedback(`ACCESSO COMPLETATO: ${profile.name.toUpperCase()}`);
          refreshHubSnapshot();
        }}
      />

      <SyncProfileSwitcherModal
        visible={quickModal === 'profiles'}
        activeProfileId={syncStatus.profileId}
        onClose={() => setQuickModal(null)}
        onProfileSelected={(profile) => {
          showFeedback(`PROFILO ATTIVO: ${profile.name.toUpperCase()}`);
          refreshHubSnapshot();
        }}
        onProposeLogin={() => {
          setQuickModal('login');
        }}
      />
    </TVScreen>
  );
};
