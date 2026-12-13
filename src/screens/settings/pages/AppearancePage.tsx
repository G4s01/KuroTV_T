import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useUnistyles, UnistylesRuntime } from 'react-native-unistyles';
import { AppStorage, StorageKeys } from '@/services';
import {
  applyCustomColors,
  applyOrchidTheme,
  applyPikachuTheme,
  applyRainbowTheme,
  DEFAULT_OLED_COLORS,
  lightTheme,
  oledTheme,
  customTheme,
  ORCHID_DARK_COLORS,
  ORCHID_LIGHT_COLORS,
  PIKACHU_DARK_COLORS,
  PIKACHU_LIGHT_COLORS,
  RAINBOW_DARK_COLORS,
  RAINBOW_LIGHT_COLORS,
  resetThemeToDefaults,
  type ColorKey,
  type ThemeColors,
} from '@/theme';
import {
  AppearanceSection,
  SettingsSubPageShell,
  useSettingsFeedback,
} from '../components';

export const AppearanceSettingsScreen: React.FC = () => {
  const router = useRouter();
  const { rt, theme } = useUnistyles();
  const currentTheme = rt.themeName;
  const currentMode: 'oled' | 'light' =
    currentTheme === 'light' ? 'light' : 'oled';

  const [settings, setSettings] = useState(() => AppStorage.getSettings());
  const [isCustomizing, setIsCustomizing] = useState<boolean>(false);
  const [selectedRoleKey, setSelectedRoleKey] = useState<ColorKey>('primary');
  const [editingColor, setEditingColor] = useState<{
    key: ColorKey;
    label: string;
    currentColor: string;
  } | null>(null);
  const [customHexInput, setCustomHexInput] = useState<string | null>(null);
  const hexInputRef = useRef<any>(null);
  const { feedbackMessage, showFeedback } = useSettingsFeedback(2500);

  useEffect(() => {
    return AppStorage.addStorageListener((updated) => {
      setSettings(updated);
    });
  }, []);

  const isCustomActive =
    settings.themeFamily === 'custom' || currentTheme === 'custom';

  const getRoleColor = (key: ColorKey): string => {
    if (isCustomActive) {
      return String(
        customTheme.colors[key] || theme.colors[key] || theme.colors.background,
      ).toUpperCase();
    }
    const activeColors =
      currentMode === 'light' ? lightTheme.colors : oledTheme.colors;
    return String(
      activeColors[key] || theme.colors[key] || theme.colors.background,
    ).toUpperCase();
  };

  const hexInputValue =
    customHexInput !== null ? customHexInput : getRoleColor(selectedRoleKey);

  const isPikachuColors =
    currentMode === 'light'
      ? getRoleColor('primary') === PIKACHU_LIGHT_COLORS.primary &&
        getRoleColor('focusCard') === PIKACHU_LIGHT_COLORS.focusCard
      : getRoleColor('primary') === PIKACHU_DARK_COLORS.primary &&
        getRoleColor('focusRing') === PIKACHU_DARK_COLORS.focusRing;

  const isOrchidColors =
    currentMode === 'light'
      ? getRoleColor('primary') === ORCHID_LIGHT_COLORS.primary &&
        getRoleColor('focusCard') === ORCHID_LIGHT_COLORS.focusCard
      : getRoleColor('primary') === ORCHID_DARK_COLORS.primary &&
        getRoleColor('focusRing') === ORCHID_DARK_COLORS.focusRing;

  const isRainbowColors =
    currentMode === 'light'
      ? getRoleColor('primary') === RAINBOW_LIGHT_COLORS.primary &&
        getRoleColor('focusRing') === RAINBOW_LIGHT_COLORS.focusRing
      : getRoleColor('primary') === RAINBOW_DARK_COLORS.primary &&
        getRoleColor('focusRing') === RAINBOW_DARK_COLORS.focusRing;

  const isPikachuActive =
    !isCustomActive &&
    (settings.themeFamily === 'pikachu' ||
      (!settings.themeFamily && isPikachuColors));
  const isOrchidActive =
    !isCustomActive &&
    (settings.themeFamily === 'orchid' ||
      (!settings.themeFamily && isOrchidColors));
  const isRainbowActive =
    !isCustomActive &&
    (settings.themeFamily === 'rainbow' ||
      (!settings.themeFamily && isRainbowColors));
  const isDefaultActive =
    !isCustomActive && !isPikachuActive && !isOrchidActive && !isRainbowActive;
  const isOledActive = isDefaultActive && currentMode === 'oled';
  const isLightActive = isDefaultActive && currentMode === 'light';
  const pikachuMode: 'dark' | 'light' = settings.pikachuMode || 'dark';
  const orchidMode: 'dark' | 'light' = settings.orchidMode || 'dark';
  const rainbowMode: 'dark' | 'light' = settings.rainbowMode || 'dark';

  const activateDefaultTheme = (themeName: 'oled' | 'light') => {
    setIsCustomizing(false);
    setEditingColor(null);
    UnistylesRuntime.setTheme(themeName);
    AppStorage.saveSettings({ themeFamily: 'default', themeMode: themeName });
    setSettings((prev) => ({
      ...prev,
      themeFamily: 'default',
      themeMode: themeName,
    }));
    resetThemeToDefaults(themeName);
    setCustomHexInput(null);
    showFeedback(
      `TEMA DEFAULT: ${themeName === 'oled' ? 'OLED BLACK' : 'PURE WHITE'}`,
    );
  };

  const toggleTheme = (themeName: 'oled' | 'light') => {
    activateDefaultTheme(themeName);
  };

  const handleToggleDefaultTheme = () => {
    if (
      isCustomActive ||
      isPikachuActive ||
      isOrchidActive ||
      isRainbowActive
    ) {
      activateDefaultTheme('oled');
    } else {
      toggleTheme(currentMode === 'light' ? 'oled' : 'light');
    }
  };

  const activateCustomTheme = () => {
    UnistylesRuntime.setTheme('custom');
    AppStorage.saveSettings({ themeFamily: 'custom', themeMode: 'custom' });
    setSettings((prev) => ({
      ...prev,
      themeFamily: 'custom',
      themeMode: 'custom',
    }));
    const savedColors = AppStorage.getCustomColors('custom');
    if (savedColors && Object.keys(savedColors).length > 0) {
      applyCustomColors(savedColors);
    } else {
      resetThemeToDefaults('custom');
    }
    setCustomHexInput(null);
    showFeedback('TEMA PERSONALIZZATO ATTIVATO');
  };

  const handleToggleWrench = () => {
    if (!isCustomActive) {
      activateCustomTheme();
      setIsCustomizing(true);
    } else {
      setIsCustomizing((prev) => !prev);
    }
    setCustomHexInput(null);
  };

  const activatePikachuTheme = (pMode: 'dark' | 'light') => {
    setIsCustomizing(false);
    setEditingColor(null);
    const targetTheme = pMode === 'light' ? 'light' : 'oled';
    UnistylesRuntime.setTheme(targetTheme);
    applyPikachuTheme(targetTheme);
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
    showFeedback(
      `TEMA PIKACHU: ${pMode === 'light' ? 'MODALITÀ CHIARA' : 'MODALITÀ SCURA'}`,
    );
  };

  const handleTogglePikachuTheme = () => {
    if (!isPikachuActive) {
      activatePikachuTheme(settings.pikachuMode || 'dark');
    } else {
      const nextMode = (settings.pikachuMode || 'dark') === 'light' ? 'dark' : 'light';
      activatePikachuTheme(nextMode);
    }
  };

  const activateOrchidTheme = (oMode: 'dark' | 'light') => {
    setIsCustomizing(false);
    setEditingColor(null);
    const targetTheme = oMode === 'light' ? 'light' : 'oled';
    UnistylesRuntime.setTheme(targetTheme);
    applyOrchidTheme(targetTheme);
    AppStorage.saveSettings({
      themeFamily: 'orchid',
      themeMode: targetTheme,
      orchidMode: oMode,
    });
    setSettings((prev) => ({
      ...prev,
      themeFamily: 'orchid',
      themeMode: targetTheme,
      orchidMode: oMode,
    }));
    setCustomHexInput(null);
    showFeedback(
      `TEMA ORCHIDEA: ${oMode === 'light' ? 'MODALITÀ ICY' : 'MODALITÀ SCURA'}`,
    );
  };

  const handleToggleOrchidTheme = () => {
    if (!isOrchidActive) {
      activateOrchidTheme(settings.orchidMode || 'dark');
    } else {
      const nextMode = (settings.orchidMode || 'dark') === 'light' ? 'dark' : 'light';
      activateOrchidTheme(nextMode);
    }
  };

  const activateRainbowTheme = (rMode: 'dark' | 'light') => {
    setIsCustomizing(false);
    setEditingColor(null);
    const targetTheme = rMode === 'light' ? 'light' : 'oled';
    UnistylesRuntime.setTheme(targetTheme);
    applyRainbowTheme(targetTheme);
    AppStorage.saveSettings({
      themeFamily: 'rainbow',
      themeMode: targetTheme,
      rainbowMode: rMode,
    });
    setSettings((prev) => ({
      ...prev,
      themeFamily: 'rainbow',
      themeMode: targetTheme,
      rainbowMode: rMode,
    }));
    setCustomHexInput(null);
    showFeedback(
      `TEMA RAINBOW: ${rMode === 'light' ? 'MODALITÀ CHIARA' : 'MODALITÀ SCURA'}`,
    );
  };

  const handleToggleRainbowTheme = () => {
    if (!isRainbowActive) {
      activateRainbowTheme(settings.rainbowMode || 'dark');
    } else {
      const nextMode = (settings.rainbowMode || 'dark') === 'light' ? 'dark' : 'light';
      activateRainbowTheme(nextMode);
    }
  };

  const handleOpenColorModal = (
    key: ColorKey,
    label: string,
    currentColor: string,
  ) => {
    setSelectedRoleKey(key);
    setCustomHexInput(null);
    setEditingColor({ key, label, currentColor });
  };

  const handleSaveCustomColor = (key: ColorKey, hex: string) => {
    const clean = hex.trim().toUpperCase();
    const updated: Partial<ThemeColors> = {
      [key]: clean,
      ...(key === 'primary' ? { accent: clean, primaryHover: clean } : {}),
      ...(key === 'card' ? { surface: clean } : {}),
    };
    if (!isCustomActive) {
      activateCustomTheme();
    }
    AppStorage.setCustomColors('custom', updated as Record<string, string>);
    applyCustomColors(updated);
    setCustomHexInput(null);
    showFeedback(`COLORE ${key.toUpperCase()} AGGIORNATO A ${clean}`);
  };

  const handleResetRoleColor = (key: ColorKey) => {
    const defaultVal = DEFAULT_OLED_COLORS[key];
    const updated: Partial<ThemeColors> = {
      [key]: defaultVal,
      ...(key === 'primary'
        ? { accent: defaultVal, primaryHover: defaultVal }
        : {}),
      ...(key === 'card' ? { surface: defaultVal } : {}),
    };
    const current = { ...AppStorage.getCustomColors('custom') };
    delete current[key];
    if (key === 'primary') {
      delete current.accent;
      delete current.primaryHover;
    }
    if (key === 'card') {
      delete current.surface;
    }
    AppStorage.setObject(StorageKeys.CUSTOM_COLORS_CUSTOM, current);
    applyCustomColors(updated);
    setCustomHexInput(null);
    showFeedback(`RUOLO ${key.toUpperCase()} RIPRISTINATO (${defaultVal})`);
  };

  const handleResetCurrentThemeDefaults = () => {
    resetThemeToDefaults('custom');
    AppStorage.resetCustomColors('custom');
    setCustomHexInput(null);
    showFeedback('TEMA PERSONALIZZATO RIPRISTINATO AI VALORI PREDEFINITI');
  };

  const handleHexTextChange = (text: string) => {
    let clean = text.toUpperCase().replace(/[^0-9A-F#]/g, '');
    if (!clean.startsWith('#')) {
      clean = `#${clean.replace(/#/g, '')}`;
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
    if (!clean.startsWith('#')) {
      clean = `#${clean}`;
    }
    if (/^#[0-9A-F]{3}$/i.test(clean)) {
      clean = `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
    }
    if (/^#[0-9A-F]{6}$/i.test(clean)) {
      handleSaveCustomColor(selectedRoleKey, clean);
    } else {
      setCustomHexInput(null);
      showFeedback('CODICE HEX NON VALIDO');
    }
  };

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
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings' as any);
    }
  };

  return (
    <SettingsSubPageShell
      title="APPARENZA"
      subtitle="TEMA, MODALITÀ CHIARO/SCURO E PERSONALIZZAZIONE COLORI"
      onBack={handleBack}
      feedbackMessage={feedbackMessage}
    >
      <AppearanceSection
        key="appearance"
        isPikachuActive={isPikachuActive}
        pikachuMode={pikachuMode}
        isOrchidActive={isOrchidActive}
        orchidMode={orchidMode}
        isRainbowActive={isRainbowActive}
        rainbowMode={rainbowMode}
        currentMode={currentMode}
        isOledActive={isOledActive}
        isLightActive={isLightActive}
        isCustomActive={isCustomActive}
        isCustomizing={isCustomizing}
        handleToggleDefaultTheme={handleToggleDefaultTheme}
        handleSelectLightTheme={() => activateDefaultTheme('light')}
        handleTogglePikachuTheme={handleTogglePikachuTheme}
        handleToggleOrchidTheme={handleToggleOrchidTheme}
        handleToggleRainbowTheme={handleToggleRainbowTheme}
        handleSelectCustomTheme={activateCustomTheme}
        handleToggleWrench={handleToggleWrench}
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
    </SettingsSubPageShell>
  );
};
