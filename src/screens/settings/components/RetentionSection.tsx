import React, { useMemo } from "react";
import { View, Text } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import {
  ClockCounterClockwise,
  MagnifyingGlass,
  Trash,
  CheckCircle,
} from "phosphor-react-native";
import { TVFocusable } from "@/components";
import { SettingsStepper, type SettingsStepperItem } from "./SettingsStepper";
import { styles } from "../settings.styles";
import type { HistoryRetentionDays } from "@/services";

export const retentionSteps: {
  days: HistoryRetentionDays;
  title: string;
  subLabel: string;
}[] = [
  { days: -1, title: 'OFF', subLabel: 'DISATTIVATA' },
  { days: 30, title: '30 GG', subLabel: '1 MESE' },
  { days: 60, title: '60 GG', subLabel: '2 MESI' },
  { days: 90, title: '90 GG', subLabel: '3 MESI' },
  { days: 180, title: '180 GG', subLabel: '6 MESI' },
  { days: 0, title: 'ILLIMITATA', subLabel: 'NESSUNA SCADENZA' },
];

export const searchRetentionSteps: {
  days: HistoryRetentionDays;
  title: string;
  subLabel: string;
}[] = [
  { days: -1, title: 'OFF', subLabel: 'DISATTIVATA' },
  { days: 30, title: '30 GG', subLabel: '1 MESE' },
  { days: 60, title: '60 GG', subLabel: '2 MESI' },
  { days: 90, title: '90 GG', subLabel: '3 MESI' },
  { days: 0, title: 'ILLIMITATA', subLabel: 'NESSUNA SCADENZA' },
];

export interface RetentionSectionProps {
  historyRetentionDays: HistoryRetentionDays;
  searchHistoryRetentionDays?: HistoryRetentionDays;
  onSelectRetention: (days: HistoryRetentionDays) => void;
  onSelectSearchRetention?: (days: HistoryRetentionDays) => void;
  onClearHistory: () => void;
  onClearSearchHistory?: () => void;
  isPikachuActive?: boolean;
  historyNotice?: string | null;
  searchHistoryNotice?: string | null;
  autoFocus?: boolean;
}

interface HistoryRetentionCardProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  steps: readonly SettingsStepperItem<HistoryRetentionDays>[];
  selectedIndex: number;
  onSelectDays: (days: HistoryRetentionDays) => void;
  onClear?: () => void;
  clearAccessibilityLabel: string;
  isPikachuActive?: boolean;
  notice?: string | null;
  autoFocusFirst?: boolean;
  keyPrefix: string;
}

const HistoryRetentionCard: React.FC<HistoryRetentionCardProps> = ({
  title,
  subtitle,
  icon,
  steps,
  selectedIndex,
  onSelectDays,
  onClear,
  clearAccessibilityLabel,
  isPikachuActive,
  notice,
  autoFocusFirst = false,
  keyPrefix,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  return (
    <SpatialNavigationView direction="vertical" style={styles.cardSection}>
      <View style={styles.cardHeader}>
        {icon}
        <View style={styles.headerTexts}>
          <Text style={styles.sectionTitle}>{title}</Text>
          <Text style={styles.sectionSubtitle}>{subtitle}</Text>
        </View>
      </View>

      <SpatialNavigationView direction="horizontal" style={styles.retentionMainRow}>
        <SettingsStepper
          steps={steps}
          selectedIndex={selectedIndex}
          onSelect={(step) => onSelectDays(step.value)}
          autoFocusFirst={autoFocusFirst}
          wrapInSpatialRow={false}
          containerStyle={styles.retentionStepperContainer}
          keyPrefix={keyPrefix}
        />

        <View style={styles.retentionActionDivider} />

        <TVFocusable
          onSelect={onClear}
          accessibilityLabel={clearAccessibilityLabel}
          style={styles.retentionTrashButton}
          focusedStyle={styles.noOuterBorderFocused}
        >
          {({ isFocused }) => (
            <View
              style={[
                styles.retentionTrashInner,
                isFocused && styles.buttonInnerFocused,
              ]}
            >
              <Trash
                size={18}
                weight="duotone"
                color={
                  isFocused
                    ? theme.colors.text
                    : isPikachuActive
                      ? theme.colors.primary
                      : theme.colors.error
                }
              />
            </View>
          )}
        </TVFocusable>
      </SpatialNavigationView>

      {notice ? (
        <View style={styles.kuroSyncNoticeBox}>
          <CheckCircle size={16} color={theme.colors.primary} weight="fill" />
          <Text style={styles.kuroSyncNoticeText}>{notice}</Text>
        </View>
      ) : null}
    </SpatialNavigationView>
  );
};

export const RetentionSection: React.FC<RetentionSectionProps> = ({
  historyRetentionDays,
  searchHistoryRetentionDays = 90,
  onSelectRetention,
  onSelectSearchRetention,
  onClearHistory,
  onClearSearchHistory,
  isPikachuActive,
  historyNotice,
  searchHistoryNotice,
  autoFocus = false,
}) => {
  const { theme, rt } = useUnistyles();
  // Subscribe to theme updates explicitly for reactive styling across themes
  void rt.themeName;

  const selectedRetentionIndex = Math.max(
    0,
    retentionSteps.findIndex((s) => s.days === historyRetentionDays),
  );

  const effectiveSearchDays = searchHistoryRetentionDays ?? 90;
  const foundSearchIndex = searchRetentionSteps.findIndex(
    (s) => s.days === effectiveSearchDays,
  );
  const selectedSearchRetentionIndex =
    foundSearchIndex >= 0 ? foundSearchIndex : 3;

  const watchStepperItems = useMemo<SettingsStepperItem<HistoryRetentionDays>[]>(
    () =>
      retentionSteps.map((s) => ({
        value: s.days,
        title: s.title,
        subLabel: s.subLabel,
      })),
    [],
  );

  const searchStepperItems = useMemo<SettingsStepperItem<HistoryRetentionDays>[]>(
    () =>
      searchRetentionSteps.map((s) => ({
        value: s.days,
        title: s.title,
        subLabel: s.subLabel,
      })),
    [],
  );

  const watchSubtitle =
    historyRetentionDays === -1
      ? "DISATTIVATA • NASCOSTA DALLA BARRA LATERALE"
      : historyRetentionDays === 0
        ? "CONSERVAZIONE ILLIMITATA • NESSUNA SCADENZA AUTOMATICA"
        : `CONSERVAZIONE: ${historyRetentionDays} GIORNI • PULIZIA AUTOMATICA EPISODI`;

  const searchSubtitle =
    effectiveSearchDays === -1
      ? "DISATTIVATA • RICERCHE NON SALVATE NELLA CRONOLOGIA"
      : effectiveSearchDays === 0
        ? "CONSERVAZIONE ILLIMITATA • NESSUNA SCADENZA AUTOMATICA"
        : `CONSERVAZIONE: ${effectiveSearchDays} GIORNI • PULIZIA AUTOMATICA RICERCHE`;

  return (
    <>
      <HistoryRetentionCard
        key="watch-history-card"
        title="CRONOLOGIA VISIONI"
        subtitle={watchSubtitle}
        icon={
          <ClockCounterClockwise
            size={20}
            color={theme.colors.primary}
            weight="duotone"
          />
        }
        steps={watchStepperItems}
        selectedIndex={selectedRetentionIndex}
        onSelectDays={onSelectRetention}
        onClear={onClearHistory}
        clearAccessibilityLabel="CANCELLA CRONOLOGIA VISIONI"
        isPikachuActive={isPikachuActive}
        notice={historyNotice}
        autoFocusFirst={autoFocus}
        keyPrefix="watch"
      />

      <HistoryRetentionCard
        key="search-history-card"
        title="CRONOLOGIA RICERCHE"
        subtitle={searchSubtitle}
        icon={
          <MagnifyingGlass
            size={20}
            color={theme.colors.primary}
            weight="duotone"
          />
        }
        steps={searchStepperItems}
        selectedIndex={selectedSearchRetentionIndex}
        onSelectDays={(days) => onSelectSearchRetention?.(days)}
        onClear={onClearSearchHistory}
        clearAccessibilityLabel="CANCELLA CRONOLOGIA RICERCHE"
        isPikachuActive={isPikachuActive}
        notice={searchHistoryNotice}
        keyPrefix="search"
      />
    </>
  );
};
