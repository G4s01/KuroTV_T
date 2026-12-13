import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import {
  KuroSyncSection,
  MalSyncSummaryCard,
  SettingsSubPageShell,
  useSettingsFeedback,
  type KuroSyncModalType,
} from '../components';
import { styles } from '../settings.styles';

export const SyncSettingsScreen: React.FC = () => {
  const router = useRouter();
  const [kuroSyncModal, setKuroSyncModal] = useState<KuroSyncModalType>(null);
  const { feedbackMessage, showFeedback } = useSettingsFeedback(3000);

  const handleBack = () => {
    if (kuroSyncModal) {
      setKuroSyncModal(null);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings' as any);
    }
  };

  return (
    <SettingsSubPageShell
      title="SINCRONIA"
      subtitle="SINCRONIZZAZIONE MULTI-DISPOSITIVO & PAIRING ANDROID TV"
      onBack={handleBack}
      feedbackMessage={feedbackMessage}
    >
      <SpatialNavigationView direction="vertical" style={styles.cardSection}>
        <KuroSyncSection
          key="kurosync"
          activeModal={kuroSyncModal}
          onChangeModal={setKuroSyncModal}
          showFeedback={showFeedback}
        />
      </SpatialNavigationView>

      <MalSyncSummaryCard
        onOpenMalSettings={() => router.push('/settings/mal' as any)}
      />
    </SettingsSubPageShell>
  );
};
