import React, { useState, useEffect, useRef } from "react";
import { View, Text, ActivityIndicator, Linking } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SpatialNavigationView } from "react-tv-space-navigation";
import {
  CloudCheck,
  CloudSlash,
  QrCode,
  Key,
  Users,
  ArrowsClockwise,
  SignOut,
  WarningCircle,
  CheckCircle,
  GithubLogo,
  ArrowSquareOut,
} from "phosphor-react-native";
import { TVFocusable, TVBadge, TVConfirmModal } from "@/components";
import { SyncManager, KUROSYNC_GITHUB_REPO_URL, type SyncStatus } from "@/services";
import { styles } from "../settings.styles";
import { TvPairingModal } from "./TvPairingModal";
import { SyncMasterLoginModal } from "./SyncMasterLoginModal";
import { SyncProfileSwitcherModal } from "./SyncProfileSwitcherModal";

export type KuroSyncModalType =
  | "pairing"
  | "login"
  | "profiles"
  | "disconnect"
  | null;

export interface KuroSyncSectionProps {
  activeModal?: KuroSyncModalType;
  onChangeModal?: (modal: KuroSyncModalType) => void;
  showFeedback?: (msg: string) => void;
}

function formatSyncTime(timestamp: number | null): string {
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
    second: "2-digit",
  });
  if (isToday) {
    return `OGGI ALLE ${timeStr}`;
  }
  const dateStr = date.toLocaleDateString([], {
    day: "2-digit",
    month: "2-digit",
  });
  return `${dateStr} ALLE ${timeStr}`;
}

export const KuroSyncSection: React.FC<KuroSyncSectionProps> = ({
  activeModal,
  onChangeModal,
  showFeedback,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    SyncManager.getStatus(),
  );
  const [internalModal, setInternalModal] = useState<KuroSyncModalType>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentModal = activeModal !== undefined ? activeModal : internalModal;
  const setModal = (next: KuroSyncModalType) => {
    if (onChangeModal) {
      onChangeModal(next);
    } else {
      setInternalModal(next);
    }
  };

  useEffect(() => {
    const unsub = SyncManager.addSyncListener((status) => {
      setSyncStatus(status);
    });
    return () => {
      unsub();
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

  const handleSyncNow = async () => {
    setLocalNotice(null);
    const res = await SyncManager.performFullSync();
    if (res.ok) {
      flashNotice(
        `SINCRONIZZAZIONE COMPLETATA (+${res.upserts} / -${res.deletions})`,
      );
    } else {
      flashNotice(res.error || "ERRORE DI SINCRONIZZAZIONE");
    }
  };

  const handleConfirmDisconnect = async () => {
    setModal(null);
    await SyncManager.disconnect();
    flashNotice("KUROSYNC DISCONNESSO");
  };

  const profileInitial = (syncStatus.profileName || "P").trim().charAt(0).toUpperCase() || "P";

  return (
    <SpatialNavigationView
      key={syncStatus.isConnected ? "kurosync-connected" : "kurosync-disconnected"}
      direction="vertical"
      style={styles.groupSubSection}
    >
      {/* Compact Mobile-Style Hub Hero Banner */}
      <View
        style={[
          styles.hubHeroCard,
          syncStatus.isConnected && styles.hubHeroCardConnected,
        ]}
      >
        <View
          style={[
            styles.hubHeroAvatar,
            syncStatus.isConnected && styles.hubHeroAvatarConnected,
          ]}
        >
          {syncStatus.isConnected ? (
            <Text style={styles.hubHeroAvatarText}>{profileInitial}</Text>
          ) : (
            <CloudSlash
              size={20}
              color={theme.colors.primary}
              weight="duotone"
            />
          )}
        </View>

        <View style={styles.hubHeroInfo}>
          <View style={styles.hubHeroTitleRow}>
            <Text numberOfLines={1} style={styles.hubHeroProfileName}>
              {syncStatus.isConnected
                ? `KUROSYNC • ${syncStatus.profileName}`
                : "KUROSYNC"}
            </Text>
            <TVBadge
              variant={syncStatus.isConnected ? "success" : "subtle"}
              size="sm"
              label={syncStatus.isConnected ? "CONNESSO" : "NON COLLEGATO"}
            />
          </View>

          {syncStatus.isConnected ? (
            <View style={styles.hubHeroStatusRow}>
              {syncStatus.isSyncing ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : (
                <View
                  style={[
                    styles.hubHeroStatusDot,
                    {
                      backgroundColor:
                        syncStatus.pendingCount > 0
                          ? theme.colors.warning
                          : theme.colors.success,
                    },
                  ]}
                />
              )}
              <Text
                style={[
                  styles.hubHeroStatusText,
                  {
                    color: syncStatus.isSyncing
                      ? theme.colors.primary
                      : syncStatus.pendingCount > 0
                        ? theme.colors.warning
                        : theme.colors.success,
                  },
                ]}
              >
                {syncStatus.isSyncing
                  ? "SINCRONIZZAZIONE..."
                  : syncStatus.pendingCount === 0
                    ? "SINCRONIZZATO"
                    : `${syncStatus.pendingCount} IN ATTESA`}
              </Text>
              <Text
                numberOfLines={1}
                ellipsizeMode="middle"
                style={styles.hubHeroMetaText}
              >
                {`• ${(syncStatus.serverUrl || "").replace(/^https?:\/\//i, "")} • SYNC: ${formatSyncTime(syncStatus.lastSyncTime)}`}
              </Text>
            </View>
          ) : (
            <Text numberOfLines={2} style={styles.kuroSyncDesc}>
              COLLEGA QUESTA TV AL TUO SERVER KUROSYNC TRAMITE CODICE QR / PIN
              OPPURE ACCEDI CON MASTER PASSWORD.
            </Text>
          )}
        </View>

        {syncStatus.isConnected ? (
          <CloudCheck
            size={20}
            color={theme.colors.success}
            weight="duotone"
          />
        ) : null}
      </View>

      {localNotice ? (
        <View style={styles.kuroSyncNoticeBox}>
          <CheckCircle
            size={16}
            color={theme.colors.primary}
            weight="bold"
          />
          <Text style={styles.kuroSyncNoticeText}>{localNotice}</Text>
        </View>
      ) : syncStatus.lastError && syncStatus.isConnected ? (
        <View style={[styles.kuroSyncNoticeBox, styles.kuroSyncNoticeError]}>
          <WarningCircle
            size={16}
            color={theme.colors.error}
            weight="bold"
          />
          <Text
            style={[styles.kuroSyncNoticeText, styles.kuroSyncNoticeTextError]}
          >
            {syncStatus.lastError}
          </Text>
        </View>
      ) : null}

      {syncStatus.isConnected ? (
        <SpatialNavigationView
          key="kurosync-connected-actions"
          direction="horizontal"
          style={styles.kuroSyncActionsRow}
        >
          <TVFocusable
            autoFocus
            onSelect={syncStatus.isSyncing ? undefined : handleSyncNow}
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
                {syncStatus.isSyncing ? (
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                ) : (
                  <ArrowsClockwise
                    size={16}
                    color={
                      isFocused ? theme.colors.focusRing : theme.colors.primary
                    }
                    weight="bold"
                  />
                )}
                <Text
                  style={[
                    styles.kuroSyncButtonTextPrimary,
                    isFocused && styles.textFocused,
                  ]}
                >
                  {syncStatus.isSyncing
                    ? "SINCRONIZZAZIONE..."
                    : "SINCRONIZZA ORA"}
                </Text>
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            onSelect={() => setModal("profiles")}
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
                <Users
                  size={16}
                  color={
                    isFocused
                      ? theme.colors.text
                      : theme.colors.textSecondary
                  }
                  weight="bold"
                />
                <Text
                  style={[
                    styles.kuroSyncButtonTextSecondary,
                    isFocused && styles.textFocused,
                  ]}
                >
                  CAMBIA PROFILO
                </Text>
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            onSelect={() => setModal("disconnect")}
            style={styles.kuroSyncButtonCompactFocusable}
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
                  color={
                    isFocused ? theme.colors.text : theme.colors.error
                  }
                  weight="bold"
                />
                <Text
                  style={[
                    styles.kuroSyncButtonTextDanger,
                    isFocused && styles.textFocused,
                  ]}
                >
                  DISCONNETTI
                </Text>
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      ) : (
        <SpatialNavigationView
          key="kurosync-disconnected-actions"
          direction="horizontal"
          style={styles.kuroSyncActionsRow}
        >
          <TVFocusable
            autoFocus
            onSelect={() => setModal("pairing")}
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
                <QrCode
                  size={16}
                  color={
                    isFocused ? theme.colors.focusRing : theme.colors.primary
                  }
                  weight="bold"
                />
                <Text
                  style={[
                    styles.kuroSyncButtonTextPrimary,
                    isFocused && styles.textFocused,
                  ]}
                >
                  COLLEGA TV (QR / PIN)
                </Text>
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            onSelect={() => setModal("login")}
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
                <Key
                  size={16}
                  color={
                    isFocused
                      ? theme.colors.text
                      : theme.colors.textSecondary
                  }
                  weight="bold"
                />
                <Text
                  style={[
                    styles.kuroSyncButtonTextSecondary,
                    isFocused && styles.textFocused,
                  ]}
                >
                  ACCEDI CON PASSWORD
                </Text>
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      )}

      {/* GitHub Repository / Self-hosting Link */}
      <SpatialNavigationView
        direction="horizontal"
        style={styles.githubRepoRow}
      >
        <TVFocusable
          focusScale={1.015}
          onSelect={() => {
            Linking.openURL(KUROSYNC_GITHUB_REPO_URL).catch(() => {
              flashNotice(KUROSYNC_GITHUB_REPO_URL.toUpperCase());
            });
          }}
          style={styles.githubRepoButtonFocusable}
          focusedStyle={styles.noOuterBorderFocused}
          accessibilityLabel="GUIDA E REPO GITHUB KUROTV_S"
        >
          {({ isFocused }) => (
            <View
              style={[
                styles.githubRepoButtonInner,
                isFocused && styles.buttonInnerFocused,
              ]}
            >
              <GithubLogo
                size={16}
                weight="bold"
                color={isFocused ? theme.colors.focusRing : theme.colors.text}
              />
              <Text
                style={[
                  styles.githubRepoButtonText,
                  isFocused && styles.textFocused,
                ]}
              >
                REPO & SELF-HOSTING (KUROTV_S)
              </Text>
              <ArrowSquareOut
                size={14}
                color={
                  isFocused ? theme.colors.focusRing : theme.colors.textMuted
                }
              />
            </View>
          )}
        </TVFocusable>
      </SpatialNavigationView>

      {/* Modals */}
      <TvPairingModal
        visible={currentModal === "pairing"}
        onClose={() => setModal(null)}
        onSuccess={({ profileName }) => {
          flashNotice(`TV COLLEGATA AL PROFILO ${profileName.toUpperCase()}`);
        }}
      />

      <SyncMasterLoginModal
        visible={currentModal === "login"}
        onClose={() => setModal(null)}
        onSuccess={(profile) => {
          flashNotice(`ACCESSO COMPLETATO: ${profile.name.toUpperCase()}`);
        }}
      />

      <SyncProfileSwitcherModal
        visible={currentModal === "profiles"}
        activeProfileId={syncStatus.profileId}
        onClose={() => setModal(null)}
        onProfileSelected={(profile) => {
          flashNotice(`PROFILO ATTIVO: ${profile.name.toUpperCase()}`);
        }}
        onProposeLogin={() => {
          setModal("login");
        }}
      />

      <TVConfirmModal
        visible={currentModal === "disconnect"}
        title="Disconnettere KuroSync?"
        message="I preferiti, la cronologia e i progressi resteranno salvati su questa TV, ma la sincronizzazione remota verrà interrotta."
        confirmLabel="Disconnetti"
        cancelLabel="Annulla"
        confirmVariant="danger"
        onConfirm={handleConfirmDisconnect}
        onCancel={() => setModal(null)}
      />
    </SpatialNavigationView>
  );
};
