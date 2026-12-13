import React, { useEffect, useMemo, useState, useRef } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import {
  BookmarkSimple,
  CheckCircle,
  CircleIcon,
  ArrowsClockwise,
  Minus,
  Plus,
  WarningCircle,
  Eye,
  SignOut,
} from "phosphor-react-native";
import { TVFocusable, TVBadge, TVConfirmModal } from "@/components";
import { SettingsStepper, type SettingsStepperItem } from "./SettingsStepper";
import {
  AppStorage,
  MalAuthService,
  MalSyncService,
  addMalDataListener,
  addMalSettingsListener,
  clampMalWatchingThresholdEpisodes,
  clearMalIgnoredAnimeIds,
  getMalIgnoredAnimeIds,
  getMalLastSyncTime,
  getMalSettings,
  saveMalSettings,
  type MalAudioPreference,
  type MalAuthStatus,
  type MalAutoSyncMode,
  type MalSettings,
} from "@/services";
import { styles } from "../settings.styles";

export interface MalSectionProps {
  showFeedback?: (msg: string) => void;
  onConfirmModalChange?: (open: boolean) => void;
}

const MAL_AUDIO_OPTIONS: { value: MalAudioPreference; label: string }[] = [
  { value: "ask", label: "CHIEDI" },
  { value: "sub", label: "SUB" },
  { value: "ita", label: "ITA" },
];

const MAL_AUTO_SYNC_STEPS: {
  mode: MalAutoSyncMode;
  title: string;
  subLabel: string;
}[] = [
  { mode: "off", title: "DISATTIVO", subLabel: "SOLO MANUALE" },
  { mode: "episodes", title: "OGNI EPISODIO", subLabel: "PROGRESSO + FINE" },
  { mode: "completed_only", title: "SOLO COMPLETATI", subLabel: "A FINE SERIE" },
];

function formatMalSyncTime(timestamp: number | null): string {
  if (!timestamp) return "MAI";
  const date = new Date(timestamp);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const timeStr = date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (isToday) {
    return `OGGI ${timeStr}`;
  }
  const dateStr = date.toLocaleDateString([], {
    day: "2-digit",
    month: "2-digit",
  });
  return `${dateStr} ${timeStr}`;
}

export const MalSection: React.FC<MalSectionProps> = ({
  showFeedback,
  onConfirmModalChange,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const [authStatus, setAuthStatus] = useState<MalAuthStatus>(() =>
    MalAuthService.getStatus(),
  );
  const [malSettings, setMalSettings] = useState<MalSettings>(() =>
    getMalSettings(),
  );
  const [pendingCount, setPendingCount] = useState<number>(() =>
    MalSyncService.getPendingUpdatesCount(),
  );
  const [ignoredCount, setIgnoredCount] = useState<number>(() =>
    getMalIgnoredAnimeIds().length,
  );
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(() =>
    getMalLastSyncTime(),
  );
  const [isFlushing, setIsFlushing] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const refreshMeta = () => {
      setPendingCount(MalSyncService.getPendingUpdatesCount());
      setIgnoredCount(getMalIgnoredAnimeIds().length);
      setLastSyncTime(getMalLastSyncTime());
      setMalSettings(getMalSettings());
    };

    const unsubAuth = MalAuthService.addAuthListener((nextAuth) => {
      setAuthStatus(nextAuth);
      refreshMeta();
    });
    const unsubSettings = addMalSettingsListener((nextSettings) => {
      setMalSettings(nextSettings);
    });
    const unsubData = addMalDataListener(refreshMeta);
    const unsubStorage = AppStorage.addStorageListener(() => {
      if (!MalAuthService.isConnected()) {
        MalSyncService.handleSyncScopeChanged();
      }
      setAuthStatus(MalAuthService.getStatus());
      refreshMeta();
    });

    return () => {
      unsubAuth();
      unsubSettings();
      unsubData();
      unsubStorage();
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const flashNotice = (msg: string) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    setLocalNotice(msg);
    noticeTimerRef.current = setTimeout(() => {
      setLocalNotice(null);
      noticeTimerRef.current = null;
    }, 3500);
    showFeedback?.(msg);
  };

  const handleSelectAutoSyncMode = (mode: MalAutoSyncMode) => {
    const next = saveMalSettings({ autoSyncMode: mode });
    setMalSettings(next);
    const label =
      mode === "off"
        ? "DISATTIVO"
        : mode === "completed_only"
          ? "SOLO SERIE COMPLETATE"
          : "OGNI EPISODIO";
    flashNotice(`AUTO-SYNC MAL: ${label}`);
  };

  const handleToggleWatchingThreshold = () => {
    const next = saveMalSettings({
      watchingThresholdEnabled: !malSettings.watchingThresholdEnabled,
    });
    setMalSettings(next);
    flashNotice(
      next.watchingThresholdEnabled
        ? `SOGLIA WATCHING ATTIVA (${next.watchingThresholdEpisodes} EP.)`
        : "SOGLIA WATCHING DISATTIVATA",
    );
  };

  const handleStepThreshold = (delta: number) => {
    const target = clampMalWatchingThresholdEpisodes(
      malSettings.watchingThresholdEpisodes + delta,
    );
    const next = saveMalSettings({
      watchingThresholdEnabled: true,
      watchingThresholdEpisodes: target,
    });
    setMalSettings(next);
    flashNotice(`SOGLIA WATCHING: ${next.watchingThresholdEpisodes} EPISODI`);
  };

  const handleFlushPendingQueue = async () => {
    if (isFlushing) return;
    if (!authStatus.isConnected) {
      flashNotice("COLLEGA MYANIMELIST SU KUROTV MOBILE VIA KUROSYNC");
      return;
    }
    if (pendingCount === 0) {
      flashNotice("CODA AGGIORNAMENTI MAL VUOTA");
      return;
    }

    setIsFlushing(true);
    try {
      const result = await MalSyncService.flushPendingUpdates();
      setPendingCount(result.remaining);
      setLastSyncTime(getMalLastSyncTime());
      if (result.flushed > 0 && result.remaining === 0) {
        flashNotice(`SINCRONIZZATI ${result.flushed} AGGIORNAMENTI SU MAL`);
      } else if (result.flushed > 0) {
        flashNotice(
          `INVIATI ${result.flushed} • RIMANENTI IN CODA: ${result.remaining}`,
        );
      } else {
        flashNotice(
          `SINCRONIZZAZIONE RIMANDATA • ${result.remaining} IN CODA`,
        );
      }
    } catch {
      flashNotice("ERRORE DURANTE LA SINCRONIZZAZIONE CON MAL");
    } finally {
      setIsFlushing(false);
    }
  };

  const handleSelectAudioPreference = (audioPreference: MalAudioPreference) => {
    const next = saveMalSettings({ audioPreference });
    setMalSettings(next);
    flashNotice(`PREFERENZA AUDIO MAL: ${audioPreference.toUpperCase()}`);
  };

  const handleClearIgnored = () => {
    clearMalIgnoredAnimeIds();
    setIgnoredCount(0);
    flashNotice("SERIE IGNORATE RIPRISTINATE");
  };

  const handleConfirmLogout = () => {
    setIsLogoutConfirmOpen(false);
    onConfirmModalChange?.(false);
    MalAuthService.logout();
    flashNotice("ACCOUNT MYANIMELIST DISCONNESSO");
  };

  const selectedModeIndex = Math.max(
    0,
    MAL_AUTO_SYNC_STEPS.findIndex((s) => s.mode === malSettings.autoSyncMode),
  );

  const subtitleText = authStatus.isConnected
    ? `Account ereditato da KuroSync (${authStatus.username || "Utente MAL"})`
    : authStatus.isKuroSyncLinked
      ? "Collega MyAnimeList dall'app KuroTV Mobile usando questo profilo KuroSync"
      : "Collega prima un profilo KuroSync per ereditare la sessione MyAnimeList";

  const malAutoSyncStepperItems = useMemo<SettingsStepperItem<MalAutoSyncMode>[]>(
    () =>
      MAL_AUTO_SYNC_STEPS.map((s) => ({
        value: s.mode,
        title: s.title,
        subLabel: s.subLabel,
      })),
    [],
  );

  return (
    <SpatialNavigationView direction="vertical" style={styles.groupSubSection}>
      <View style={styles.cardHeader}>
        <BookmarkSimple size={20} color={theme.colors.primary} weight="duotone" />
        <View style={styles.headerTexts}>
          <Text style={styles.sectionTitle}>MYANIMELIST</Text>
          <Text style={styles.sectionSubtitle}>{subtitleText}</Text>
        </View>
        <TVBadge
          label={authStatus.isConnected ? "EREDITATO" : "NON COLLEGATO"}
          variant={authStatus.isConnected ? "success" : "default"}
          size="sm"
        />
      </View>

      {/* Stato sessione ereditata e contatore coda offline */}
      <View style={styles.kuroSyncInfoGrid}>
        <View style={styles.kuroSyncInfoCell}>
          <Text style={styles.kuroSyncInfoLabel}>UTENTE MAL</Text>
          <Text
            style={[
              styles.kuroSyncInfoValue,
              authStatus.isConnected && styles.kuroSyncInfoValueAccent,
            ]}
            numberOfLines={1}
          >
            {authStatus.isConnected
              ? authStatus.username || "CONNESSO"
              : "DA MOBILE VIA KUROSYNC"}
          </Text>
        </View>

        <View style={styles.kuroSyncInfoCell}>
          <Text style={styles.kuroSyncInfoLabel}>IN CODA OFFLINE</Text>
          <Text
            style={[
              styles.kuroSyncInfoValue,
              pendingCount > 0 && styles.kuroSyncInfoValueAccent,
            ]}
            numberOfLines={1}
          >
            {pendingCount} AGGIORNAMENTI
          </Text>
        </View>

        <View style={styles.kuroSyncInfoCell}>
          <Text style={styles.kuroSyncInfoLabel}>ULTIMO SYNC MAL</Text>
          <Text style={styles.kuroSyncInfoValue} numberOfLines={1}>
            {formatMalSyncTime(lastSyncTime)}
          </Text>
        </View>
      </View>

      {localNotice && (
        <View style={styles.kuroSyncNoticeBox}>
          {authStatus.isConnected ? (
            <CheckCircle size={16} color={theme.colors.primary} weight="fill" />
          ) : (
            <WarningCircle size={16} color={theme.colors.primary} weight="fill" />
          )}
          <Text style={styles.kuroSyncNoticeText}>{localNotice}</Text>
        </View>
      )}

      {/* Modalità Auto-Sync a 3 stati */}
      <View style={styles.sliderSectionBlock}>
        <Text style={styles.sliderRowTitle}>Auto-Sync Player su MyAnimeList</Text>
        <SettingsStepper
          steps={malAutoSyncStepperItems}
          selectedIndex={selectedModeIndex}
          onSelect={(step) => handleSelectAutoSyncMode(step.value)}
          keyPrefix="mal-sync"
        />
      </View>

      {/* Soglia Watching + Azione Sincronizza Coda */}
      <View style={styles.sliderSectionBlock}>
        <Text style={styles.sliderRowTitle}>
          Soglia Inizio Watching & Coda Offline
        </Text>
        <SpatialNavigationView direction="horizontal" style={styles.malControlsRow}>
          <TVFocusable
            onSelect={handleToggleWatchingThreshold}
            style={styles.malThresholdToggleFocusable}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.toggleItemInner,
                  malSettings.watchingThresholdEnabled && styles.toggleItemInnerActive,
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                {malSettings.watchingThresholdEnabled ? (
                  <CheckCircle size={16} color={theme.colors.primary} weight="fill" />
                ) : (
                  <CircleIcon size={16} color={theme.colors.textMuted} weight="bold" />
                )}
                <Text
                  style={[
                    styles.toggleItemText,
                    malSettings.watchingThresholdEnabled && styles.toggleItemTextActive,
                    isFocused && styles.textFocused,
                  ]}
                >
                  SOGLIA {malSettings.watchingThresholdEpisodes} EP.
                </Text>
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            onSelect={() => handleStepThreshold(-1)}
            style={styles.malStepButtonFocusable}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.malStepButtonInner,
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                <Minus
                  size={16}
                  color={isFocused ? theme.colors.primary : theme.colors.text}
                  weight="bold"
                />
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            onSelect={() => handleStepThreshold(1)}
            style={styles.malStepButtonFocusable}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.malStepButtonInner,
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                <Plus
                  size={16}
                  color={isFocused ? theme.colors.primary : theme.colors.text}
                  weight="bold"
                />
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            onSelect={handleFlushPendingQueue}
            style={styles.kuroSyncButtonFocusable}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  pendingCount > 0
                    ? styles.kuroSyncButtonInnerPrimary
                    : styles.kuroSyncButtonInnerSecondary,
                  isFocused && styles.buttonInnerFocused,
                ]}
              >
                {isFlushing ? (
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                ) : (
                  <ArrowsClockwise
                    size={16}
                    color={
                      pendingCount > 0
                        ? theme.colors.primary
                        : isFocused
                          ? theme.colors.text
                          : theme.colors.textSecondary
                    }
                    weight="bold"
                  />
                )}
                <Text
                  style={[
                    pendingCount > 0
                      ? styles.kuroSyncButtonTextPrimary
                      : styles.kuroSyncButtonTextSecondary,
                    isFocused && styles.textFocused,
                  ]}
                >
                  SINCRONIZZA CODA
                </Text>
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      </View>

      {/* Preferenza Audio AnimeWorld (MAL -> App) */}
      <View style={styles.sliderSectionBlock}>
        <Text style={styles.sliderRowTitle}>
          PREFERENZA AUDIO ANIMEWORLD (MAL → APP)
        </Text>
        <SpatialNavigationView direction="horizontal" style={styles.toggleRow}>
          {MAL_AUDIO_OPTIONS.map((opt) => {
            const active = malSettings.audioPreference === opt.value;
            return (
              <TVFocusable
                key={opt.value}
                onSelect={() => handleSelectAudioPreference(opt.value)}
                style={styles.toggleItemFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.toggleItemInner,
                      active && styles.toggleItemInnerActive,
                      isFocused && styles.buttonInnerFocused,
                    ]}
                  >
                    {active ? (
                      <CheckCircle
                        size={16}
                        color={theme.colors.primary}
                        weight="fill"
                      />
                    ) : (
                      <CircleIcon
                        size={16}
                        color={theme.colors.textMuted}
                        weight="bold"
                      />
                    )}
                    <Text
                      style={[
                        styles.toggleItemText,
                        active && styles.toggleItemTextActive,
                        isFocused && styles.textFocused,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </View>
                )}
              </TVFocusable>
            );
          })}
        </SpatialNavigationView>
      </View>

      {/* Serie Ignorate & Disconnessione */}
      {(ignoredCount > 0 || authStatus.isConnected) && (
        <SpatialNavigationView
          direction="horizontal"
          style={styles.kuroSyncActionsRow}
        >
          {ignoredCount > 0 && (
            <TVFocusable
              onSelect={handleClearIgnored}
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
                  <Eye
                    size={16}
                    weight="bold"
                    color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.kuroSyncButtonTextSecondary,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    RIPRISTINA IGNORATE ({ignoredCount})
                  </Text>
                </View>
              )}
            </TVFocusable>
          )}

          {authStatus.isConnected && (
            <TVFocusable
              onSelect={() => {
                setIsLogoutConfirmOpen(true);
                onConfirmModalChange?.(true);
              }}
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
                  <SignOut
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
                    DISCONNETTI ACCOUNT
                  </Text>
                </View>
              )}
            </TVFocusable>
          )}
        </SpatialNavigationView>
      )}

      <TVConfirmModal
        visible={isLogoutConfirmOpen}
        title="DISCONNETTI MYANIMELIST"
        message="VUOI DISCONNETTERE IL TUO ACCOUNT MYANIMELIST DA QUESTA TV? LA CRONOLOGIA E I PREFERITI LOCALI NON VERRANNO TOCCATI."
        confirmLabel="DISCONNETTI"
        cancelLabel="ANNULLA"
        confirmVariant="danger"
        onConfirm={handleConfirmLogout}
        onCancel={() => {
          setIsLogoutConfirmOpen(false);
          onConfirmModalChange?.(false);
        }}
      />
    </SpatialNavigationView>
  );
};
