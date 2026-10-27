import React from "react";
import { View, Text } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import { FilmSlate } from "phosphor-react-native";
import { TVFocusable } from "@/components";
import { styles } from "../settings.styles";
import type { PreferredQuality } from "@/services";

export const qualitySteps: {
  quality: PreferredQuality;
  title: string;
  subLabel: string;
}[] = [
  { quality: 'auto', title: 'AUTO', subLabel: 'ADATTIVA' },
  { quality: '360p', title: '360P', subLabel: 'SD' },
  { quality: '480p', title: '480P', subLabel: 'SD' },
  { quality: '720p', title: '720P', subLabel: 'HD' },
  { quality: '1080p', title: '1080P...MASSIMA', subLabel: 'FHD' },
];

export interface QualitySectionProps {
  preferredQuality: PreferredQuality;
  onSelectQuality: (quality: PreferredQuality) => void;
}

export const QualitySection: React.FC<QualitySectionProps> = ({
  preferredQuality,
  onSelectQuality,
}) => {
  const { theme } = useUnistyles();

  const selectedQualityIndex = Math.max(
    0,
    qualitySteps.findIndex((s) => s.quality === preferredQuality),
  );

  return (
    <View style={styles.cardSection}>
      <View style={styles.cardHeader}>
        <View style={styles.iconCircle}>
          <FilmSlate size={22} color={theme.colors.primary} weight="duotone" />
        </View>
        <View style={styles.headerTexts}>
          <Text style={styles.sectionTitle}>Qualità Video</Text>
          <Text style={styles.sectionSubtitle}>
            {`Risoluzione attiva: ${preferredQuality.toUpperCase()} • Preferenza automatica per flussi HLS e MP4`}
          </Text>
        </View>
      </View>

      <View style={styles.stepperContainer}>
        <View style={styles.stepperTrackBackground}>
          <View
            style={[
              styles.stepperTrackFill,
              {
                width: `${(selectedQualityIndex / (qualitySteps.length - 1)) * 100}%`,
              },
            ]}
          />
        </View>

        <SpatialNavigationView
          direction="horizontal"
          style={styles.stepperRow}
        >
          {qualitySteps.map((item, idx) => {
            const isSelected = preferredQuality === item.quality;
            const isPassed = idx <= selectedQualityIndex;
            return (
              <TVFocusable
                key={item.quality}
                onSelect={() => onSelectQuality(item.quality)}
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
        </SpatialNavigationView>
      </View>
    </View>
  );
};
