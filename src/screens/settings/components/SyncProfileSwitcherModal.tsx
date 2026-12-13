import React, { useState, useEffect, useRef, useCallback } from "react";
import { View, Text, Modal, ActivityIndicator } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import {
  SpatialNavigationRoot,
  SpatialNavigationView,
} from "react-tv-space-navigation";
import {
  Users,
  ArrowsClockwise,
  WarningCircle,
  X,
} from "phosphor-react-native";
import { TVFocusable } from "@/components/tv-focusable";
import { SyncManager, type ProfileItem } from "@/services";
import { styles } from "../settings.styles";
import { KuroSyncProfileStrip } from "./KuroSyncProfileStrip";

export interface SyncProfileSwitcherModalProps {
  visible: boolean;
  activeProfileId: string;
  onClose: () => void;
  onProfileSelected?: (profile: ProfileItem) => void;
  onProposeLogin?: () => void;
}

const SyncProfileSwitcherModalContent: React.FC<{
  activeProfileId: string;
  onClose: () => void;
  onProfileSelected?: (profile: ProfileItem) => void;
  onProposeLogin?: () => void;
}> = ({ activeProfileId, onClose, onProfileSelected, onProposeLogin }) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [switchingProfileId, setSwitchingProfileId] = useState<string | null>(
    null,
  );
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const applyLoadProfilesResult = useCallback(
    (res: Awaited<ReturnType<typeof SyncManager.listProfilesWithRetries>>) => {
      if (!isMountedRef.current) return;
      if (res.ok) {
        setProfiles(res.profiles);
      } else {
        setErrorMsg(res.error || "Impossibile recuperare i profili.");
        if (res.wasLoggedOut) {
          onClose();
          onProposeLogin?.();
        }
      }
      setIsLoading(false);
      setRetryFeedback(null);
    },
    [onClose, onProposeLogin],
  );

  const loadProfiles = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    setRetryFeedback(null);
    try {
      const res = await SyncManager.listProfilesWithRetries(2, (attempt, max) => {
        if (isMountedRef.current) {
          setRetryFeedback(`Connessione a KuroSync... (${attempt}/${max})`);
        }
      });
      applyLoadProfilesResult(res);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setErrorMsg(err?.message || "Impossibile recuperare i profili.");
      setIsLoading(false);
      setRetryFeedback(null);
    }
  }, [applyLoadProfilesResult]);

  useEffect(() => {
    let active = true;
    SyncManager.listProfilesWithRetries(2, (attempt, max) => {
      if (active && isMountedRef.current) {
        setRetryFeedback(`Connessione a KuroSync... (${attempt}/${max})`);
      }
    })
      .then((res) => {
        if (active) {
          applyLoadProfilesResult(res);
        }
      })
      .catch((err: any) => {
        if (active && isMountedRef.current) {
          setErrorMsg(err?.message || "Impossibile recuperare i profili.");
          setIsLoading(false);
          setRetryFeedback(null);
        }
      });
    return () => {
      active = false;
    };
  }, [applyLoadProfilesResult]);

  const handleSelectProfile = async (profile: ProfileItem) => {
    if (switchingProfileId) return;
    if (profile.id === activeProfileId) {
      onClose();
      return;
    }

    setSwitchingProfileId(profile.id);
    setErrorMsg(null);
    setRetryFeedback(null);

    try {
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
        onProfileSelected?.(profile);
        onClose();
      } else {
        setErrorMsg(res.error || "Passaggio al profilo fallito.");
        if (res.wasLoggedOut) {
          onClose();
          onProposeLogin?.();
        }
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setErrorMsg(err?.message || "Errore durante il cambio profilo.");
    } finally {
      if (isMountedRef.current) {
        setSwitchingProfileId(null);
        setRetryFeedback(null);
      }
    }
  };

  return (
    <View style={styles.kuroSyncModalOverlay}>
      <View style={styles.kuroSyncModalCard}>
        {/* Header */}
        <View style={styles.kuroSyncModalHeader}>
          <View style={styles.kuroSyncModalHeaderLeft}>
            <Users size={20} color={theme.colors.primary} weight="duotone" />
            <View style={styles.headerTexts}>
              <Text style={styles.kuroSyncModalTitle}>CAMBIA PROFILO</Text>
              <Text style={styles.kuroSyncModalSubtitle}>
                SELEZIONA IL PROFILO KUROSYNC DA ATTIVARE SU QUESTA TV
              </Text>
            </View>
          </View>
        </View>

        <SpatialNavigationView direction="vertical" style={styles.kuroSyncModalBody}>
          {isLoading || switchingProfileId ? (
            <View style={styles.kuroSyncModalLoadingBox}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text style={styles.kuroSyncModalLoadingText}>
                {retryFeedback ||
                  (switchingProfileId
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
              activeProfileId={activeProfileId}
              showActiveBadge
              onSelectProfile={handleSelectProfile}
            />
          )}

          {/* Bottom Actions */}
          <SpatialNavigationView
            direction="horizontal"
            style={styles.kuroSyncModalActionsRow}
          >
            {errorMsg && !isLoading && !switchingProfileId ? (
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

            <TVFocusable
              autoFocus={Boolean(!isLoading && !switchingProfileId && profiles.length === 0 && !errorMsg)}
              onSelect={switchingProfileId ? undefined : onClose}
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
      </View>
    </View>
  );
};

export const SyncProfileSwitcherModal: React.FC<SyncProfileSwitcherModalProps> = ({
  visible,
  activeProfileId,
  onClose,
  onProfileSelected,
  onProposeLogin,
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
        <SyncProfileSwitcherModalContent
          activeProfileId={activeProfileId}
          onClose={onClose}
          onProfileSelected={onProfileSelected}
          onProposeLogin={onProposeLogin}
        />
      </SpatialNavigationRoot>
    </Modal>
  );
};
