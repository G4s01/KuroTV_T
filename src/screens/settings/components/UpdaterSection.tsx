import React, { useEffect } from "react";
import { View, Text, ActivityIndicator, ScrollView } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import {
  Info,
  ArrowsClockwise,
  ArrowCircleUp,
  Sparkle,
} from "phosphor-react-native";
import { TVFocusable } from "@/components";
import { styles } from "../settings.styles";
import { UpdaterService, type UpdateManifest } from "@/services";

export const DEFAULT_CHANGELOG = `• Nuova interfaccia a slider per le impostazioni di ricerca (modalità, min lettere 1-5, debounce 250-1500ms).
• Ottimizzazioni stili grafici e pulizia ombre sui selettori a timeline.
• Prestazioni elevate su Android TV e navigazione D-Pad ottimizzata.`;

export interface UpdaterSectionProps {
  updateStatus: string;
  checkingUpdate: boolean;
  onCheckUpdate: () => void;
  availableUpdate?: UpdateManifest | null;
  onApplyUpdate?: () => void;
}

export const UpdaterSection: React.FC<UpdaterSectionProps> = ({
  updateStatus,
  checkingUpdate,
  onCheckUpdate,
  availableUpdate,
  onApplyUpdate,
}) => {
  const { theme } = useUnistyles();

  const currentVersion = UpdaterService.getCurrentVersion();
  const currentVersionCode = UpdaterService.getCurrentVersionCode();
  const isUpdateAvailable = Boolean(availableUpdate);

  // Pulse animation when an update is available
  const pulseAnim = useSharedValue(0);

  useEffect(() => {
    if (isUpdateAvailable) {
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 900 }),
          withTiming(0, { duration: 900 }),
        ),
        -1,
        true,
      );
    } else {
      pulseAnim.value = 0;
    }
  }, [isUpdateAvailable, pulseAnim]);

  const animatedGlowStyle = useAnimatedStyle(() => {
    if (!isUpdateAvailable) return { opacity: 0 };
    return {
      opacity: 0.25 + pulseAnim.value * 0.55,
    };
  });

  const animatedBadgeStyle = useAnimatedStyle(() => {
    if (!isUpdateAvailable) return { opacity: 0 };
    return {
      opacity: 0.75 + pulseAnim.value * 0.25,
      transform: [{ scale: 1 + pulseAnim.value * 0.05 }],
    };
  });

  const displayChangelog =
    availableUpdate?.releaseNotes?.trim() || DEFAULT_CHANGELOG;

  return (
    <SpatialNavigationView direction="vertical" style={styles.cardSection}>
      {/* Prima riga: Icona e Titolo Sezione */}
      <View style={styles.cardHeader}>
        <View style={styles.iconCircle}>
          <Info
            size={22}
            color={theme.colors.primary}
            weight="duotone"
          />
        </View>
        <View style={styles.headerTexts}>
          <Text style={styles.sectionTitle}>VERSIONE</Text>
          <Text style={styles.sectionSubtitle}>
            Dettagli build, note di rilascio e verifica aggiornamenti KuroTV
          </Text>
        </View>
      </View>

      {/* Card Wrapper Contenuti Versione & Changelog */}
      <View
        style={[
          styles.versionCard,
          isUpdateAvailable && styles.versionCardActiveUpdate,
        ]}
      >
        {isUpdateAvailable && (
          <Animated.View
            style={[styles.updateGlowBorder, animatedGlowStyle]}
          />
        )}

        {/* Intestazione Card: Versione/Build a sinistra, Pulsante a destra */}
        <View style={styles.versionCardHeader}>
          <View style={styles.versionHeaderLeft}>
            <Text style={styles.versionAppTitle}>
              {`KuroTV v${currentVersion}`}
            </Text>
            <Text style={styles.versionBuildText}>
              {`Build ${currentVersionCode} • Canale Release`}
            </Text>

            {isUpdateAvailable ? (
              <Animated.View style={[styles.updateBadge, animatedBadgeStyle]}>
                <Sparkle
                  size={14}
                  color={theme.colors.warning}
                  weight="fill"
                />
                <Text style={styles.updateBadgeText}>
                  {`Nuova v${availableUpdate?.version} disponibile!`}
                </Text>
              </Animated.View>
            ) : updateStatus && updateStatus !== "Nessun controllo effettuato" ? (
              <Text style={styles.versionStatusText}>{updateStatus}</Text>
            ) : null}
          </View>

          <View style={styles.versionHeaderRight}>
            <TVFocusable
              onSelect={
                isUpdateAvailable
                  ? onApplyUpdate || onCheckUpdate
                  : onCheckUpdate
              }
              style={styles.updateButton}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) =>
                checkingUpdate ? (
                  <View
                    style={[
                      styles.updateButtonInner,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <ActivityIndicator
                      size="small"
                      color={theme.colors.primary}
                    />
                    <Text
                      style={[
                        styles.updateButtonText,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      VERIFICA...
                    </Text>
                  </View>
                ) : isUpdateAvailable ? (
                  <View
                    style={[
                      styles.updateButtonInner,
                      styles.updateButtonInnerAvailable,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <ArrowCircleUp
                      size={20}
                      weight="fill"
                      color={
                        isFocused
                          ? theme.colors.focusRing
                          : theme.colors.background
                      }
                    />
                    <Text
                      style={[
                        styles.updateButtonText,
                        styles.updateButtonTextAvailable,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      AGGIORNA
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.updateButtonInner,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <ArrowsClockwise
                      size={18}
                      weight="bold"
                      color={
                        isFocused
                          ? theme.colors.focusRing
                          : theme.colors.primary
                      }
                    />
                    <Text
                      style={[
                        styles.updateButtonText,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      VERIFICA
                    </Text>
                  </View>
                )
              }
            </TVFocusable>
          </View>
        </View>

        {/* Separatore */}
        <View style={styles.versionCardDivider} />

        {/* Changelog della versione più recente */}
        <View style={styles.changelogSection}>
          <View style={styles.changelogHeader}>
            <Sparkle
              size={16}
              color={theme.colors.primary}
              weight="duotone"
            />
            <Text style={styles.changelogTitle}>
              {isUpdateAvailable
                ? `NOTE DI RILASCIO (v${availableUpdate?.version}):`
                : `NOTE DI RILASCIO ATTUALI (v${currentVersion}):`}
            </Text>
          </View>
          <ScrollView
            style={styles.changelogContainer}
            contentContainerStyle={styles.changelogContent}
            nestedScrollEnabled
          >
            <Text style={styles.changelogText}>{displayChangelog}</Text>
          </ScrollView>
        </View>
      </View>
    </SpatialNavigationView>
  );
};
