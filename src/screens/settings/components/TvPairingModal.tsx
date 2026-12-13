import React, { useState, useRef, useEffect, useCallback } from "react";
import { View, Text, TextInput, Modal, ActivityIndicator, Keyboard } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import {
  SpatialNavigationRoot,
  SpatialNavigationView,
} from "react-tv-space-navigation";
import {
  QrCode,
  Globe,
  Clock,
  ArrowsClockwise,
  WarningCircle,
  X,
  ArrowLeft,
  Users,
  Check,
} from "phosphor-react-native";
import { TVFocusable } from "@/components/tv-focusable";
import { QrCodeSvg } from "@/components/qr-code-svg";
import {
  AppStorage,
  StorageKeys,
  SyncManager,
  type ProfileItem,
} from "@/services";
import { styles } from "../settings.styles";
import { KuroSyncProfileStrip } from "./KuroSyncProfileStrip";

export interface TvPairingModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (info: { profileName: string }) => void;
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

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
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

const TvPairingModalContent: React.FC<{
  onClose: () => void;
  onSuccess?: (info: { profileName: string }) => void;
  requestCloseRef?: React.MutableRefObject<() => void>;
}> = ({ onClose, onSuccess, requestCloseRef }) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const initialSavedUrl = getInitialSavedUrl();
  const [serverUrl, setServerUrl] = useState<string>(initialSavedUrl);
  const [step, setStep] = useState<"server_url" | "pairing" | "select_profile">("server_url");
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pairingData, setPairingData] = useState<{
    code: string;
    pairSecret: string;
    verifyUrl: string;
    expiresAt: number;
  } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(300);
  const [pairingState, setPairingState] = useState<
    "pending" | "approved" | "expired" | "consumed"
  >("pending");
  const [approvedProfile, setApprovedProfile] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [isLoadingProfiles, setIsLoadingProfiles] = useState<boolean>(false);
  const [selectingProfileId, setSelectingProfileId] = useState<string | null>(null);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);
  const [isEditingUrl, setIsEditingUrl] = useState<boolean>(false);

  const urlInputRef = useRef<any>(null);
  const isMountedRef = useRef<boolean>(true);
  const isPollingRef = useRef<boolean>(false);
  const hasCompletedSyncRef = useRef<boolean>(false);
  const approvedProfileRef = useRef<{ id: string; name: string } | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (approvedProfileRef.current && !hasCompletedSyncRef.current) {
        hasCompletedSyncRef.current = true;
        void SyncManager.performFullSync(0, true).catch(() => {});
      }
    };
  }, []);

  const loadProfiles = useCallback(async () => {
    setIsLoadingProfiles(true);
    setErrorMsg(null);
    setRetryFeedback(null);
    try {
      const res = await SyncManager.listProfilesWithRetries(2, (attempt, max) => {
        if (isMountedRef.current) {
          setRetryFeedback(`Connessione a KuroSync... (${attempt}/${max})`);
        }
      });
      if (!isMountedRef.current) return;
      if (res.ok) {
        setProfiles(res.profiles);
      } else {
        setErrorMsg(res.error || "Impossibile recuperare i profili.");
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setErrorMsg(err?.message || "Impossibile recuperare i profili.");
    } finally {
      if (isMountedRef.current) {
        setIsLoadingProfiles(false);
        setRetryFeedback(null);
      }
    }
  }, []);

  useEffect(() => {
    if (step !== "select_profile") return;
    let active = true;
    SyncManager.listProfilesWithRetries(2, (attempt, max) => {
      if (active && isMountedRef.current) {
        setRetryFeedback(`Connessione a KuroSync... (${attempt}/${max})`);
      }
    })
      .then((res) => {
        if (!active || !isMountedRef.current) return;
        if (res.ok) {
          setProfiles(res.profiles);
        } else {
          setErrorMsg(res.error || "Impossibile recuperare i profili.");
        }
        setIsLoadingProfiles(false);
        setRetryFeedback(null);
      })
      .catch((err: any) => {
        if (!active || !isMountedRef.current) return;
        setErrorMsg(err?.message || "Impossibile recuperare i profili.");
        setIsLoadingProfiles(false);
        setRetryFeedback(null);
      });
    return () => {
      active = false;
    };
  }, [step]);

  // Countdown timer (1s) while pairing code is displayed
  useEffect(() => {
    if (step !== "pairing" || !pairingData || pairingState !== "pending") return;

    const timer = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((pairingData.expiresAt - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        setPairingState("expired");
        setErrorMsg("Il codice PIN è scaduto. Generane uno nuovo.");
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [step, pairingData, pairingState]);

  // Polling every 2.5s against GET /api/pair/status?code=... with X-Pair-Secret
  useEffect(() => {
    if (step !== "pairing" || !pairingData || pairingState !== "pending") return;

    const runPoll = async () => {
      if (isPollingRef.current || !isMountedRef.current) return;
      isPollingRef.current = true;
      try {
        const res = await SyncManager.pollTvPairing(
          pairingData.code,
          pairingData.pairSecret,
          { skipInitialSync: true },
        );
        if (!isMountedRef.current) return;

        if (res.status === "approved") {
          setPairingState("approved");
          const targetProfile = {
            id: res.profileId || "default",
            name: res.profileName || "Principale",
          };
          approvedProfileRef.current = targetProfile;
          setApprovedProfile(targetProfile);
          setIsLoadingProfiles(true);
          setErrorMsg(null);
          setRetryFeedback(null);
          setStep("select_profile");
        } else if (res.status === "expired") {
          setPairingState("expired");
          setErrorMsg(res.message || "Il codice PIN è scaduto. Generane uno nuovo.");
        } else if (res.status === "consumed") {
          setPairingState("consumed");
          setErrorMsg(res.message || "Il codice è già stato utilizzato.");
        }
      } catch {
        // Keep polling on transient errors until timer expires
      } finally {
        isPollingRef.current = false;
      }
    };

    const interval = setInterval(() => {
      void runPoll();
    }, 2500);

    return () => clearInterval(interval);
  }, [step, pairingData, pairingState]);

  const handleSelectProfile = useCallback(
    async (profile: ProfileItem) => {
      if (selectingProfileId || isLoadingProfiles) return;
      setSelectingProfileId(profile.id);
      setErrorMsg(null);
      setRetryFeedback(null);

      try {
        const currentApproved = approvedProfileRef.current;
        const isSameAsApproved =
          currentApproved && profile.id === currentApproved.id;

        if (isSameAsApproved) {
          const res = await SyncManager.performFullSyncWithRetries(
            2,
            (attempt, max) => {
              if (isMountedRef.current) {
                setRetryFeedback(`Sincronizzazione profilo... (${attempt}/${max})`);
              }
            },
          );
          if (!isMountedRef.current) return;
          if (res.wasLoggedOut) {
            setErrorMsg(res.error || "Sessione KuroSync non autorizzata.");
            setSelectingProfileId(null);
            setRetryFeedback(null);
            return;
          }
          hasCompletedSyncRef.current = true;
          onSuccess?.({ profileName: profile.name });
          onClose();
        } else {
          const res = await SyncManager.switchProfileWithRetries(
            profile.id,
            profile.name,
            2,
            (attempt, max) => {
              if (isMountedRef.current) {
                setRetryFeedback(`Cambio profilo... (${attempt}/${max})`);
              }
            },
          );
          if (!isMountedRef.current) return;
          if (res.ok) {
            hasCompletedSyncRef.current = true;
            onSuccess?.({ profileName: profile.name });
            onClose();
          } else {
            setErrorMsg(res.error || "Passaggio al profilo fallito.");
            setSelectingProfileId(null);
            setRetryFeedback(null);
          }
        }
      } catch (err: any) {
        if (!isMountedRef.current) return;
        setErrorMsg(err?.message || "Errore durante la selezione del profilo.");
        setSelectingProfileId(null);
        setRetryFeedback(null);
      }
    },
    [selectingProfileId, isLoadingProfiles, onClose, onSuccess],
  );

  const handleDismissModal = useCallback(() => {
    if (selectingProfileId) return;
    if (step === "select_profile" && approvedProfile && !hasCompletedSyncRef.current) {
      hasCompletedSyncRef.current = true;
      void SyncManager.performFullSync(0, true).catch(() => {});
      onSuccess?.({ profileName: approvedProfile.name });
    }
    onClose();
  }, [selectingProfileId, step, approvedProfile, onSuccess, onClose]);

  useEffect(() => {
    if (requestCloseRef) {
      requestCloseRef.current = handleDismissModal;
    }
  }, [requestCloseRef, handleDismissModal]);

  const handleStartPairing = async () => {
    setIsEditingUrl(false);
    urlInputRef.current?.blur();
    Keyboard.dismiss();

    const normalized = normalizeServerUrl(serverUrl);
    if (!normalized) {
      setErrorMsg("Inserisci l'URL della tua istanza KuroSync.");
      return;
    }

    setServerUrl(normalized);
    setIsStarting(true);
    setErrorMsg(null);
    hasCompletedSyncRef.current = false;
    approvedProfileRef.current = null;
    setApprovedProfile(null);
    setProfiles([]);
    setSelectingProfileId(null);

    const res = await SyncManager.startTvPairing(normalized);
    if (!isMountedRef.current) return;

    setIsStarting(false);
    if (!res.ok) {
      setErrorMsg(res.message || "Impossibile avviare il pairing TV.");
      return;
    }

    const ttlSeconds = typeof res.expiresIn === "number" && res.expiresIn > 0 ? res.expiresIn : 300;
    setPairingData({
      code: res.code,
      pairSecret: res.pairSecret,
      verifyUrl: res.verifyUrl,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
    setSecondsLeft(ttlSeconds);
    setPairingState("pending");
    setStep("pairing");
  };

  const focusUrlInput = () => {
    setIsEditingUrl(true);
    setTimeout(() => {
      urlInputRef.current?.focus();
    }, 40);
  };

  const handleApplyPrefix = (prefix: string) => {
    setErrorMsg(null);
    if (!prefix) {
      setServerUrl("");
    } else if (prefix === "https://" || prefix === "http://192.168.") {
      setServerUrl(prefix);
    } else {
      setServerUrl(prefix);
    }
    focusUrlInput();
  };

  return (
    <View style={styles.kuroSyncModalOverlay}>
      <View style={styles.kuroSyncModalCard}>
        {/* Header */}
        <View style={styles.kuroSyncModalHeader}>
          <View style={styles.kuroSyncModalHeaderLeft}>
            {step === "select_profile" ? (
              <Users size={20} color={theme.colors.primary} weight="duotone" />
            ) : (
              <QrCode size={20} color={theme.colors.primary} weight="duotone" />
            )}
            <View style={styles.headerTexts}>
              <Text style={styles.kuroSyncModalTitle}>
                {step === "select_profile"
                  ? "CHI STA GUARDANDO?"
                  : "COLLEGA TV (QR / PIN)"}
              </Text>
              <Text style={styles.kuroSyncModalSubtitle}>
                {step === "server_url"
                  ? "INSERISCI L'URL DEL SERVER KUROSYNC O SCEGLI UN PRESET"
                  : step === "pairing"
                    ? "AUTORIZZA QUESTA TV DALLA WEB CONSOLE O DALL'APP MOBILE"
                    : "TV AUTORIZZATA! SELEZIONA IL PROFILO DA USARE SU QUESTA TV"}
              </Text>
            </View>
          </View>
        </View>

        {step === "server_url" ? (
          <SpatialNavigationView direction="vertical" style={styles.kuroSyncModalBody}>
            {/* Quick Preset Chips */}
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
                onSelect={() => handleApplyPrefix("https://")}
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
                onSelect={() => handleApplyPrefix("http://192.168.")}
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

              <TVFocusable
                onSelect={() => handleApplyPrefix("")}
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
                      PULISCI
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
                onSelect={focusUrlInput}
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
                      editable={isEditingUrl}
                      onBlur={() => setIsEditingUrl(false)}
                      onChangeText={(txt) => {
                        setServerUrl(txt);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      onSubmitEditing={handleStartPairing}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                      returnKeyType="done"
                      placeholder="https://kurosync.tuo-dominio.workers.dev"
                      placeholderTextColor={theme.colors.textMuted}
                      style={styles.kuroSyncTextInput}
                    />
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

            {/* Actions */}
            <SpatialNavigationView
              direction="horizontal"
              style={styles.kuroSyncModalActionsRow}
            >
              <TVFocusable
                onSelect={onClose}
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
                autoFocus={Boolean(initialSavedUrl)}
                onSelect={isStarting ? undefined : handleStartPairing}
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
                    {isStarting ? (
                      <ActivityIndicator size="small" color={theme.colors.primary} />
                    ) : (
                      <QrCode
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
                      {isStarting ? "GENERAZIONE..." : "GENERA CODICE"}
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>
          </SpatialNavigationView>
        ) : step === "pairing" && pairingData ? (
          <SpatialNavigationView direction="vertical" style={styles.kuroSyncModalBody}>
            {/* 2-Column 10-foot Layout: Left Giant PIN + Countdown | Right Native SVG QR */}
            <View style={styles.kuroSyncPairingColumns}>
              <View style={styles.kuroSyncPairingLeftCol}>
                <Text style={styles.kuroSyncPinEyebrow}>
                  INSERISCI QUESTO CODICE PIN
                </Text>

                <View style={styles.kuroSyncPinBox}>
                  <Text style={styles.kuroSyncPinText}>{pairingData.code}</Text>
                </View>

                <View style={styles.kuroSyncCountdownRow}>
                  <Clock
                    size={20}
                    color={
                      pairingState !== "pending" || secondsLeft === 0
                        ? theme.colors.error
                        : secondsLeft < 60
                          ? theme.colors.warning
                          : theme.colors.primary
                    }
                    weight="bold"
                  />
                  <Text
                    style={[
                      styles.kuroSyncCountdownText,
                      secondsLeft < 60 && secondsLeft > 0 && styles.kuroSyncCountdownWarning,
                      (pairingState !== "pending" || secondsLeft === 0) &&
                        styles.kuroSyncCountdownExpired,
                    ]}
                  >
                    {formatCountdown(secondsLeft)}
                  </Text>
                </View>

                <View style={styles.kuroSyncPairingStatusRow}>
                  {pairingState === "pending" ? (
                    <>
                      <ActivityIndicator size="small" color={theme.colors.primary} />
                      <Text style={styles.kuroSyncPairingStatusText}>
                        IN ATTESA DI AUTORIZZAZIONE...
                      </Text>
                    </>
                  ) : (
                    <>
                      <WarningCircle size={18} color={theme.colors.error} weight="bold" />
                      <Text
                        style={[
                          styles.kuroSyncPairingStatusText,
                          styles.kuroSyncNoticeTextError,
                        ]}
                      >
                        {errorMsg || "CODICE NON PIÙ VALIDO"}
                      </Text>
                    </>
                  )}
                </View>
              </View>

              <View style={styles.kuroSyncPairingRightCol}>
                <QrCodeSvg value={pairingData.verifyUrl} size={204} />
                <Text style={styles.kuroSyncQrCaption}>
                  OPPURE INQUADRA IL QR CODE
                </Text>
                <Text
                  numberOfLines={1}
                  ellipsizeMode="middle"
                  style={styles.kuroSyncVerifyUrlText}
                >
                  {pairingData.verifyUrl}
                </Text>
              </View>
            </View>

            {/* Bottom Actions */}
            <SpatialNavigationView
              direction="horizontal"
              style={styles.kuroSyncModalActionsRow}
            >
              <TVFocusable
                onSelect={() => {
                  setErrorMsg(null);
                  setStep("server_url");
                }}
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
                      CAMBIA SERVER
                    </Text>
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                autoFocus={pairingState !== "pending"}
                onSelect={isStarting ? undefined : handleStartPairing}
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
                    {isStarting ? (
                      <ActivityIndicator size="small" color={theme.colors.primary} />
                    ) : (
                      <ArrowsClockwise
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
                      {isStarting ? "GENERAZIONE..." : "NUOVO CODICE"}
                    </Text>
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                autoFocus={pairingState === "pending"}
                onSelect={onClose}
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
                      CHIUDI
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>
          </SpatialNavigationView>
        ) : step === "select_profile" ? (
          <SpatialNavigationView direction="vertical" style={styles.kuroSyncModalBody}>
            {isLoadingProfiles || selectingProfileId ? (
              <View style={styles.kuroSyncModalLoadingBox}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={styles.kuroSyncModalLoadingText}>
                  {retryFeedback ||
                    (selectingProfileId
                      ? "SINCRONIZZAZIONE PROFILO IN CORSO..."
                      : "CARICAMENTO PROFILI...")}
                </Text>
              </View>
            ) : errorMsg ? (
              <View style={[styles.kuroSyncNoticeBox, styles.kuroSyncNoticeError]}>
                <WarningCircle size={18} color={theme.colors.error} weight="bold" />
                <Text style={[styles.kuroSyncNoticeText, styles.kuroSyncNoticeTextError]}>
                  {errorMsg}
                </Text>
              </View>
            ) : profiles.length === 0 ? (
              <Text style={styles.kuroSyncDesc}>NESSUN PROFILO DISPONIBILE</Text>
            ) : (
              <KuroSyncProfileStrip
                profiles={profiles}
                activeProfileId={approvedProfile?.id}
                loadingProfileId={selectingProfileId}
                showActiveBadge
                onSelectProfile={handleSelectProfile}
              />
            )}

            <SpatialNavigationView
              direction="horizontal"
              style={styles.kuroSyncModalActionsRow}
            >
              {errorMsg && !isLoadingProfiles && !selectingProfileId ? (
                <TVFocusable
                  autoFocus
                  onSelect={() => void loadProfiles()}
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
                      <ArrowsClockwise
                        size={18}
                        color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                        weight="bold"
                      />
                      <Text
                        style={[
                          styles.kuroSyncButtonTextPrimary,
                          isFocused && styles.textFocused,
                        ]}
                      >
                        RIPROVA
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              ) : null}

              {approvedProfile && !isLoadingProfiles && !selectingProfileId ? (
                <TVFocusable
                  autoFocus={profiles.length === 0 && !errorMsg}
                  onSelect={() =>
                    void handleSelectProfile({
                      id: approvedProfile.id,
                      name: approvedProfile.name,
                      avatarColor: theme.colors.primary,
                    })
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
                      <Check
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
                        {`CONTINUA (${approvedProfile.name})`}
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              ) : null}
            </SpatialNavigationView>
          </SpatialNavigationView>
        ) : null}
      </View>
    </View>
  );
};

export const TvPairingModal: React.FC<TvPairingModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const requestCloseRef = useRef<() => void>(() => onClose());

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => requestCloseRef.current()}
    >
      <SpatialNavigationRoot isActive={visible}>
        <TvPairingModalContent
          onClose={onClose}
          onSuccess={onSuccess}
          requestCloseRef={requestCloseRef}
        />
      </SpatialNavigationRoot>
    </Modal>
  );
};
