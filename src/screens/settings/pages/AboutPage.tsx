import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { useUnistyles, UnistylesRuntime } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { TVConfirmModal, UpdateModal } from '@/components';
import {
  AppStorage,
  DEFAULT_SETTINGS,
  UpdaterService,
  UpdateStore,
  usePendingUpdate,
  scraperConfig,
  type DownloadProgress,
  type UpdateManifest,
} from '@/services';
import {
  PIKACHU_DARK_COLORS,
  PIKACHU_LIGHT_COLORS,
  resetThemeToDefaults,
} from '@/theme';
import {
  SettingsSubPageShell,
  StorageSection,
  UpdaterSection,
  useSettingsFeedback,
  type InlineUpdateState,
} from '../components';
import { styles } from '../settings.styles';

const CONFIRM_ABOUT_COPY = {
  clearCache: {
    title: 'Svuotare la cache?',
    message:
      'I dati temporanei delle pagine home, metadati episodi e risoluzioni scraper verranno rimossi.',
    confirmLabel: 'Svuota Cache',
    confirmVariant: 'primary' as const,
  },
  resetAppData: {
    title: 'Ripristinare tutti i dati?',
    message:
      'Attenzione: preferiti, cronologia, tema personalizzato e tutte le impostazioni verranno azzerati.',
    confirmLabel: 'Ripristina Tutto',
    confirmVariant: 'danger' as const,
  },
} as const;

export const AboutSettingsScreen: React.FC = () => {
  const router = useRouter();
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const [settings, setSettings] = useState(() => AppStorage.getSettings());
  const { update: pendingUpdate } = usePendingUpdate();

  const [otaState, setOtaState] = useState<InlineUpdateState>(() =>
    pendingUpdate?.isUpdateAvailable && pendingUpdate?.manifest
      ? 'available'
      : 'idle',
  );
  const [updateStatus, setUpdateStatus] = useState<string>('');
  const [availableUpdate, setAvailableUpdate] = useState<UpdateManifest | null>(
    null,
  );
  const [otaError, setOtaError] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] =
    useState<DownloadProgress | null>(null);
  const [downloadedApkUri, setDownloadedApkUri] = useState<string | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState<boolean>(false);
  const [pendingConfirmAction, setPendingConfirmAction] = useState<
    'clearCache' | 'resetAppData' | null
  >(null);

  const { feedbackMessage, showFeedback } = useSettingsFeedback(2500);

  useEffect(() => {
    return AppStorage.addStorageListener((updated) => {
      setSettings(updated);
    });
  }, []);

  const effectiveAvailableUpdate =
    availableUpdate ??
    (pendingUpdate?.isUpdateAvailable && pendingUpdate?.manifest
      ? pendingUpdate.manifest
      : null);
  const effectiveOtaState: InlineUpdateState =
    (otaState === 'idle' || otaState === 'error') && effectiveAvailableUpdate
      ? 'available'
      : otaState;

  const isPikachuActive =
    settings.themeFamily === 'pikachu' ||
    theme.colors.primary === PIKACHU_DARK_COLORS.primary ||
    theme.colors.primary === PIKACHU_LIGHT_COLORS.primary;

  const handleCheckUpdate = useCallback(async () => {
    setOtaState('checking');
    setOtaError(null);
    setDownloadedApkUri(null);
    setUpdateStatus('Ricerca aggiornamenti in corso...');

    try {
      const result = await UpdaterService.checkForUpdates();
      if (result.error) {
        setOtaState('error');
        setOtaError(result.error.toUpperCase());
        setUpdateStatus(`Errore verifica: ${result.error}`);
        return;
      }

      if (result.isUpdateAvailable && result.manifest) {
        UpdateStore.setPendingUpdate(result);
        UpdateStore.dismissModal();
        setAvailableUpdate(result.manifest);
        setOtaState('available');
        setUpdateStatus(
          `Nuova versione disponibile: v${result.manifest.version} (Build ${result.manifest.versionCode})`,
        );
      } else {
        UpdateStore.clearUpdate();
        setAvailableUpdate(null);
        setOtaState('up-to-date');
        setUpdateStatus(
          `KuroTV è aggiornato all’ultima versione (v${result.currentVersion})`,
        );
      }
    } catch (err: any) {
      const msg = (
        err?.message || 'IMPOSSIBILE VERIFICARE GLI AGGIORNAMENTI'
      ).toUpperCase();
      setOtaState('error');
      setOtaError(msg);
      setUpdateStatus(`Errore verifica: ${msg}`);
    }
  }, []);

  const handleStartDownload = useCallback(async () => {
    const manifest =
      effectiveAvailableUpdate || UpdateStore.getPendingUpdate()?.manifest;
    if (!manifest) {
      setOtaState('error');
      setOtaError('MANIFEST DI AGGIORNAMENTO NON DISPONIBILE');
      return;
    }

    setOtaState('downloading');
    setDownloadProgress(null);
    setOtaError(null);

    try {
      const apkUri = await UpdaterService.downloadApk(manifest, (progress) => {
        setDownloadProgress(progress);
      });
      setDownloadedApkUri(apkUri);
      setOtaState('downloaded');
      UpdateStore.clearUpdate();
    } catch (err: any) {
      setOtaState('error');
      setOtaError((err?.message || 'DOWNLOAD INTERROTTO').toUpperCase());
    }
  }, [effectiveAvailableUpdate]);

  const handleInstallApk = useCallback(() => {
    if (!downloadedApkUri) return;
    UpdateStore.clearUpdate();
    UpdaterService.installApk(downloadedApkUri);
  }, [downloadedApkUri]);

  const handleConfirmPendingAction = () => {
    const action = pendingConfirmAction;
    setPendingConfirmAction(null);
    if (action === 'clearCache') {
      AppStorage.clearCache();
      showFeedback('Cache dell’applicazione svuotata con successo.');
    } else if (action === 'resetAppData') {
      AppStorage.clearAll();
      scraperConfig.setTld(DEFAULT_SETTINGS.tld);
      setSettings(AppStorage.getSettings());
      resetThemeToDefaults('oled');
      UnistylesRuntime.setTheme('oled');
      showFeedback("Dati e impostazioni dell'app ripristinati.");
    }
  };

  const handleBack = () => {
    if (pendingConfirmAction) {
      setPendingConfirmAction(null);
      return;
    }
    if (showUpdateModal) {
      setShowUpdateModal(false);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings' as any);
    }
  };

  const activeConfirmCopy = pendingConfirmAction
    ? CONFIRM_ABOUT_COPY[pendingConfirmAction]
    : null;

  return (
    <SettingsSubPageShell
      title="APPLICAZIONE"
      subtitle="VERSIONE APP, SPECIFICHE HARDWARE, CHANGELOG, ARCHIVIO E UPDATER OTA"
      onBack={handleBack}
      feedbackMessage={feedbackMessage}
    >
      <UpdaterSection
        key="updater"
        autoFocus
        updateStatus={updateStatus}
        checkingUpdate={effectiveOtaState === 'checking'}
        onCheckUpdate={handleCheckUpdate}
        availableUpdate={effectiveAvailableUpdate}
        onApplyUpdate={() => setShowUpdateModal(true)}
        otaState={effectiveOtaState}
        otaError={otaError}
        downloadProgress={downloadProgress}
        onStartDownload={handleStartDownload}
        onInstallApk={handleInstallApk}
      />

      <SpatialNavigationView direction="vertical" style={styles.cardSection}>
        <StorageSection
          key="storage"
          onClearCache={() => setPendingConfirmAction('clearCache')}
          onResetAppData={() => setPendingConfirmAction('resetAppData')}
          isPikachuActive={isPikachuActive}
        />
      </SpatialNavigationView>

      <UpdateModal
        visible={showUpdateModal}
        manifest={effectiveAvailableUpdate}
        onClose={() => setShowUpdateModal(false)}
      />

      <TVConfirmModal
        visible={pendingConfirmAction !== null}
        title={activeConfirmCopy?.title ?? ''}
        message={activeConfirmCopy?.message ?? ''}
        confirmLabel={activeConfirmCopy?.confirmLabel}
        cancelLabel="Annulla"
        confirmVariant={activeConfirmCopy?.confirmVariant ?? 'danger'}
        onConfirm={handleConfirmPendingAction}
        onCancel={() => setPendingConfirmAction(null)}
      />
    </SettingsSubPageShell>
  );
};
