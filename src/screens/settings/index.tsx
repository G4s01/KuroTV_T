import React, { useState, useRef } from "react";
import { View, Text } from "react-native";
import { useRouter } from "expo-router";
import { useUnistyles, UnistylesRuntime } from "react-native-unistyles";
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from "react-tv-space-navigation";
import { CheckCircle } from "phosphor-react-native";
import { TVScreen, UpdateModal, ScreenHeader } from "@/components";
import {
  AppearanceSection,
  QualitySection,
  MirrorSection,
  SearchSection,
  RetentionSection,
  StorageSection,
  UpdaterSection,
} from "./components";
import { styles } from "./settings.styles";
import {
  AppStorage,
  StorageKeys,
  UpdaterService,
  type UpdateManifest,
  type PreferredQuality,
  type HistoryRetentionDays,
  type SearchMode,
} from "@/services";
import {
  applyThemeColors,
  applyCustomColors,
  resetThemeToDefaults,
  DEFAULT_OLED_COLORS,
  DEFAULT_LIGHT_COLORS,
  PIKACHU_DARK_COLORS,
  PIKACHU_LIGHT_COLORS,
  type ColorKey,
  type ThemeColors,
  oledTheme,
  lightTheme,
} from "@/theme";

export const SettingsScreen: React.FC = () => {
  const router = useRouter();
  const { rt, theme } = useUnistyles();
  const currentTheme = rt.themeName;
  const currentMode: "oled" | "light" =
    currentTheme === "light" ? "light" : "oled";

  const [settings, setSettings] = useState(() => AppStorage.getSettings());
  const [updateStatus, setUpdateStatus] = useState<string>("");
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateManifest | null>(
    null,
  );
  const [showUpdateModal, setShowUpdateModal] = useState<boolean>(false);
  const [isCustomizing, setIsCustomizing] = useState<boolean>(false);
  const [selectedRoleKey, setSelectedRoleKey] = useState<ColorKey>("primary");
  const [editingColor, setEditingColor] = useState<{
    key: ColorKey;
    label: string;
    currentColor: string;
  } | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [customHexInput, setCustomHexInput] = useState<string | null>(null);
  const [manifestUrl, setManifestUrl] = useState<string | undefined>(() =>
    AppStorage.getUpdateManifestUrl(),
  );
  const [themeRevision, setThemeRevision] = useState<number>(0);
  const hexInputRef = useRef<any>(null);

  const getRoleColor = (key: ColorKey): string => {
    const activeColors =
      currentMode === "light" ? lightTheme.colors : oledTheme.colors;
    return String(
      activeColors[key] || theme.colors[key] || theme.colors.background,
    ).toUpperCase();
  };

  const hexInputValue =
    customHexInput !== null ? customHexInput : getRoleColor(selectedRoleKey);

  const handleBack = () => {
    if (editingColor) {
      setEditingColor(null);
      return;
    }
    if (isCustomizing) {
      setCustomHexInput(null);
      setIsCustomizing(false);
      return;
    }
    if (showUpdateModal) {
      setShowUpdateModal(false);
      return;
    }
    router.replace("/");
  };

  const isPikachuColors =
    currentMode === "light"
      ? getRoleColor("primary") === PIKACHU_LIGHT_COLORS.primary &&
        getRoleColor("focusCard") === PIKACHU_LIGHT_COLORS.focusCard
      : getRoleColor("primary") === PIKACHU_DARK_COLORS.primary &&
        getRoleColor("focusRing") === PIKACHU_DARK_COLORS.focusRing;

  const isPikachuActive =
    settings.themeFamily === "pikachu" ||
    (!settings.themeFamily && isPikachuColors);
  const pikachuMode: "dark" | "light" = settings.pikachuMode || "dark";

  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFeedback = (msg: string) => {
    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current);
    }
    setFeedbackMessage(msg);
    feedbackTimeoutRef.current = setTimeout(() => {
      setFeedbackMessage(null);
      feedbackTimeoutRef.current = null;
    }, 2500);
  };

  const activateDefaultTheme = (themeName: "oled" | "light") => {
    UnistylesRuntime.setTheme(themeName);
    AppStorage.saveSettings({ themeFamily: 'default', themeMode: themeName });
    setSettings((prev) => ({
      ...prev,
      themeFamily: 'default',
      themeMode: themeName,
    }));
    const savedColors = AppStorage.getCustomColors(themeName);
    if (savedColors && Object.keys(savedColors).length > 0) {
      applyThemeColors(themeName, savedColors);
      if (themeName === "oled") {
        applyCustomColors(savedColors);
      }
    } else {
      resetThemeToDefaults(themeName);
    }
    setCustomHexInput(null);
    setThemeRevision((r) => r + 1);
    showFeedback(
      isPikachuActive
        ? `TEMA DEFAULT ATTIVATO: ${themeName === "oled" ? "OLED BLACK" : "PURE WHITE"}`
        : `TEMA DEFAULT: ${themeName === "oled" ? "OLED BLACK" : "PURE WHITE"}`,
    );
  };

  const toggleTheme = (themeName: "oled" | "light") => {
    activateDefaultTheme(themeName);
  };

  const handleToggleDefaultTheme = () => {
    if (isPikachuActive) {
      const targetDefaultMode =
        settings.themeMode === "light" ? "light" : "oled";
      activateDefaultTheme(targetDefaultMode);
    } else {
      toggleTheme(currentMode === 'light' ? 'oled' : 'light');
    }
  };

  const activatePikachuTheme = (pMode: "dark" | "light") => {
    const targetTheme = pMode === "light" ? "light" : "oled";
    const colors =
      pMode === "light" ? PIKACHU_LIGHT_COLORS : PIKACHU_DARK_COLORS;
    UnistylesRuntime.setTheme(targetTheme);
    applyThemeColors(targetTheme, colors);
    if (targetTheme === "oled") {
      applyCustomColors(colors);
    }
    AppStorage.saveSettings({
      themeFamily: 'pikachu',
      themeMode: targetTheme,
      pikachuMode: pMode,
    });
    setSettings((prev) => ({
      ...prev,
      themeFamily: 'pikachu',
      themeMode: targetTheme,
      pikachuMode: pMode,
    }));
    setCustomHexInput(null);
    setThemeRevision((r) => r + 1);
    showFeedback(
      !isPikachuActive
        ? `TEMA PIKACHU ATTIVATO (${pMode === "light" ? "MODALITÀ CHIARA" : "MODALITÀ SCURA"})`
        : `TEMA PIKACHU: ${pMode === "light" ? "MODALITÀ CHIARA" : "MODALITÀ SCURA"}`,
    );
  };

  const handleTogglePikachuTheme = () => {
    if (!isPikachuActive) {
      const targetPikachuMode = settings.pikachuMode || "dark";
      activatePikachuTheme(targetPikachuMode);
    } else {
      const currentPikachuMode = settings.pikachuMode || "dark";
      const nextPikachuMode = currentPikachuMode === "light" ? "dark" : "light";
      activatePikachuTheme(nextPikachuMode);
    }
  };

  const handleOpenColorModal = (
    key: ColorKey,
    label: string,
    currentColor: string,
  ) => {
    setSelectedRoleKey(key);
    setCustomHexInput(null);
    setEditingColor({
      key,
      label,
      currentColor,
    });
  };

  const handleSaveCustomColor = (key: ColorKey, hex: string) => {
    const clean = hex.trim().toUpperCase();
    const updated: Partial<ThemeColors> = {
      [key]: clean,
      ...(key === "primary" ? { accent: clean, primaryHover: clean } : {}),
      ...(key === "card" ? { surface: clean } : {}),
    };
    AppStorage.setCustomColors(currentMode, updated as Record<string, string>);
    applyThemeColors(currentMode, updated);
    if (currentMode === "oled") {
      applyCustomColors(updated);
    }
    setCustomHexInput(null);
    setThemeRevision((r) => r + 1);
    showFeedback(`COLORE ${key.toUpperCase()} AGGIORNATO A ${clean}`);
  };

  const handleResetRoleColor = (key: ColorKey) => {
    const defaults =
      currentMode === "light" ? DEFAULT_LIGHT_COLORS : DEFAULT_OLED_COLORS;
    const defaultVal = defaults[key];
    const updated: Partial<ThemeColors> = {
      [key]: defaultVal,
      ...(key === "primary"
        ? { accent: defaultVal, primaryHover: defaultVal }
        : {}),
      ...(key === "card" ? { surface: defaultVal } : {}),
    };
    const current = { ...AppStorage.getCustomColors(currentMode) };
    delete current[key];
    if (key === "primary") {
      delete current["accent"];
      delete current["primaryHover"];
    }
    if (key === "card") {
      delete current["surface"];
    }
    const storageKey =
      currentMode === "light"
        ? StorageKeys.CUSTOM_COLORS_LIGHT
        : StorageKeys.CUSTOM_COLORS_OLED;
    AppStorage.setObject(storageKey, current);
    if (currentMode === "oled") {
      AppStorage.setObject(StorageKeys.CUSTOM_THEME_COLORS, current);
    }
    applyThemeColors(currentMode, updated);
    if (currentMode === "oled") {
      applyCustomColors(updated);
    }
    setCustomHexInput(null);
    setThemeRevision((r) => r + 1);
    showFeedback(`RUOLO ${key.toUpperCase()} RIPRISTINA (${defaultVal})`);
  };

  const handleResetCurrentThemeDefaults = () => {
    if (isPikachuActive) {
      const pMode = settings.pikachuMode || "dark";
      activatePikachuTheme(pMode);
      showFeedback(
        `TEMA PIKACHU (${pMode === "light" ? "CHIARO" : "SCURO"}) RIPRISTINATO`,
      );
      return;
    }
    resetThemeToDefaults(currentMode);
    AppStorage.resetCustomColors(currentMode);
    setCustomHexInput(null);
    setThemeRevision((r) => r + 1);
    showFeedback(
      `VALORI PREDEFINITI TEMA ${currentMode === "light" ? "CHIARO" : "SCURO"} RIPRISTINATI`,
    );
  };

  const handleHexTextChange = (text: string) => {
    let clean = text.toUpperCase().replace(/[^0-9A-F#]/g, "");
    if (!clean.startsWith("#")) {
      clean = `#${clean.replace(/#/g, "")}`;
    }
    if (clean.length > 7) {
      clean = clean.slice(0, 7);
    }
    setCustomHexInput(clean);
    if (/^#[0-9A-F]{6}$/i.test(clean)) {
      handleSaveCustomColor(selectedRoleKey, clean);
    }
  };

  const handleHexSubmit = () => {
    let clean = hexInputValue.trim().toUpperCase();
    if (!clean.startsWith("#")) {
      clean = `#${clean}`;
    }
    if (/^#[0-9A-F]{3}$/i.test(clean)) {
      clean = `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
    }
    if (/^#[0-9A-F]{6}$/i.test(clean)) {
      handleSaveCustomColor(selectedRoleKey, clean);
    } else {
      setCustomHexInput(null);
      showFeedback("CODICE HEX NON VALIDO");
    }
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

  const handleSelectCustomDomain = () => {
    if (settings.customDomain) {
      AppStorage.setCustomDomain(settings.customDomain);
      setSettings((prev) => ({ ...prev, tld: settings.customDomain! }));
      showFeedback(`Dominio personalizzato attivo: ${settings.customDomain}`);
    }
  };

  const handleSaveCustomDomain = (cleanDomain: string) => {
    AppStorage.setCustomDomain(cleanDomain);
    setSettings((prev) => ({
      ...prev,
      customDomain: cleanDomain,
      tld: cleanDomain,
    }));
    showFeedback(`ATTIVATO SU: ${cleanDomain}`);
  };

  const handleRemoveCustomDomain = () => {
    AppStorage.removeCustomDomain();
    setSettings((prev) => {
      const next = { ...prev };
      delete next.customDomain;
      next.tld = "so";
      return next;
    });
    showFeedback("Dominio personalizzato rimosso.");
  };

  const handleSelectRetention = (days: HistoryRetentionDays) => {
    AppStorage.setHistoryRetentionDays(days);
    setSettings((prev) => ({ ...prev, historyRetentionDays: days }));
    showFeedback(
      days === 0
        ? "Conservazione cronologia: illimitata (nessuna scadenza)"
        : `Cronologia: cancellazione automatica dopo ${days} giorni`,
    );
  };

  const handleSelectSearchMode = (mode: SearchMode) => {
    const updated = AppStorage.saveSettings({ searchMode: mode });
    setSettings(updated);
    showFeedback(
      mode === "auto"
        ? "Ricerca: Automatica con ritardo"
        : "Ricerca: Manuale (avvio con tasto CERCA)",
    );
  };

  const handleSelectSearchDebounce = (ms: number) => {
    const updated = AppStorage.saveSettings({ searchDebounceMs: ms });
    setSettings(updated);
    showFeedback(`Ritardo pre-ricerca impostato a ${ms} ms`);
  };

  const handleSelectSearchMinChars = (chars: number) => {
    const updated = AppStorage.saveSettings({ searchMinChars: chars });
    setSettings(updated);
    showFeedback(`Minimo lettere per ricerca: ${chars}`);
  };

  const handleClearHistory = () => {
    AppStorage.clearWatchHistory();
    showFeedback("Cronologia di visione cancellata con successo.");
  };

  const handleClearCache = () => {
    AppStorage.clearCache();
    showFeedback("Cache dell’applicazione svuotata con successo.");
  };

  const handleResetAppData = () => {
    AppStorage.clearAll();
    const defaultSettings = AppStorage.getSettings();
    setSettings(defaultSettings);
    resetThemeToDefaults("oled");
    UnistylesRuntime.setTheme("oled");
    setCustomHexInput(null);
    setManifestUrl(undefined);
    setThemeRevision((r) => r + 1);
    showFeedback("Dati e impostazioni dell'app ripristinati.");
  };

  const handleSaveManifestUrl = (url: string) => {
    const clean = url.trim();
    if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
      showFeedback("URL MANIFEST NON VALIDO (DEVE INIZIARE CON HTTP:// O HTTPS://)");
      return;
    }
    AppStorage.setUpdateManifestUrl(clean);
    setManifestUrl(clean);
    showFeedback("URL Manifest aggiornato con successo.");
  };

  const handleResetManifestUrl = () => {
    AppStorage.remove(StorageKeys.UPDATE_MANIFEST_URL);
    setManifestUrl(undefined);
    showFeedback("URL Manifest ripristinato al default.");
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatus("Ricerca aggiornamenti in corso...");
    const result = await UpdaterService.checkForUpdates();
    setCheckingUpdate(false);
    if (result.isUpdateAvailable && result.manifest) {
      setUpdateStatus(
        `Nuova versione disponibile: v${result.manifest.version} (Build ${result.manifest.versionCode})`,
      );
      setAvailableUpdate(result.manifest);
    } else if (result.error) {
      setUpdateStatus(`Errore verifica: ${result.error}`);
    } else {
      setUpdateStatus(
        `KuroTV è aggiornato all’ultima versione (v${result.currentVersion})`,
      );
    }
  };

  return (
    <TVScreen withSidebar onBack={handleBack}>
      {/* Floating HUD feedback toast - absolutely positioned to prevent layout shift */}
      {feedbackMessage && (
        <View pointerEvents="none" style={styles.feedbackBanner}>
          <CheckCircle size={20} color={theme.colors.success} weight="fill" />
          <Text style={styles.feedbackText}>{feedbackMessage}</Text>
        </View>
      )}

      <SpatialNavigationScrollView
        offsetFromStart={120}
        contentContainerStyle={styles.content}
      >
        <ScreenHeader
          size="hero"
          title="Impostazioni"
          subtitle="Configura display, streaming, domini mirror e preferenze di archiviazione"
        />

        <SpatialNavigationView
          direction="vertical"
          style={styles.sectionsContainer}
        >
          {/* 1. Appearance / Theme Customization */}
          <AppearanceSection
            isPikachuActive={isPikachuActive}
            pikachuMode={pikachuMode}
            currentMode={currentMode}
            isCustomizing={isCustomizing}
            handleToggleDefaultTheme={handleToggleDefaultTheme}
            handleTogglePikachuTheme={handleTogglePikachuTheme}
            setIsCustomizing={setIsCustomizing}
            selectedRoleKey={selectedRoleKey}
            setSelectedRoleKey={setSelectedRoleKey}
            getRoleColor={getRoleColor}
            onOpenColorModal={handleOpenColorModal}
            hexInputValue={hexInputValue}
            hexInputRef={hexInputRef}
            handleHexTextChange={handleHexTextChange}
            handleHexSubmit={handleHexSubmit}
            handleResetCurrentThemeDefaults={handleResetCurrentThemeDefaults}
            setCustomHexInput={setCustomHexInput}
            editingColor={editingColor}
            handleSaveCustomColor={handleSaveCustomColor}
            handleResetRoleColor={handleResetRoleColor}
            handleCloseColorModal={() => setEditingColor(null)}
          />

          {/* 2. Video Quality Preference */}
          <QualitySection
            key={`quality-${currentTheme}-${themeRevision}`}
            preferredQuality={settings.preferredQuality}
            onSelectQuality={handleSelectQuality}
          />

          {/* 3. AnimeWorld Mirror Domains */}
          <MirrorSection
            tld={settings.tld}
            customDomain={settings.customDomain}
            onSelectTld={handleSelectTld}
            onSelectCustomDomain={handleSelectCustomDomain}
            onSaveCustomDomain={handleSaveCustomDomain}
            onRemoveCustomDomain={handleRemoveCustomDomain}
            showFeedback={showFeedback}
          />

          {/* 4. Ricerca Settings */}
          <SearchSection
            searchMode={settings.searchMode}
            searchMinChars={settings.searchMinChars}
            searchDebounceMs={settings.searchDebounceMs}
            onSelectSearchMode={handleSelectSearchMode}
            onSelectSearchMinChars={handleSelectSearchMinChars}
            onSelectSearchDebounce={handleSelectSearchDebounce}
          />

          {/* 5. History Auto-Retention & Clear History */}
          <RetentionSection
            key={`retention-${currentTheme}-${themeRevision}`}
            historyRetentionDays={settings.historyRetentionDays}
            onSelectRetention={handleSelectRetention}
            onClearHistory={handleClearHistory}
          />

          {/* 6. Storage Maintenance Actions */}
          <StorageSection
            key={`storage-${currentTheme}-${themeRevision}`}
            onClearCache={handleClearCache}
            onResetAppData={handleResetAppData}
          />

          {/* 7. OTA App Updates */}
          <UpdaterSection
            updateStatus={updateStatus}
            checkingUpdate={checkingUpdate}
            onCheckUpdate={handleCheckUpdate}
            availableUpdate={availableUpdate}
            onApplyUpdate={() => setShowUpdateModal(true)}
          />
        </SpatialNavigationView>
      </SpatialNavigationScrollView>

      <UpdateModal
        visible={showUpdateModal}
        manifest={availableUpdate}
        onClose={() => setShowUpdateModal(false)}
      />
    </TVScreen>
  );
};
