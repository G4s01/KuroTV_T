import React, { useState, useRef, useEffect } from "react";
import { View, Text, TextInput, Modal, ActivityIndicator } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import {
  SpatialNavigationRoot,
  SpatialNavigationView,
} from "react-tv-space-navigation";
import {
  Key,
  Globe,
  Eye,
  EyeSlash,
  ArrowRight,
  ArrowLeft,
  WarningCircle,
  X,
} from "phosphor-react-native";
import { TVFocusable } from "@/components/tv-focusable";
import {
  AppStorage,
  StorageKeys,
  SyncManager,
  type ProfileItem,
} from "@/services";
import { styles } from "../settings.styles";
import { KuroSyncProfileStrip } from "./KuroSyncProfileStrip";

export interface SyncMasterLoginModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (profile: ProfileItem) => void;
}

function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const isLocal =
    /^localhost([:/]|$)/i.test(trimmed) ||
    /^127\./.test(trimmed) ||
    /^192\.168\./.test(trimmed) ||
    /^10\./.test(trimmed) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(trimmed);
  return `${isLocal ? "http" : "https"}://${trimmed}`;
}

function getInitialSavedUrl(): string {
  const fromManager = SyncManager.getServerUrl();
  if (fromManager) return fromManager;
  const fromStorage = AppStorage.getString(StorageKeys.SYNC_SERVER_URL)?.trim();
  if (fromStorage) return fromStorage;
  const fromBackup = AppStorage.getString("sync.server_url_backup")?.trim();
  if (fromBackup) return fromBackup;
  if (typeof process !== "undefined" && process.env?.EXPO_PUBLIC_SYNC_SERVER_URL) {
    return process.env.EXPO_PUBLIC_SYNC_SERVER_URL.trim();
  }
  return "";
}

const SyncMasterLoginModalContent: React.FC<{
  onClose: () => void;
  onSuccess?: (profile: ProfileItem) => void;
}> = ({ onClose, onSuccess }) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const initialSavedUrl = getInitialSavedUrl();
  const [serverUrl, setServerUrl] = useState<string>(initialSavedUrl);
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [step, setStep] = useState<"credentials" | "select_profile">("credentials");
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [loggingInProfileId, setLoggingInProfileId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const urlInputRef = useRef<any>(null);
  const passwordInputRef = useRef<any>(null);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleFetchProfiles = async () => {
    const normalizedUrl = normalizeServerUrl(serverUrl);
    const trimmedPass = password.trim();

    if (!normalizedUrl) {
      setErrorMsg("Inserisci l'URL del server KuroSync.");
      return;
    }
    if (!trimmedPass) {
      setErrorMsg("La Master Password è richiesta.");
      return;
    }

    setServerUrl(normalizedUrl);
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const list = await SyncManager.listProfilesWithPassword(
        normalizedUrl,
        trimmedPass,
      );
      if (!isMountedRef.current) return;

      if (!list || list.length === 0) {
        setErrorMsg("Nessun profilo disponibile su questa istanza KuroSync.");
        return;
      }

      setProfiles(list);
      setStep("select_profile");
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setErrorMsg(err?.message || "Autenticazione fallita.");
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  };

  const handleSelectProfile = async (profile: ProfileItem) => {
    if (isLoading || loggingInProfileId) return;

    const normalizedUrl = normalizeServerUrl(serverUrl);
    setLoggingInProfileId(profile.id);
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await SyncManager.loginDeviceWithProfile({
        serverUrl: normalizedUrl,
        password: password.trim(),
        profileId: profile.id,
        profileName: profile.name,
      });
      if (!isMountedRef.current) return;

      if (res.ok) {
        onSuccess?.(profile);
        onClose();
      } else {
        setErrorMsg(res.message || "Accesso al profilo fallito.");
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setErrorMsg(err?.message || "Errore durante il login del dispositivo.");
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
        setLoggingInProfileId(null);
      }
    }
  };

  return (
    <View style={styles.kuroSyncModalOverlay}>
      <View style={styles.kuroSyncModalCard}>
        {/* Header */}
        <View style={styles.kuroSyncModalHeader}>
          <View style={styles.kuroSyncModalHeaderLeft}>
            <Key size={20} color={theme.colors.primary} weight="duotone" />
            <View style={styles.headerTexts}>
              <Text style={styles.kuroSyncModalTitle}>
                {step === "select_profile"
                  ? "CHI STA GUARDANDO?"
                  : "ACCEDI CON PASSWORD"}
              </Text>
              <Text style={styles.kuroSyncModalSubtitle}>
                {step === "select_profile"
                  ? "SELEZIONA IL PROFILO DA COLLEGARE A QUESTA TV"
                  : "INSERISCI L'URL KUROSYNC E LA MASTER PASSWORD"}
              </Text>
            </View>
          </View>
        </View>

        {step === "credentials" ? (
          <SpatialNavigationView direction="vertical" style={styles.kuroSyncModalBody}>
            {/* Optional quick presets */}
            <SpatialNavigationView
              direction="horizontal"
              style={styles.kuroSyncPresetsRow}
            >
              {initialSavedUrl ? (
                <TVFocusable
                  onSelect={() => setServerUrl(initialSavedUrl)}
                  style={styles.kuroSyncPresetChipFocusable}
                  focusedStyle={styles.noOuterBorderFocused}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.kuroSyncPresetChipInner,
                        isFocused && styles.buttonInnerFocused,
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.kuroSyncPresetChipText,
                          isFocused && styles.textFocused,
                        ]}
                      >
                        {initialSavedUrl.replace(/^https?:\/\//i, "").slice(0, 26)}
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              ) : null}

              <TVFocusable
                onSelect={() => {
                  setServerUrl("https://");
                  setTimeout(() => urlInputRef.current?.focus(), 40);
                }}
                style={styles.kuroSyncPresetChipFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.kuroSyncPresetChipInner,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <Text
                      style={[
                        styles.kuroSyncPresetChipText,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      HTTPS://
                    </Text>
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                onSelect={() => {
                  setServerUrl("http://192.168.");
                  setTimeout(() => urlInputRef.current?.focus(), 40);
                }}
                style={styles.kuroSyncPresetChipFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.kuroSyncPresetChipInner,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <Text
                      style={[
                        styles.kuroSyncPresetChipText,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      LAN 192.168.*
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>

            {/* Server URL Input */}
            <SpatialNavigationView
              direction="horizontal"
              style={styles.kuroSyncInputRow}
            >
              <TVFocusable
                autoFocus={!initialSavedUrl}
                onSelect={() => urlInputRef.current?.focus()}
                style={styles.kuroSyncInputFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.kuroSyncInputInner,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <Globe
                      size={18}
                      color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                    />
                    <Text style={styles.kuroSyncInputLabel}>SERVER:</Text>
                    <TextInput
                      ref={urlInputRef}
                      value={serverUrl}
                      onChangeText={(txt) => {
                        setServerUrl(txt);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      onSubmitEditing={() => passwordInputRef.current?.focus()}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                      returnKeyType="next"
                      placeholder="https://kurosync.tuo-dominio.workers.dev"
                      placeholderTextColor={theme.colors.textMuted}
                      style={styles.kuroSyncTextInput}
                    />
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>

            {/* Master Password Input + Show/Hide Toggle */}
            <SpatialNavigationView
              direction="horizontal"
              style={styles.kuroSyncInputRow}
            >
              <TVFocusable
                autoFocus={Boolean(initialSavedUrl)}
                onSelect={() => passwordInputRef.current?.focus()}
                style={styles.kuroSyncInputFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.kuroSyncInputInner,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <Key
                      size={18}
                      color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                    />
                    <Text style={styles.kuroSyncInputLabel}>PASSWORD:</Text>
                    <TextInput
                      ref={passwordInputRef}
                      value={password}
                      onChangeText={(txt) => {
                        setPassword(txt);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      onSubmitEditing={handleFetchProfiles}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="done"
                      placeholder="Master Password"
                      placeholderTextColor={theme.colors.textMuted}
                      style={styles.kuroSyncTextInput}
                    />
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                accessibilityLabel={
                  showPassword ? "NASCONDI PASSWORD" : "MOSTRA PASSWORD"
                }
                onSelect={() => setShowPassword((prev) => !prev)}
                style={styles.kuroSyncEyeButtonFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.kuroSyncEyeButtonInner,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    {showPassword ? (
                      <EyeSlash
                        size={20}
                        color={isFocused ? theme.colors.focusRing : theme.colors.textSecondary}
                      />
                    ) : (
                      <Eye
                        size={20}
                        color={isFocused ? theme.colors.focusRing : theme.colors.textSecondary}
                      />
                    )}
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>

            {errorMsg ? (
              <View style={[styles.kuroSyncNoticeBox, styles.kuroSyncNoticeError]}>
                <WarningCircle size={18} color={theme.colors.error} weight="bold" />
                <Text style={[styles.kuroSyncNoticeText, styles.kuroSyncNoticeTextError]}>
                  {errorMsg}
                </Text>
              </View>
            ) : null}

            {/* Bottom Actions */}
            <SpatialNavigationView
              direction="horizontal"
              style={styles.kuroSyncModalActionsRow}
            >
              <TVFocusable
                onSelect={isLoading ? undefined : onClose}
                style={styles.kuroSyncButtonCompactFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.kuroSyncButtonInnerSecondary,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <X
                      size={18}
                      color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                      weight="bold"
                    />
                    <Text
                      style={[
                        styles.kuroSyncButtonTextSecondary,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      ANNULLA
                    </Text>
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                onSelect={isLoading ? undefined : handleFetchProfiles}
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
                    {isLoading ? (
                      <ActivityIndicator size="small" color={theme.colors.primary} />
                    ) : (
                      <ArrowRight
                        size={18}
                        color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                        weight="bold"
                      />
                    )}
                    <Text
                      style={[
                        styles.kuroSyncButtonTextPrimary,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      {isLoading ? "VERIFICA..." : "AVANTI"}
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>
          </SpatialNavigationView>
        ) : (
          <SpatialNavigationView direction="vertical" style={styles.kuroSyncModalBody}>
            {/* Horizontal Netflix-style Profile Cards */}
            <KuroSyncProfileStrip
              profiles={profiles}
              loadingProfileId={loggingInProfileId}
              onSelectProfile={handleSelectProfile}
            />

            {errorMsg ? (
              <View style={[styles.kuroSyncNoticeBox, styles.kuroSyncNoticeError]}>
                <WarningCircle size={18} color={theme.colors.error} weight="bold" />
                <Text style={[styles.kuroSyncNoticeText, styles.kuroSyncNoticeTextError]}>
                  {errorMsg}
                </Text>
              </View>
            ) : null}

            <SpatialNavigationView
              direction="horizontal"
              style={styles.kuroSyncModalActionsRow}
            >
              <TVFocusable
                onSelect={
                  isLoading
                    ? undefined
                    : () => {
                        setErrorMsg(null);
                        setStep("credentials");
                      }
                }
                style={styles.kuroSyncButtonCompactFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.kuroSyncButtonInnerSecondary,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <ArrowLeft
                      size={18}
                      color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                      weight="bold"
                    />
                    <Text
                      style={[
                        styles.kuroSyncButtonTextSecondary,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      INDIETRO
                    </Text>
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                onSelect={isLoading ? undefined : onClose}
                style={styles.kuroSyncButtonCompactFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.kuroSyncButtonInnerSecondary,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    <X
                      size={18}
                      color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                      weight="bold"
                    />
                    <Text
                      style={[
                        styles.kuroSyncButtonTextSecondary,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      ANNULLA
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>
          </SpatialNavigationView>
        )}
      </View>
    </View>
  );
};

export const SyncMasterLoginModal: React.FC<SyncMasterLoginModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <SpatialNavigationRoot isActive={visible}>
        <SyncMasterLoginModalContent onClose={onClose} onSuccess={onSuccess} />
      </SpatialNavigationRoot>
    </Modal>
  );
};
