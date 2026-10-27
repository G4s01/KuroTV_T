import React from "react";
import { View, Text } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import { ClockCounterClockwise, Trash } from "phosphor-react-native";
import { TVFocusable } from "@/components";
import { styles } from "../settings.styles";
import type { HistoryRetentionDays } from "@/services";

export const retentionSteps: {
  days: HistoryRetentionDays;
  title: string;
  subLabel: string;
}[] = [
  { days: 30, title: '30 GG', subLabel: '1 MESE' },
  { days: 60, title: '60 GG', subLabel: '2 MESI' },
  { days: 90, title: '90 GG', subLabel: '3 MESI' },
  { days: 180, title: '180 GG', subLabel: '6 MESI' },
  { days: 0, title: 'ILLIMITATA', subLabel: 'NESSUNA SCADENZA' },
];

export interface RetentionSectionProps {
  historyRetentionDays: HistoryRetentionDays;
  onSelectRetention: (days: HistoryRetentionDays) => void;
  onClearHistory: () => void;
}

export const RetentionSection: React.FC<RetentionSectionProps> = ({
  historyRetentionDays,
  onSelectRetention,
  onClearHistory,
}) => {
  const { theme, rt } = useUnistyles();
  // Subscribe to theme updates explicitly for reactive styling across themes
  const _themeName = rt.themeName;

  const selectedRetentionIndex = Math.max(
    0,
    retentionSteps.findIndex((s) => s.days === historyRetentionDays),
  );

  return (
    <SpatialNavigationView direction="vertical" style={styles.cardSection}>
      <View style={styles.cardHeader}>
        <View style={styles.iconCircle}>
          <ClockCounterClockwise
            size={22}
            color={theme.colors.primary}
            weight="duotone"
          />
        </View>
        <View style={styles.headerTexts}>
          <Text style={styles.sectionTitle}>CRONOLOGIA</Text>
          <Text style={styles.sectionSubtitle}>
            {historyRetentionDays === 0
              ? "CONSERVAZIONE ILLIMITATA • NESSUNA SCADENZA AUTOMATICA"
              : `CONSERVAZIONE: ${historyRetentionDays} GIORNI • RIMOZIONE AUTOMATICA DEGLI EPISODI OBSOLETI`}
          </Text>
        </View>
      </View>

      <SpatialNavigationView direction="horizontal" style={styles.retentionMainRow}>
        {/* Stepper Timeline */}
        <View style={styles.retentionStepperContainer}>
          <View style={styles.stepperTrackBackground}>
            <View
              style={[
                styles.stepperTrackFill,
                {
                  width: `${(selectedRetentionIndex / (retentionSteps.length - 1)) * 100}%`,
                },
              ]}
            />
          </View>

          <View style={styles.stepperRow}>
            {retentionSteps.map((item, idx) => {
              const isSelected = historyRetentionDays === item.days;
              const isPassed = idx <= selectedRetentionIndex;
              return (
                <TVFocusable
                  key={item.days}
                  onSelect={() => onSelectRetention(item.days)}
                  style={styles.stepperItemFocusable}
                  focusedStyle={styles.noOuterBorderFocused}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.stepperItemInner,
                        isSelected && styles.stepperItemInnerSelected,
                        isFocused && styles.buttonInnerFocused,
                      ]}
                    >
                      <View
                        style={[
                          styles.stepperIndicator,
                          isPassed && styles.stepperIndicatorPassed,
                          isSelected && styles.stepperIndicatorSelected,
                          isFocused && styles.stepperIndicatorFocused,
                        ]}
                      >
                        {isSelected && (
                          <View style={styles.stepperIndicatorDot} />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.stepperTitle,
                          isSelected && styles.stepperTitleSelected,
                          isFocused && styles.textFocused,
                        ]}
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={[
                          styles.stepperSubLabel,
                          isSelected && styles.stepperSubLabelSelected,
                          isFocused && styles.textFocused,
                        ]}
                      >
                        {item.subLabel}
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              );
            })}
          </View>
        </View>

        {/* Separatore visivo */}
        <View style={styles.retentionActionDivider} />

        {/* Pulsante Cestino a Parte per Eliminare la Cronologia */}
        <TVFocusable
          onSelect={onClearHistory}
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
                size={22}
                weight="duotone"
                color={isFocused ? theme.colors.text : theme.colors.error}
              />
            </View>
          )}
        </TVFocusable>
      </SpatialNavigationView>
    </SpatialNavigationView>
  );
};
