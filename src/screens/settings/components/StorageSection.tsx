import React from "react";
import { View, Text } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import { Broom, ArrowCounterClockwise } from "phosphor-react-native";
import { TVFocusable } from "@/components";
import { styles } from "../settings.styles";

export interface StorageSectionProps {
  onClearCache: () => void;
  onResetAppData?: () => void;
  onClearHistory?: () => void;
  isPikachuActive?: boolean;
}

export const StorageSection: React.FC<StorageSectionProps> = ({
  onClearCache,
  onResetAppData,
  isPikachuActive,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  return (
    <SpatialNavigationView direction="vertical" style={styles.groupSubSection}>
      <View style={styles.cardHeader}>
        <Broom size={20} color={theme.colors.primary} weight="duotone" />
        <View style={styles.headerTexts}>
          <Text style={styles.sectionTitle}>ARCHIVIO</Text>
          <Text style={styles.sectionSubtitle}>
            SVUOTA LA CACHE O RIPRISTINA I DATI DELL&apos;APPLICAZIONE
          </Text>
        </View>
      </View>

      <SpatialNavigationView direction="horizontal" style={styles.row}>
        <TVFocusable
          onSelect={onClearCache}
          style={styles.actionButtonSecondary}
          focusedStyle={styles.noOuterBorderFocused}
        >
          {({ isFocused }) => (
            <View
              style={[
                styles.actionButtonSecondaryInner,
                isFocused && styles.buttonInnerFocused,
              ]}
            >
              <View style={styles.actionButtonContent}>
                <Broom
                  size={16}
                  color={
                    isFocused ? theme.colors.text : theme.colors.textSecondary
                  }
                  weight="duotone"
                />
                <Text
                  style={[
                    styles.actionButtonText,
                    isFocused && styles.textFocused,
                  ]}
                >
                  SVUOTA CACHE
                </Text>
              </View>
            </View>
          )}
        </TVFocusable>

        {onResetAppData && (
          <TVFocusable
            onSelect={onResetAppData}
            style={styles.actionButtonDanger}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.actionButtonDangerInner,
                  isPikachuActive && { borderColor: theme.colors.primary },
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                <View style={styles.actionButtonContent}>
                  <ArrowCounterClockwise
                    size={16}
                    color={
                      isFocused
                        ? theme.colors.text
                        : isPikachuActive
                          ? theme.colors.primary
                          : theme.colors.error
                    }
                    weight="duotone"
                  />
                  <Text
                    style={[
                      styles.actionButtonDangerText,
                      isPikachuActive && { color: theme.colors.primary },
                      isFocused && styles.textFocused,
                    ]}
                  >
                    RESET DATI APP
                  </Text>
                </View>
              </View>
            )}
          </TVFocusable>
        )}
      </SpatialNavigationView>
    </SpatialNavigationView>
  );
};
