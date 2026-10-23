import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { StyleSheet, useUnistyles, UnistylesRuntime } from 'react-native-unistyles';
import { SpatialNavigationScrollView, SpatialNavigationView } from 'react-tv-space-navigation';
import {
  CheckCircle,
  Circle,
  ArrowsClockwise,
  UserCircle,
  Globe,
  FastForward,
  Trash,
  Broom,
  FilmSlate,
  Info,
  PencilSimple,
  Backspace,
  XCircle,
} from 'phosphor-react-native';
import { TVScreen, TVFocusable, UpdateModal } from '@/components';
import {
  AppStorage,
  UpdaterService,
  type UpdateManifest,
  type EndingThreshold,
  type PreferredQuality,
} from '@/services';
import { scraperConfig } from '@/services/scraper/config';

export const SettingsScreen: React.FC = () => {
  const { rt, theme } = useUnistyles();
  const currentTheme = rt.themeName;

  const [settings, setSettings] = useState(() => AppStorage.getSettings());
  const [updateStatus, setUpdateStatus] = useState<string>('Nessun controllo effettuato');
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateManifest | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState<boolean>(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [showManualTld, setShowManualTld] = useState<boolean>(false);
  const [customTldInput, setCustomTldInput] = useState<string>('');

  const showFeedback = (msg: string) => {
    setFeedbackMessage(msg);
    setTimeout(() => {
      setFeedbackMessage(null);
    }, 3500);
  };

  const toggleTheme = (themeName: 'oled' | 'light') => {
    UnistylesRuntime.setTheme(themeName);
    AppStorage.saveSettings({ themeMode: themeName });
    setSettings((prev) => ({ ...prev, themeMode: themeName }));
    showFeedback(`Tema impostato su: ${themeName === 'oled' ? 'OLED Black' : 'Pure White'}`);
  };

  const handleSelectThreshold = (threshold: EndingThreshold) => {
    AppStorage.setEndingThreshold(threshold);
    setSettings((prev) => ({ ...prev, endingThresholdSeconds: threshold }));
    showFeedback(
      threshold === 0
        ? 'Soglia Ending: Solo a fine video'
        : `Soglia Ending impostata su: ${threshold} secondi`,
    );
  };

  const handleSelectQuality = (quality: PreferredQuality) => {
    AppStorage.setPreferredQuality(quality);
    setSettings((prev) => ({ ...prev, preferredQuality: quality }));
    showFeedback(`Qualità preferita: ${quality.toUpperCase()}`);
  };

  const handleSelectTld = (tld: string) => {
    AppStorage.setTld(tld);
    setSettings((prev) => ({ ...prev, tld }));
    showFeedback(`Dominio AnimeWorld aggiornato: .${tld}`);
  };

  const handleClearHistory = () => {
    AppStorage.clearWatchHistory();
    showFeedback('Cronologia di visione cancellata con successo.');
  };

  const handleClearCache = () => {
    AppStorage.clearCache();
    showFeedback('Cache dell’applicazione svuotata con successo.');
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatus('Ricerca aggiornamenti in corso...');
    const result = await UpdaterService.checkForUpdates();
    setCheckingUpdate(false);
    if (result.isUpdateAvailable && result.manifest) {
      setUpdateStatus(
        `Nuova versione disponibile: v${result.manifest.version} (Build ${result.manifest.versionCode})`
      );
      setAvailableUpdate(result.manifest);
      setShowUpdateModal(true);
    } else if (result.error) {
      setUpdateStatus(`Errore verifica: ${result.error}`);
    } else {
      setUpdateStatus(`KuroTV è aggiornato all’ultima versione (v${result.currentVersion})`);
    }
  };

  const endingOptions: {
    threshold: EndingThreshold;
    title: string;
    description: string;
  }[] = [
    {
      threshold: 90,
      title: 'Anime Standard (90s) - Consigliato',
      description:
        'Ideale per le classiche sigle di chiusura (1:30). Mostra un banner discreto salva-post credits.',
    },
    {
      threshold: 60,
      title: 'Breve (60s)',
      description: 'Per anime con sigla abbreviata o recap finale.',
    },
    {
      threshold: 30,
      title: 'Minimo (30s)',
      description: 'Avviso compatto negli ultimi 30 secondi dell’episodio.',
    },
    {
      threshold: 0,
      title: 'Solo a Fine Video',
      description: 'Nessun banner anticipato, conto alla rovescia solo al termine effettivo.',
    },
  ];

  const qualityOptions: {
    quality: PreferredQuality;
    title: string;
    description: string;
  }[] = [
    {
      quality: 'auto',
      title: 'Auto (Consigliata)',
      description: 'Flusso adattivo HLS / selezione automatica della massima qualità.',
    },
    {
      quality: '1080p',
      title: '1080p Full HD',
      description: 'Massima nitidezza per schermi TV ad alta risoluzione.',
    },
    {
      quality: '720p',
      title: '720p HD',
      description: 'Bilanciamento ideale tra qualità e velocità di caricamento.',
    },
    {
      quality: '480p',
      title: '480p SD',
      description: 'Consumo dati ridotto per connessioni lente.',
    },
  ];

  const defaultTldList = ['so', 'ac', 'li'];
  const isCustomActive = !defaultTldList.includes(settings.tld);

  const tldOptions = [
    { tld: 'so', label: '.so (Ufficiale)', desc: 'Dominio primario predefinito' },
    { tld: 'ac', label: '.ac (Mirror 1)', desc: 'Mirror di backup' },
    { tld: 'li', label: '.li (Mirror 2)', desc: 'Mirror di riserva' },
    ...(isCustomActive
      ? [
          {
            tld: settings.tld,
            label: `.${settings.tld} (Personalizzato)`,
            desc: 'Dominio personalizzato attivo',
          },
        ]
      : []),
  ];

  const manualPresets = ['me', 'to', 'tv', 'top', 'cx', 'club'];
  const letterRow1 = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'];
  const letterRow2 = ['N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];

  return (
    <TVScreen withSidebar>
      <SpatialNavigationScrollView
        offsetFromStart={40}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.headerTitle}>Impostazioni</Text>

        {/* Feedback Banner */}
        {feedbackMessage && (
          <View style={styles.feedbackBanner}>
            <CheckCircle size={22} color="#10B981" weight="fill" />
            <Text style={styles.feedbackText}>{feedbackMessage}</Text>
          </View>
        )}

        {/* 1. Theme Section */}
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
                    Nero puro, contrasto infinito e zero backlight bleed su TV OLED.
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

        {/* 2. Ending & Next Episode Intelligence */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <FastForward size={24} color={theme.colors.primary} weight="duotone" />
            <Text style={styles.sectionTitle}>Ending Anime & Prossimo Episodio</Text>
          </View>
          <Text style={styles.sectionSubtitle}>
            Gli anime presentano tipicamente una sigla finale di 85-90 secondi, spesso seguita da scene
            post-credits o anticipazioni. Scegli quando mostrare il banner discreto per passare alla puntata successiva:
          </Text>

          <SpatialNavigationView direction="vertical" style={styles.verticalOptionsList}>
            {endingOptions.map((opt) => {
              const isSelected = settings.endingThresholdSeconds === opt.threshold;
              return (
                <TVFocusable
                  key={opt.threshold}
                  onSelect={() => handleSelectThreshold(opt.threshold)}
                  style={[
                    styles.listOptionRow,
                    isSelected && styles.listOptionRowActive,
                  ]}
                >
                  {({ isFocused }) => (
                    <View style={styles.rowInner}>
                      {isSelected ? (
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
                      <View style={styles.rowTexts}>
                        <Text
                          style={[
                            styles.rowOptionTitle,
                            isFocused && styles.textFocused,
                          ]}
                        >
                          {opt.title}
                        </Text>
                        <Text style={styles.rowOptionDesc}>{opt.description}</Text>
                      </View>
                    </View>
                  )}
                </TVFocusable>
              );
            })}
          </SpatialNavigationView>
        </View>

        {/* 3. AnimeWorld Domain & Scraper Config */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Globe size={24} color={theme.colors.primary} weight="duotone" />
            <Text style={styles.sectionTitle}>Dominio AnimeWorld (TLD)</Text>
          </View>
          <Text style={styles.sectionSubtitle}>
            Dominio attivo per il catalogo e lo streaming: {scraperConfig.getBaseUrl()}
          </Text>

          <SpatialNavigationView direction="horizontal" style={styles.row}>
            {tldOptions.map((opt) => {
              const isSelected = settings.tld === opt.tld;
              return (
                <TVFocusable
                  key={opt.tld}
                  onSelect={() => handleSelectTld(opt.tld)}
                  style={[
                    styles.optionCard,
                    isSelected && styles.optionCardActive,
                  ]}
                >
                  {({ isFocused }) => (
                    <View style={styles.optionInner}>
                      <View style={styles.optionHeader}>
                        {isSelected ? (
                          <CheckCircle
                            size={22}
                            weight="fill"
                            color={theme.colors.primary}
                          />
                        ) : (
                          <Circle
                            size={22}
                            color={isFocused ? theme.colors.text : theme.colors.textMuted}
                          />
                        )}
                        <Text
                          style={[
                            styles.optionTitle,
                            isFocused && styles.textFocused,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </View>
                      <Text style={styles.optionDesc}>{opt.desc}</Text>
                    </View>
                  )}
                </TVFocusable>
              );
            })}
          </SpatialNavigationView>

          {/* Manual Custom TLD Entry Button & Interactive Box */}
          <View style={{ marginTop: theme.spacing.md }}>
            <TVFocusable
              onSelect={() => {
                setShowManualTld((v) => !v);
                setCustomTldInput('');
              }}
              style={styles.actionButton}
            >
              {({ isFocused }) => (
                <View style={styles.buttonInner}>
                  <PencilSimple size={20} color={isFocused ? theme.colors.primary : theme.colors.text} />
                  <Text style={[styles.actionButtonText, isFocused && styles.textFocused]}>
                    {showManualTld ? 'Chiudi Inserimento Manuale' : 'Inserisci Dominio Personalizzato...'}
                  </Text>
                </View>
              )}
            </TVFocusable>
          </View>

          {showManualTld && (
            <View style={styles.manualTldContainer}>
              <View style={styles.manualTldInputRow}>
                <Text style={styles.manualTldPrefix}>animeworld.</Text>
                <View style={styles.manualTldDisplay}>
                  <Text style={styles.manualTldDisplayText}>
                    {customTldInput.toLowerCase() || 'tld'}
                  </Text>
                </View>
                <TVFocusable
                  onSelect={() => setCustomTldInput((prev) => prev.slice(0, -1))}
                  style={styles.keyButton}
                >
                  {({ isFocused }) => (
                    <Backspace size={18} color={isFocused ? '#FFFFFF' : theme.colors.text} />
                  )}
                </TVFocusable>
                <TVFocusable
                  onSelect={() => setCustomTldInput('')}
                  style={styles.keyButton}
                >
                  {({ isFocused }) => (
                    <XCircle size={18} color={isFocused ? '#FFFFFF' : theme.colors.text} />
                  )}
                </TVFocusable>
                <TVFocusable
                  onSelect={() => {
                    const clean = customTldInput.replace(/^\.+/, '').trim().toLowerCase();
                    if (clean) {
                      handleSelectTld(clean);
                      setShowManualTld(false);
                    }
                  }}
                  style={styles.applyButton}
                >
                  {({ isFocused }) => (
                    <Text style={[styles.applyButtonText, isFocused && styles.textFocused]}>
                      Applica
                    </Text>
                  )}
                </TVFocusable>
              </View>

              {/* Quick Preset TLDs */}
              <View style={styles.presetSection}>
                <Text style={styles.presetLabel}>PRESET RAPIDI:</Text>
                <SpatialNavigationView direction="horizontal" style={styles.presetRow}>
                  {manualPresets.map((p) => (
                    <TVFocusable
                      key={p}
                      onSelect={() => setCustomTldInput(p)}
                      style={styles.presetButton}
                    >
                      {({ isFocused }) => (
                        <Text style={[styles.presetText, isFocused && styles.textFocused]}>
                          .{p}
                        </Text>
                      )}
                    </TVFocusable>
                  ))}
                </SpatialNavigationView>
              </View>

              {/* Virtual Alphabet Keyboard */}
              <SpatialNavigationView direction="vertical" style={styles.keyboardContainer}>
                <SpatialNavigationView direction="horizontal" style={styles.keyboardRow}>
                  {letterRow1.map((char) => (
                    <TVFocusable
                      key={char}
                      onSelect={() => setCustomTldInput((prev) => prev + char.toLowerCase())}
                      style={styles.letterKey}
                    >
                      {({ isFocused }) => (
                        <Text style={[styles.letterKeyText, isFocused && styles.textFocused]}>
                          {char}
                        </Text>
                      )}
                    </TVFocusable>
                  ))}
                </SpatialNavigationView>
                <SpatialNavigationView direction="horizontal" style={styles.keyboardRow}>
                  {letterRow2.map((char) => (
                    <TVFocusable
                      key={char}
                      onSelect={() => setCustomTldInput((prev) => prev + char.toLowerCase())}
                      style={styles.letterKey}
                    >
                      {({ isFocused }) => (
                        <Text style={[styles.letterKeyText, isFocused && styles.textFocused]}>
                          {char}
                        </Text>
                      )}
                    </TVFocusable>
                  ))}
                </SpatialNavigationView>
              </SpatialNavigationView>
            </View>
          )}
        </View>

        {/* 4. Video Quality Preference */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <FilmSlate size={24} color={theme.colors.primary} weight="duotone" />
            <Text style={styles.sectionTitle}>Qualità Video Predefinita</Text>
          </View>
          <Text style={styles.sectionSubtitle}>
            Risoluzione preferita per i flussi HLS e MP4 multi-stream
          </Text>

          <SpatialNavigationView direction="horizontal" style={styles.row}>
            {qualityOptions.map((opt) => {
              const isSelected = settings.preferredQuality === opt.quality;
              return (
                <TVFocusable
                  key={opt.quality}
                  onSelect={() => handleSelectQuality(opt.quality)}
                  style={[
                    styles.optionCard,
                    isSelected && styles.optionCardActive,
                  ]}
                >
                  {({ isFocused }) => (
                    <View style={styles.optionInner}>
                      <View style={styles.optionHeader}>
                        {isSelected ? (
                          <CheckCircle
                            size={22}
                            weight="fill"
                            color={theme.colors.primary}
                          />
                        ) : (
                          <Circle
                            size={22}
                            color={isFocused ? theme.colors.text : theme.colors.textMuted}
                          />
                        )}
                        <Text
                          style={[
                            styles.optionTitle,
                            isFocused && styles.textFocused,
                          ]}
                        >
                          {opt.title}
                        </Text>
                      </View>
                      <Text style={styles.optionDesc}>{opt.description}</Text>
                    </View>
                  )}
                </TVFocusable>
              );
            })}
          </SpatialNavigationView>
        </View>

        {/* 5. AniList Section */}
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

        {/* 6. Storage & Memory Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Dati & Memoria</Text>
          <Text style={styles.sectionSubtitle}>
            Gestisci la cronologia di visione salvata in locale (MMKV) e i file temporanei
          </Text>

          <SpatialNavigationView direction="horizontal" style={styles.row}>
            <TVFocusable onSelect={handleClearHistory} style={styles.actionButton}>
              {({ isFocused }) => (
                <View style={styles.buttonInner}>
                  <Trash size={20} color={isFocused ? '#EF4444' : theme.colors.text} />
                  <Text style={[styles.actionButtonText, isFocused && styles.textFocused]}>
                    Cancella Cronologia
                  </Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable onSelect={handleClearCache} style={styles.actionButton}>
              {({ isFocused }) => (
                <View style={styles.buttonInner}>
                  <Broom size={20} color={isFocused ? theme.colors.primary : theme.colors.text} />
                  <Text style={[styles.actionButtonText, isFocused && styles.textFocused]}>
                    Svuota Cache
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </View>

        {/* 7. Updater & Version Information */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Info size={24} color={theme.colors.primary} weight="duotone" />
            <Text style={styles.sectionTitle}>Informazioni Versione & Aggiornamenti</Text>
          </View>
          <Text style={styles.statusText}>
            {`KuroTV v${UpdaterService.getCurrentVersion()} (Build ${UpdaterService.getCurrentVersionCode()}) • Android TV Edition • Expo SDK 58`}
          </Text>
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
      <UpdateModal
        visible={showUpdateModal}
        manifest={availableUpdate}
        onClose={() => setShowUpdateModal(false)}
      />
    </TVScreen>
  );
};

const styles = StyleSheet.create((theme) => ({
  content: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingVertical: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl * 2,
  },
  headerTitle: {
    fontSize: theme.typography.hero.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginBottom: theme.spacing.xl,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10B981',
    borderWidth: 1,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.xl,
  },
  feedbackText: {
    color: '#10B981',
    fontSize: theme.typography.body.fontSize,
    fontWeight: '600',
  },
  section: {
    marginBottom: theme.spacing.xxl,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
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
    lineHeight: 22,
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.lg,
  },
  verticalOptionsList: {
    gap: theme.spacing.sm,
  },
  listOptionRow: {
    backgroundColor: theme.colors.card,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
  },
  listOptionRowActive: {
    borderColor: theme.colors.primary,
    borderWidth: 2,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  rowTexts: {
    flex: 1,
  },
  rowOptionTitle: {
    fontSize: theme.typography.subtitle.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginBottom: 2,
  },
  rowOptionDesc: {
    fontSize: theme.typography.caption.fontSize,
    color: theme.colors.textSecondary,
    lineHeight: 18,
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
  manualTldContainer: {
    marginTop: theme.spacing.md,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    gap: theme.spacing.md,
  },
  manualTldInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  manualTldPrefix: {
    fontSize: theme.typography.subtitle.fontSize,
    color: theme.colors.textSecondary,
    fontWeight: 'bold',
  },
  manualTldDisplay: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    minWidth: 80,
  },
  manualTldDisplayText: {
    fontSize: theme.typography.subtitle.fontSize,
    color: theme.colors.primary,
    fontWeight: 'bold',
  },
  keyButton: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  applyButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  applyButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: theme.typography.body.fontSize,
  },
  presetSection: {
    gap: theme.spacing.xs,
  },
  presetLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: theme.colors.textMuted,
    letterSpacing: 1,
  },
  presetRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  presetButton: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
  },
  presetText: {
    color: theme.colors.text,
    fontWeight: 'bold',
    fontSize: 14,
  },
  keyboardContainer: {
    gap: 6,
  },
  keyboardRow: {
    flexDirection: 'row',
    gap: 6,
  },
  letterKey: {
    backgroundColor: theme.colors.surface,
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.sm,
  },
  letterKeyText: {
    color: theme.colors.text,
    fontWeight: 'bold',
    fontSize: 14,
  },
}));
