import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { FastForward, CheckCircle, CircleIcon } from 'phosphor-react-native';
import { TVFocusable } from '@/components';
import { SettingsStepper, type SettingsStepperItem } from './SettingsStepper';
import { styles } from '../settings.styles';
import {
  aniSkipModeSteps,
  aniSkipDurationSteps,
  type AniSkipMode,
  type AniSkipSettings,
} from '@/services';

export { aniSkipModeSteps, aniSkipDurationSteps };

export function formatAniSkipAutoDescription(
  settings?: Partial<AniSkipSettings>,
): string {
  const op = settings?.enableOpening ?? true;
  const recap = settings?.enableRecap ?? true;
  const ed = settings?.enableEnding ?? true;

  const items: string[] = [];
  if (op) items.push('OPENING');
  if (recap) items.push('RECAP');
  if (ed) items.push('ENDING');

  if (items.length === 0) {
    return 'NESSUN INTERVALLO SELEZIONATO. SELEZIONA ALMENO UN ELEMENTO DA SALTARE';
  }
  if (items.length === 1) {
    return `SALTA AUTOMATICAMENTE ${items[0]} ALL'INIZIO DELL'INTERVALLO`;
  }
  if (items.length === 2) {
    return `SALTA AUTOMATICAMENTE ${items[0]} E ${items[1]} ALL'INIZIO DELL'INTERVALLO`;
  }
  return `SALTA AUTOMATICAMENTE ${items[0]}, ${items[1]} E ${items[2]} ALL'INIZIO DELL'INTERVALLO`;
}

export function formatAniSkipManualDescription(
  settings?: Partial<AniSkipSettings>,
): string {
  const dur = settings?.buttonDuration;
  if (dur === 0) {
    return "MOSTRA I PULSANTI ANISKIP ('SALTA' / 'PROSSIMO') PER L'INTERA DURATA DELL'INTERVALLO";
  }
  const seconds = typeof dur === 'number' && dur > 0 ? dur : 10;
  return `MOSTRA I PULSANTI ANISKIP ('SALTA' / 'PROSSIMO') PER ${seconds} SECONDI ALL'INIZIO DELL'INTERVALLO`;
}

export interface AniSkipSectionProps {
  settings: AniSkipSettings;
  onUpdateSettings: (settings: Partial<AniSkipSettings>) => void;
  autoFocus?: boolean;
}

export const AniSkipSection: React.FC<AniSkipSectionProps> = ({
  settings,
  onUpdateSettings,
  autoFocus = false,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const selectedModeIndex = Math.max(
    0,
    aniSkipModeSteps.findIndex((s) => s.mode === settings.mode),
  );

  const effectiveDuration =
    typeof settings.buttonDuration === 'number' &&
    Number.isFinite(settings.buttonDuration)
      ? settings.buttonDuration
      : 10;

  let selectedDurationIndex = aniSkipDurationSteps.findIndex(
    (s) => s.duration === effectiveDuration,
  );
  if (selectedDurationIndex === -1) {
    selectedDurationIndex = aniSkipDurationSteps.reduce(
      (closest, curr, idx) => {
        if (curr.duration === 0) return closest;
        const bestVal = aniSkipDurationSteps[closest].duration;
        if (bestVal === 0) return idx;
        return Math.abs(curr.duration - effectiveDuration) <
          Math.abs(bestVal - effectiveDuration)
          ? idx
          : closest;
      },
      1,
    );
  }

  const handleSelectMode = (mode: AniSkipMode) => {
    if (mode !== 'disabled') {
      const hasAnyActive =
        settings.enableOpening || settings.enableEnding || settings.enableRecap;
      if (!hasAnyActive) {
        onUpdateSettings({
          mode,
          enableOpening: true,
          enableEnding: true,
          enableRecap: true,
        });
        return;
      }
    }
    onUpdateSettings({ mode });
  };

  const handleToggleType = (
    key: 'enableOpening' | 'enableEnding' | 'enableRecap',
  ) => {
    const nextVal = !settings[key];
    const nextState = {
      ...settings,
      [key]: nextVal,
    };
    const hasAnyActive =
      nextState.enableOpening ||
      nextState.enableEnding ||
      nextState.enableRecap;

    if (!hasAnyActive) {
      onUpdateSettings({ [key]: nextVal, mode: 'disabled' });
    } else {
      onUpdateSettings({ [key]: nextVal });
    }
  };

  const modeStepperItems = useMemo<SettingsStepperItem<AniSkipMode>[]>(
    () =>
      aniSkipModeSteps.map((s) => ({
        value: s.mode,
        title: s.title,
        subLabel: s.subLabel,
      })),
    [],
  );

  const durationStepperItems = useMemo<SettingsStepperItem<number>[]>(
    () =>
      aniSkipDurationSteps.map((s) => ({
        value: s.duration,
        title: s.title,
        subLabel: s.subLabel,
      })),
    [],
  );

  const modeDescription =
    settings.mode === 'disabled'
      ? 'SALTO DI SIGLE E RECAP COMPLETAMENTE DISATTIVATO'
      : settings.mode === 'auto'
        ? formatAniSkipAutoDescription(settings)
        : formatAniSkipManualDescription(settings);

  return (
    <SpatialNavigationView direction="vertical" style={styles.groupSubSection}>
      <View style={styles.cardHeader}>
        <FastForward size={20} color={theme.colors.primary} weight="duotone" />
        <View style={styles.headerTexts}>
          <Text style={styles.sectionTitle}>ANISKIP</Text>
          <Text style={styles.sectionSubtitle}>
            SALTA OPENING, ENDING E RECAP CON TIMESTAMP VERIFICATI
          </Text>
        </View>
      </View>

      {/* Modalità di salto */}
      <View style={styles.sliderSectionBlock}>
        <Text style={styles.sliderRowTitle}>MODALITÀ DI SALTO</Text>
        <SettingsStepper
          steps={modeStepperItems}
          selectedIndex={selectedModeIndex}
          onSelect={(step) => handleSelectMode(step.value)}
          autoFocusFirst={autoFocus}
          keyPrefix="aniskip-mode"
        />

        <View
          style={[
            styles.aniskipDescBox,
            settings.mode === 'disabled' && styles.aniskipDescBoxInactive,
          ]}
        >
          <Text
            style={[
              styles.aniskipDescText,
              settings.mode === 'disabled' && styles.aniskipDescTextInactive,
            ]}
          >
            {modeDescription}
          </Text>
        </View>
      </View>

      {/* Durata Visibilità Pulsante SALTA / PROSSIMO (solo se MANUALE) */}
      {settings.mode === 'manual' && (
        <View style={styles.sliderSectionBlock}>
          <Text style={styles.sliderRowTitle}>
            {effectiveDuration === 0
              ? 'DURATA PULSANTI ANISKIP: INTERO INTERVALLO'
              : `DURATA PULSANTI ANISKIP: ${effectiveDuration} SECONDI`}
          </Text>
          <SettingsStepper
            steps={durationStepperItems}
            selectedIndex={selectedDurationIndex}
            onSelect={(step) => onUpdateSettings({ buttonDuration: step.value })}
            keyPrefix="aniskip-duration"
          />
        </View>
      )}

      {/* Intervalli Abilitati (solo se modalità != disabled) */}
      {settings.mode !== 'disabled' && (
        <View style={styles.sliderSectionBlock}>
          <Text style={styles.sliderRowTitle}>COSA SALTARE</Text>
          <SpatialNavigationView direction="horizontal" style={styles.toggleRow}>
            {/* Toggle Opening */}
            <TVFocusable
              onSelect={() => handleToggleType('enableOpening')}
              style={styles.toggleItemFocusable}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.toggleItemInner,
                    settings.enableOpening && styles.toggleItemInnerActive,
                    isFocused && styles.buttonInnerFocused,
                  ]}
                >
                  {settings.enableOpening ? (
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
                      settings.enableOpening && styles.toggleItemTextActive,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    OPENING
                  </Text>
                </View>
              )}
            </TVFocusable>

            {/* Toggle Recap */}
            <TVFocusable
              onSelect={() => handleToggleType('enableRecap')}
              style={styles.toggleItemFocusable}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.toggleItemInner,
                    settings.enableRecap && styles.toggleItemInnerActive,
                    isFocused && styles.buttonInnerFocused,
                  ]}
                >
                  {settings.enableRecap ? (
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
                      settings.enableRecap && styles.toggleItemTextActive,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    RECAP
                  </Text>
                </View>
              )}
            </TVFocusable>

            {/* Toggle Ending */}
            <TVFocusable
              onSelect={() => handleToggleType('enableEnding')}
              style={styles.toggleItemFocusable}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.toggleItemInner,
                    settings.enableEnding && styles.toggleItemInnerActive,
                    isFocused && styles.buttonInnerFocused,
                  ]}
                >
                  {settings.enableEnding ? (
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
                      settings.enableEnding && styles.toggleItemTextActive,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    ENDING
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </View>
      )}
    </SpatialNavigationView>
  );
};
