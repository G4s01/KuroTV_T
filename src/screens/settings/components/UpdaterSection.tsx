import React, { useEffect, useState } from "react";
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
  DownloadSimple,
  CheckCircle,
  WarningCircle,
  Package,
} from "phosphor-react-native";
import { TVFocusable } from "@/components";
import { styles } from "../settings.styles";
import {
  UpdaterService,
  formatBytes,
  getDeviceSupportedAbis,
  type UpdateManifest,
  type DownloadProgress,
} from "@/services";
import { CURRENT_CHANGELOG, formatChangelog } from "@/constants/changelog";

export const DEFAULT_CHANGELOG = formatChangelog(CURRENT_CHANGELOG);

export type InlineUpdateState =
  | "idle"
  | "checking"
  | "up-to-date"
  | "available"
  | "downloading"
  | "downloaded"
  | "error";

export interface UpdaterSectionProps {
  updateStatus: string;
  checkingUpdate: boolean;
  onCheckUpdate: () => void;
  availableUpdate?: UpdateManifest | null;
  onApplyUpdate?: () => void;
  otaState?: InlineUpdateState;
  otaError?: string | null;
  downloadProgress?: DownloadProgress | null;
  onStartDownload?: () => void;
  onInstallApk?: () => void;
  showTechSpecs?: boolean;
  autoFocus?: boolean;
}

export const UpdaterSection: React.FC<UpdaterSectionProps> = ({
  updateStatus,
  checkingUpdate,
  onCheckUpdate,
  availableUpdate,
  onApplyUpdate,
  otaState,
  otaError,
  downloadProgress,
  onStartDownload,
  onInstallApk,
  showTechSpecs = true,
  autoFocus = false,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const currentVersion = UpdaterService.getCurrentVersion();
  const currentVersionCode = UpdaterService.getCurrentVersionCode();
  const currentAbi = (getDeviceSupportedAbis()[0] || "arm64-v8a").toUpperCase();
  const isUpdateAvailable = Boolean(availableUpdate);

  const [manualChangelogTab, setManualChangelogTab] = useState<
    "new" | "current" | null
  >(null);
  const changelogTab: "new" | "current" = isUpdateAvailable
    ? (manualChangelogTab ?? "new")
    : "current";
  const setChangelogTab = setManualChangelogTab;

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

  const resolvedOtaState: InlineUpdateState =
    otaState ??
    (checkingUpdate
      ? "checking"
      : isUpdateAvailable
        ? "available"
        : "idle");

  const displayChangelog =
    isUpdateAvailable && changelogTab === "new"
      ? availableUpdate?.releaseNotes?.trim() ||
        "NESSUNA NOTA DI RILASCIO DISPONIBILE."
      : DEFAULT_CHANGELOG;

  return (
    <SpatialNavigationView
      direction="vertical"
      style={
        isUpdateAvailable ? styles.versionCardActiveUpdate : styles.versionCard
      }
    >
      {isUpdateAvailable && (
        <Animated.View
          style={[styles.updateGlowBorder, animatedGlowStyle]}
        />
      )}

      {/* Intestazione Singola Card Glass: Versione/Build a sinistra, Pulsante a destra */}
      <View style={styles.versionCardHeader}>
        <View style={styles.versionHeaderLeft}>
          <View style={styles.versionTitleRow}>
            <Info size={20} color={theme.colors.primary} weight="duotone" />
            <Text style={styles.versionAppTitle}>
              INFORMAZIONI • VERSIONE
            </Text>
          </View>
          <Text style={styles.versionBuildText}>
            {`V${currentVersion} • BUILD ${currentVersionCode} • CANALE RELEASE`}
          </Text>

          {isUpdateAvailable ? (
            <Animated.View style={[styles.updateBadge, animatedBadgeStyle]}>
              <Sparkle
                size={13}
                color={theme.colors.warning}
                weight="fill"
              />
              <Text style={styles.updateBadgeText}>
                {`NUOVA V${availableUpdate?.version} DISPONIBILE!`}
              </Text>
            </Animated.View>
          ) : updateStatus && updateStatus !== "Nessun controllo effettuato" ? (
            <Text style={styles.versionStatusText}>{updateStatus}</Text>
          ) : null}
        </View>

        <View style={styles.versionHeaderRight}>
          <TVFocusable
            autoFocus={autoFocus}
            onSelect={
              isUpdateAvailable
                ? onStartDownload || onApplyUpdate || onCheckUpdate
                : onCheckUpdate
            }
            style={styles.updateButton}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) =>
              resolvedOtaState === "checking" ? (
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
                    size={16}
                    weight="fill"
                    color={
                      isFocused
                        ? theme.colors.focusRing
                        : theme.colors.textOnPrimary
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
                    size={16}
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

      {/* Tabella Specifica Tecnica */}
      {showTechSpecs && (
        <View style={styles.infoTable}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>NOME</Text>
            <Text style={styles.infoValue}>KUROTV ANDROID TV</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>STACK</Text>
            <Text style={styles.infoValue}>EXPO SDK 58 (RN 0.88)</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>PACKAGE</Text>
            <Text style={styles.infoValue}>com.kurotv.app</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>VERSIONE</Text>
            <Text style={styles.infoValue}>
              V{currentVersion} (BUILD {currentVersionCode})
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>ARCHITETTURA</Text>
            <Text style={styles.infoValue}>{currentAbi}</Text>
          </View>
        </View>
      )}

      {/* Separatore */}
      <View style={styles.versionCardDivider} />

      {/* Changelog (Corrente o Futuro con Tab Switcher) */}
      <View style={styles.changelogSection}>
        <View style={styles.changelogHeader}>
          <Sparkle
            size={14}
            color={theme.colors.primary}
            weight="duotone"
          />
          <Text style={[styles.changelogTitle, { flex: 1 }]}>
            {isUpdateAvailable && changelogTab === "new"
              ? `NOTE DI RILASCIO (V${availableUpdate?.version}):`
              : `NOTE DI RILASCIO ATTUALI (V${currentVersion}):`}
          </Text>

          {isUpdateAvailable ? (
            <SpatialNavigationView
              direction="horizontal"
              style={styles.changelogTabSwitch}
            >
              <TVFocusable
                onSelect={() => setChangelogTab("new")}
                style={styles.changelogTabBtn}
                focusedStyle={styles.noOuterBorderFocused}
                accessibilityLabel="CHANGELOG NUOVA VERSIONE"
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.changelogTabBtnInner,
                      changelogTab === "new" && styles.changelogTabBtnInnerActive,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <Text
                      style={[
                        styles.changelogTabBtnText,
                        changelogTab === "new" &&
                          styles.changelogTabBtnTextActive,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      NUOVA V{availableUpdate?.version}
                    </Text>
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                onSelect={() => setChangelogTab("current")}
                style={styles.changelogTabBtn}
                focusedStyle={styles.noOuterBorderFocused}
                accessibilityLabel="CHANGELOG VERSIONE CORRENTE"
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.changelogTabBtnInner,
                      changelogTab === "current" &&
                        styles.changelogTabBtnInnerActive,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <Text
                      style={[
                        styles.changelogTabBtnText,
                        changelogTab === "current" &&
                          styles.changelogTabBtnTextActive,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      CORRENTE
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>
          ) : null}
        </View>

        <ScrollView
          style={styles.changelogContainer}
          contentContainerStyle={styles.changelogContent}
          nestedScrollEnabled
        >
          <Text style={styles.changelogText}>{displayChangelog}</Text>
        </ScrollView>
      </View>

      {/* Stato Inline OTA Updater */}
      {resolvedOtaState === "downloading" ? (
        <View style={styles.downloadProgressWrapper}>
          <Text style={styles.downloadProgressText}>
            SCARICAMENTO APK: {downloadProgress?.percentage || 0}%
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressBar,
                { width: `${downloadProgress?.percentage || 0}%` },
              ]}
            />
          </View>
          {downloadProgress ? (
            <Text style={styles.bytesText}>
              {formatBytes(downloadProgress.totalBytesWritten)} /{" "}
              {formatBytes(downloadProgress.totalBytesExpectedToWrite)}
            </Text>
          ) : null}
        </View>
      ) : resolvedOtaState === "downloaded" ? (
        <View style={[styles.inlineStatusBox, styles.inlineStatusBoxSuccess]}>
          <View style={styles.inlineStatusRow}>
            <CheckCircle
              size={18}
              color={theme.colors.success}
              weight="fill"
            />
            <Text
              style={[styles.inlineStatusText, styles.inlineStatusTextSuccess]}
            >
              APK SCARICATO CON SUCCESSO!
            </Text>
          </View>
          <SpatialNavigationView
            direction="horizontal"
            style={styles.kuroSyncActionsRow}
          >
            <TVFocusable
              onSelect={onInstallApk}
              style={styles.kuroSyncButtonFocusable}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.kuroSyncButtonInnerPrimary,
                    isFocused && styles.buttonInnerFocused,
                  ]}
                >
                  <Package
                    size={16}
                    weight="bold"
                    color={
                      isFocused ? theme.colors.focusRing : theme.colors.primary
                    }
                  />
                  <Text
                    style={[
                      styles.kuroSyncButtonTextPrimary,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    INSTALLA ORA
                  </Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={onCheckUpdate}
              style={styles.kuroSyncButtonFocusable}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.kuroSyncButtonInnerSecondary,
                    isFocused && styles.buttonInnerFocused,
                  ]}
                >
                  <ArrowsClockwise
                    size={16}
                    weight="bold"
                    color={
                      isFocused ? theme.colors.text : theme.colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.kuroSyncButtonTextSecondary,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    VERIFICA NUOVAMENTE
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </View>
      ) : resolvedOtaState === "up-to-date" ? (
        <View style={[styles.inlineStatusBox, styles.inlineStatusBoxSuccess]}>
          <View style={styles.inlineStatusRow}>
            <CheckCircle
              size={18}
              color={theme.colors.success}
              weight="fill"
            />
            <Text
              style={[styles.inlineStatusText, styles.inlineStatusTextSuccess]}
            >
              APP AGGIORNATA ALL&apos;ULTIMA VERSIONE (V{currentVersion})
            </Text>
          </View>
        </View>
      ) : resolvedOtaState === "available" && availableUpdate ? (
        <View style={styles.inlineStatusBox}>
          <View style={styles.inlineStatusRow}>
            <ArrowCircleUp
              size={18}
              color={theme.colors.primary}
              weight="fill"
            />
            <Text style={styles.inlineStatusText}>
              NUOVO AGGIORNAMENTO DISPONIBILE: V{availableUpdate.version} (BUILD{" "}
              {availableUpdate.versionCode})
            </Text>
          </View>
          {onStartDownload ? (
            <SpatialNavigationView
              direction="horizontal"
              style={styles.kuroSyncActionsRow}
            >
              <TVFocusable
                onSelect={onStartDownload}
                style={styles.kuroSyncButtonFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.kuroSyncButtonInnerPrimary,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <DownloadSimple
                      size={16}
                      weight="bold"
                      color={
                        isFocused
                          ? theme.colors.focusRing
                          : theme.colors.primary
                      }
                    />
                    <Text
                      style={[
                        styles.kuroSyncButtonTextPrimary,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      SCARICA E INSTALLA
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>
          ) : null}
        </View>
      ) : resolvedOtaState === "error" ? (
        <View style={[styles.inlineStatusBox, styles.inlineStatusBoxError]}>
          <View style={styles.inlineStatusRow}>
            <WarningCircle
              size={18}
              color={theme.colors.error}
              weight="fill"
            />
            <Text
              style={[styles.inlineStatusText, styles.inlineStatusTextError]}
            >
              {otaError || "ERRORE DURANTE LA VERIFICA DEGLI AGGIORNAMENTI"}
            </Text>
          </View>
          <SpatialNavigationView
            direction="horizontal"
            style={styles.kuroSyncActionsRow}
          >
            <TVFocusable
              onSelect={onCheckUpdate}
              style={styles.kuroSyncButtonFocusable}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.kuroSyncButtonInnerDanger,
                    isFocused && styles.buttonInnerFocused,
                  ]}
                >
                  <ArrowsClockwise
                    size={16}
                    weight="bold"
                    color={isFocused ? theme.colors.text : theme.colors.error}
                  />
                  <Text
                    style={[
                      styles.kuroSyncButtonTextDanger,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    RIPROVA
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </View>
      ) : null}
    </SpatialNavigationView>
  );
};
