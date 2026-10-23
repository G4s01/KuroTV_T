import React, { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { StyleSheet, UnistylesRuntime } from 'react-native-unistyles';
import { TVHeader, TVFocusable } from '@/components';
import { AppStorage, StorageKeys, UpdaterService, AppRelease } from '@/services';

export const SettingsScreen: React.FC = () => {
  const currentTheme = UnistylesRuntime.themeName;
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
    <View style={styles.container}>
      <TVHeader />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.headerTitle}>Impostazioni</Text>

        {/* Theme Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tema Display</Text>
          <Text style={styles.sectionSubtitle}>
            Ottimizzato per pannelli TV OLED (Nero Assoluto #000000) e ambienti luminosi (#FFFFFF)
          </Text>

          <View style={styles.row}>
            <TVFocusable
              onSelect={() => toggleTheme('oled')}
              style={[styles.optionCard, currentTheme === 'oled' && styles.optionCardActive]}
            >
              {({ isFocused }) => (
                <View>
                  <Text style={[styles.optionTitle, isFocused && styles.textFocused]}>
                    OLED Black (#000000)
                  </Text>
                  <Text style={styles.optionDesc}>
                    Nero puro, contrasto infinito e minimo consumo energetico.
                  </Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={() => toggleTheme('light')}
              style={[styles.optionCard, currentTheme === 'light' && styles.optionCardActive]}
            >
              {({ isFocused }) => (
                <View>
                  <Text style={[styles.optionTitle, isFocused && styles.textFocused]}>
                    Pure White (#FFFFFF)
                  </Text>
                  <Text style={styles.optionDesc}>
                    Tema chiaro ad alta visibilità in ambienti ben illuminati.
                  </Text>
                </View>
              )}
            </TVFocusable>
          </View>
        </View>

        {/* AniList Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sincronizzazione AniList</Text>
          <Text style={styles.sectionSubtitle}>
            Collega il tuo account AniList per tracciare automaticamente gli anime visti
          </Text>

          <TVFocusable onSelect={() => {}} style={styles.actionButton}>
            {({ isFocused }) => (
              <Text style={[styles.actionButtonText, isFocused && styles.textFocused]}>
                Accedi con codice TV (OAuth)
              </Text>
            )}
          </TVFocusable>
        </View>

        {/* Updater Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Aggiornamenti Applicazione</Text>
          <Text style={styles.statusText}>{updateStatus}</Text>

          <TVFocusable onSelect={handleCheckUpdate} style={styles.actionButton}>
            {({ isFocused }) => (
              <Text style={[styles.actionButtonText, isFocused && styles.textFocused]}>
                {checkingUpdate ? 'Verifica in corso...' : 'Verifica Aggiornamenti'}
              </Text>
            )}
          </TVFocusable>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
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
  optionTitle: {
    fontSize: theme.typography.subtitle.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginBottom: theme.spacing.xs,
  },
  optionDesc: {
    fontSize: theme.typography.caption.fontSize,
    color: theme.colors.textSecondary,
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
