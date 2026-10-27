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
}

export const StorageSection: React.FC<StorageSectionProps> = ({
  onClearCache,
  onResetAppData,
}) => {
  const { theme } = useUnistyles();

  return (
    <View style={styles.cardSection}>
      <View style={styles.cardHeader}>
        <View style={styles.iconCircle}>
          <Broom size={22} color={theme.colors.primary} weight="duotone" />
        </View>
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
        >
          {({ isFocused }) => (
            <View style={styles.actionButtonContent}>
              <Broom
                size={20}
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
          )}
        </TVFocusable>

        {onResetAppData && (
          <TVFocusable
            onSelect={onResetAppData}
            style={styles.actionButtonDanger}
          >
            {({ isFocused }) => (
              <View style={styles.actionButtonContent}>
                <ArrowCounterClockwise
                  size={20}
                  color={isFocused ? theme.colors.text : theme.colors.error}
                  weight="duotone"
                />
                <Text
                  style={[
                    styles.actionButtonDangerText,
                    isFocused && styles.textFocused,
                  ]}
                >
                  RESET DATI APP
                </Text>
              </View>
            )}
          </TVFocusable>
        )}
      </SpatialNavigationView>
    </View>
  );
};
