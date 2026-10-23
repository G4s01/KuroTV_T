import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { StyleSheet, useUnistyles, UnistylesRuntime } from 'react-native-unistyles';
import { SpatialNavigationScrollView, SpatialNavigationView } from 'react-tv-space-navigation';
import {
  CheckCircle,
  Circle,
  ArrowsClockwise,
  UserCircle,
} from 'phosphor-react-native';
import { TVScreen, TVHeader, TVFocusable } from '@/components';
import { AppStorage, StorageKeys, UpdaterService, AppRelease } from '@/services';

export const SettingsScreen: React.FC = () => {
  const { rt, theme } = useUnistyles();
  const currentTheme = rt.themeName;
  const [updateStatus, setUpdateStatus] = useState<string>('Nessun controllo effettuato');
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);

  const toggleTheme = (themeName: 'oled' | 'light') => {
    UnistylesRuntime.setTheme(themeName);
    AppStorage.setString(StorageKeys.THEME_MODE, themeName);
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatus('Ricerca aggiornamenti in corso...');
    const release: AppRelease | null = await UpdaterService.checkForUpdates('1.0.0');
    setCheckingUpdate(false);
    if (release) {
      setUpdateStatus(`Nuova versione disponibile: v${release.version}`);
    } else {
      setUpdateStatus('KuroTV è aggiornato all’ultima versione (v1.0.0)');
    }
  };

  return (
    <TVScreen>
      <TVHeader />
      <SpatialNavigationScrollView
        offsetFromStart={40}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.headerTitle}>Impostazioni</Text>

        {/* Theme Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tema Display</Text>
          <Text style={styles.sectionSubtitle}>
            Ottimizzato per pannelli TV OLED (Nero Assoluto #000000) e ambienti luminosi (#FFFFFF)
          </Text>

          <SpatialNavigationView direction="horizontal" style={styles.row}>
            <TVFocusable
              autoFocus
              onSelect={() => toggleTheme('oled')}
              style={[
                styles.optionCard,
                currentTheme === 'oled' && styles.optionCardActive,
              ]}
            >
              {({ isFocused }) => (
                <View style={styles.optionInner}>
                  <View style={styles.optionHeader}>
                    {currentTheme === 'oled' ? (
                      <CheckCircle
                        size={24}
                        weight="fill"
                        color={theme.colors.primary}
                      />
                    ) : (
                      <Circle
                        size={24}
                        color={isFocused ? theme.colors.text : theme.colors.textMuted}
                      />
                    )}
                    <Text
                      style={[
                        styles.optionTitle,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      OLED Black (#000000)
                    </Text>
                  </View>
                  <Text style={styles.optionDesc}>
                    Nero puro, contrasto infinito e minimo consumo energetico su TV OLED.
                  </Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={() => toggleTheme('light')}
              style={[
                styles.optionCard,
                currentTheme === 'light' && styles.optionCardActive,
              ]}
            >
              {({ isFocused }) => (
                <View style={styles.optionInner}>
                  <View style={styles.optionHeader}>
                    {currentTheme === 'light' ? (
                      <CheckCircle
                        size={24}
                        weight="fill"
                        color={theme.colors.primary}
                      />
                    ) : (
                      <Circle
                        size={24}
                        color={isFocused ? theme.colors.text : theme.colors.textMuted}
                      />
                    )}
                    <Text
                      style={[
                        styles.optionTitle,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      Pure White (#FFFFFF)
                    </Text>
                  </View>
                  <Text style={styles.optionDesc}>
                    Tema chiaro ad alta visibilità per stanze illuminate di giorno.
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </View>

        {/* AniList Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sincronizzazione AniList</Text>
          <Text style={styles.sectionSubtitle}>
            Collega il tuo account AniList per tracciare automaticamente gli anime visti
          </Text>

          <TVFocusable onSelect={() => {}} style={styles.actionButton}>
            {({ isFocused }) => (
              <View style={styles.buttonInner}>
                <UserCircle
                  size={20}
                  weight={isFocused ? 'fill' : 'regular'}
                  color={theme.colors.text}
                />
                <Text style={[styles.actionButtonText, isFocused && styles.textFocused]}>
                  Accedi con codice TV (OAuth)
                </Text>
              </View>
            )}
          </TVFocusable>
        </View>

        {/* Updater Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Aggiornamenti Applicazione</Text>
          <Text style={styles.statusText}>{updateStatus}</Text>

          <TVFocusable onSelect={handleCheckUpdate} style={styles.actionButton}>
            {({ isFocused }) => (
              <View style={styles.buttonInner}>
                <ArrowsClockwise
                  size={20}
                  weight={isFocused ? 'bold' : 'regular'}
                  color={theme.colors.text}
                />
                <Text style={[styles.actionButtonText, isFocused && styles.textFocused]}>
                  {checkingUpdate ? 'Verifica in corso...' : 'Verifica Aggiornamenti'}
                </Text>
              </View>
            )}
          </TVFocusable>
        </View>
      </SpatialNavigationScrollView>
    </TVScreen>
  );
};

const styles = StyleSheet.create((theme) => ({
  content: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingVertical: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
  },
  headerTitle: {
    fontSize: theme.typography.hero.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginBottom: theme.spacing.xl,
  },
  section: {
    marginBottom: theme.spacing.xxl,
  },
  sectionTitle: {
    fontSize: theme.typography.title.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginBottom: theme.spacing.xs,
  },
  sectionSubtitle: {
    fontSize: theme.typography.body.fontSize,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.lg,
  },
  optionCard: {
    flex: 1,
    backgroundColor: theme.colors.card,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
  },
  optionCardActive: {
    borderColor: theme.colors.primary,
    borderWidth: 2,
  },
  optionInner: {
    gap: theme.spacing.xs,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  optionTitle: {
    fontSize: theme.typography.subtitle.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
  },
  optionDesc: {
    fontSize: theme.typography.caption.fontSize,
    color: theme.colors.textSecondary,
    lineHeight: 20,
    marginTop: theme.spacing.xs,
  },
  textFocused: {
    color: theme.colors.text,
  },
  actionButton: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
    marginTop: theme.spacing.sm,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  actionButtonText: {
    color: theme.colors.text,
    fontSize: theme.typography.body.fontSize,
    fontWeight: '600',
  },
  statusText: {
    fontSize: theme.typography.body.fontSize,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.sm,
  },
}));

