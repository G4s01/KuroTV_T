import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import {
  MalSection,
  SettingsSubPageShell,
  useSettingsFeedback,
} from '../components';
import { styles } from '../settings.styles';

export const MalSettingsScreen: React.FC = () => {
  const router = useRouter();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const { feedbackMessage, showFeedback } = useSettingsFeedback(3000);

  const handleBack = () => {
    if (isConfirmOpen) {
      setIsConfirmOpen(false);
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
      title="MYANIMELIST"
      subtitle="AUTO-SYNC PLAYER, SOGLIA WATCHING, AUDIO E CODA OFFLINE"
      onBack={handleBack}
      feedbackMessage={feedbackMessage}
    >
      <SpatialNavigationView direction="vertical" style={styles.cardSection}>
        <MalSection
          key="mal"
          showFeedback={showFeedback}
          onConfirmModalChange={setIsConfirmOpen}
        />
      </SpatialNavigationView>
    </SettingsSubPageShell>
  );
};
