import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import { TVConfirmModal } from '@/components';
import { AppStorage, type HistoryRetentionDays } from '@/services';
import { PIKACHU_DARK_COLORS, PIKACHU_LIGHT_COLORS } from '@/theme';
import {
  RetentionSection,
  SettingsSubPageShell,
  useSettingsFeedback,
} from '../components';

const CONFIRM_HISTORY_COPY = {
  clearHistory: {
    title: 'Svuotare la cronologia visioni?',
    message:
      'Tutti gli episodi guardati e i progressi salvati in Continua a guardare verranno eliminati definitivamente.',
    confirmLabel: 'Svuota Visioni',
    confirmVariant: 'danger' as const,
  },
  clearSearchHistory: {
    title: 'Svuotare la cronologia ricerche?',
    message:
      'Tutte le ricerche recenti salvate nella schermata Cerca verranno eliminate definitivamente.',
    confirmLabel: 'Svuota Ricerche',
    confirmVariant: 'danger' as const,
  },
} as const;

export const HistorySettingsScreen: React.FC = () => {
  const router = useRouter();
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const [settings, setSettings] = useState(() => AppStorage.getSettings());
  const [pendingConfirmAction, setPendingConfirmAction] = useState<
    'clearHistory' | 'clearSearchHistory' | null
  >(null);
  const [historyNotice, setHistoryNotice] = useState<string | null>(null);
  const [searchHistoryNotice, setSearchHistoryNotice] = useState<string | null>(
    null,
  );
  const { feedbackMessage, showFeedback } = useSettingsFeedback(2500);

  useEffect(() => {
    return AppStorage.addStorageListener((updated) => {
      setSettings(updated);
    });
  }, []);

  const isPikachuActive =
    settings.themeFamily === 'pikachu' ||
    theme.colors.primary === PIKACHU_DARK_COLORS.primary ||
    theme.colors.primary === PIKACHU_LIGHT_COLORS.primary;

  const handleSelectRetention = (days: HistoryRetentionDays) => {
    AppStorage.setHistoryRetentionDays(days);
    setSettings((prev) => ({ ...prev, historyRetentionDays: days }));
    const msg =
      days === -1
        ? 'CRONOLOGIA DISATTIVATA (NASCOSTA DALLA BARRA)'
        : days === 0
          ? 'CRONOLOGIA SENZA SCADENZA (ATTIVA)'
          : `CONSERVAZIONE IMPOSTATA A ${days} GIORNI`;
    setHistoryNotice(msg);
    showFeedback(msg);
  };

  const handleSelectSearchRetention = (days: HistoryRetentionDays) => {
    AppStorage.setSearchHistoryRetentionDays(days);
    setSettings((prev) => ({ ...prev, searchHistoryRetentionDays: days }));
    const msg =
      days === -1
        ? 'CRONOLOGIA DI RICERCA DISATTIVATA'
        : days === 0
          ? 'CRONOLOGIA DI RICERCA SENZA SCADENZA (ATTIVA)'
          : `CONSERVAZIONE RICERCHE IMPOSTATA A ${days} GIORNI`;
    setSearchHistoryNotice(msg);
    showFeedback(msg);
  };

  const handleConfirmPendingAction = () => {
    const action = pendingConfirmAction;
    setPendingConfirmAction(null);
    if (action === 'clearHistory') {
      AppStorage.clearWatchHistory();
      const msg = 'CRONOLOGIA COMPLETAMENTE CANCELLATA';
      setHistoryNotice(msg);
      showFeedback(msg);
    } else if (action === 'clearSearchHistory') {
      AppStorage.clearSearchHistory();
      const msg = 'CRONOLOGIA RICERCHE CANCELLATA CON SUCCESSO';
      setSearchHistoryNotice(msg);
      showFeedback(msg);
    }
  };

  const handleBack = () => {
    if (pendingConfirmAction) {
      setPendingConfirmAction(null);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings' as any);
    }
  };

  const activeConfirmCopy = pendingConfirmAction
    ? CONFIRM_HISTORY_COPY[pendingConfirmAction]
    : null;

  return (
    <SettingsSubPageShell
      title="CRONOLOGIA"
      subtitle="TEMPI DI CONSERVAZIONE E PULIZIA CRONOLOGIA VISIONI E RICERCHE"
      onBack={handleBack}
      feedbackMessage={feedbackMessage}
    >
      <RetentionSection
        key="retention"
        autoFocus
        historyRetentionDays={settings.historyRetentionDays}
        searchHistoryRetentionDays={settings.searchHistoryRetentionDays ?? 90}
        onSelectRetention={handleSelectRetention}
        onSelectSearchRetention={handleSelectSearchRetention}
        onClearHistory={() => setPendingConfirmAction('clearHistory')}
        onClearSearchHistory={() =>
          setPendingConfirmAction('clearSearchHistory')
        }
        isPikachuActive={isPikachuActive}
        historyNotice={historyNotice}
        searchHistoryNotice={searchHistoryNotice}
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
