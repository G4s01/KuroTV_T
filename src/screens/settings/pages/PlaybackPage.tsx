import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { PlayCircle, CheckCircle, CircleIcon } from 'phosphor-react-native';
import { TVFocusable } from '@/components';
import { AppStorage, type AniSkipSettings } from '@/services';
import {
  AniSkipSection,
  SettingsSubPageShell,
  useSettingsFeedback,
} from '../components';
import { styles } from '../settings.styles';

export const PlaybackSettingsScreen: React.FC = () => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const [settings, setSettings] = useState(() => AppStorage.getSettings());
  const { feedbackMessage, showFeedback } = useSettingsFeedback(2500);

  useEffect(() => {
    return AppStorage.addStorageListener((updated) => {
      setSettings(updated);
    });
  }, []);

  const handleUpdateAniSkipSettings = (partial: Partial<AniSkipSettings>) => {
    const updated = AppStorage.saveAniSkipSettings(partial);
    setSettings((prev) => ({ ...prev, aniSkipSettings: updated }));
    if (partial.mode) {
      showFeedback(`AniSkip: ${partial.mode.toUpperCase()}`);
    } else if (partial.buttonDuration !== undefined) {
      showFeedback(
        partial.buttonDuration === 0
          ? 'Durata prompt AniSkip: Intero intervallo'
          : `Durata prompt AniSkip: ${partial.buttonDuration} secondi`,
      );
    } else if (partial.enableOpening !== undefined) {
      showFeedback(
        `Opening: ${partial.enableOpening ? 'Abilitata' : 'Disabilitata'}`,
      );
    } else if (partial.enableEnding !== undefined) {
      showFeedback(
        `Ending: ${partial.enableEnding ? 'Abilitata' : 'Disabilitata'}`,
      );
    } else if (partial.enableRecap !== undefined) {
      showFeedback(
        `Recap: ${partial.enableRecap ? 'Abilitato' : 'Disabilitato'}`,
      );
    }
  };

  const handleToggleAutoplayNext = () => {
    const nextVal = !settings.autoplayNext;
    const updated = AppStorage.saveSettings({ autoplayNext: nextVal });
    setSettings(updated);
    showFeedback(
      nextVal
        ? 'AUTOPLAY EPISODIO SUCCESSIVO: ATTIVO'
        : 'AUTOPLAY EPISODIO SUCCESSIVO: DISATTIVO',
    );
  };

  return (
    <SettingsSubPageShell
      title="PLAYER"
      subtitle="ANISKIP E RIPRODUZIONE AUTOMATICA EPISODI"
      feedbackMessage={feedbackMessage}
    >
      <SpatialNavigationView direction="vertical" style={styles.cardSection}>
        <AniSkipSection
          key="aniskip"
          autoFocus
          settings={settings.aniSkipSettings || AppStorage.getAniSkipSettings()}
          onUpdateSettings={handleUpdateAniSkipSettings}
        />
      </SpatialNavigationView>

      <SpatialNavigationView direction="vertical" style={styles.cardSection}>
        <View style={styles.cardHeader}>
          <PlayCircle
            size={20}
            color={theme.colors.primary}
            weight="duotone"
          />
          <View style={styles.headerTexts}>
            <Text style={styles.sectionTitle}>CONTROLLI RIPRODUZIONE</Text>
            <Text style={styles.sectionSubtitle}>
              PASSAGGIO AUTOMATICO AL TERMINE DELL&apos;EPISODIO
            </Text>
          </View>
        </View>

        <SpatialNavigationView direction="horizontal" style={styles.toggleRow}>
          <TVFocusable
            onSelect={handleToggleAutoplayNext}
            style={styles.toggleItemFocusable}
            focusedStyle={styles.noOuterBorderFocused}
            accessibilityLabel={`AUTOPLAY EPISODIO SUCCESSIVO: ${settings.autoplayNext ? 'ON' : 'OFF'}`}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.toggleItemInner,
                  settings.autoplayNext && styles.toggleItemInnerActive,
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                {settings.autoplayNext ? (
                  <CheckCircle
                    size={18}
                    color={theme.colors.primary}
                    weight="fill"
                  />
                ) : (
                  <CircleIcon
                    size={18}
                    color={theme.colors.textMuted}
                    weight="bold"
                  />
                )}
                <Text
                  style={[
                    styles.toggleItemText,
                    settings.autoplayNext && styles.toggleItemTextActive,
                    isFocused && styles.textFocused,
                  ]}
                >
                  AUTOPLAY PROSSIMO: {settings.autoplayNext ? 'ON' : 'OFF'}
                </Text>
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      </SpatialNavigationView>
    </SettingsSubPageShell>
  );
};
