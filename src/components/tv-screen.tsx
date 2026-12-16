import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleProp,
  ViewStyle,
  BackHandler,
  DeviceEventEmitter,
  Platform,
} from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import {
  SpatialNavigationRoot,
  SpatialNavigationView,
  useLockSpatialNavigation,
  useSpatialNavigationDeviceType,
} from "react-tv-space-navigation";
import { useIsFocused, usePathname, useRouter } from "expo-router";

import {
  SyncManager,
  HARDWARE_KEYBOARD_EVENT,
  MOUSE_BUTTON_EVENT,
  isMousePointerEvent,
  isSecondaryMouseClick,
  type HardwareKeyboardEventPayload,
  type MouseButtonEventPayload,
  type SyncStatus,
} from "@/services";
import { TvPairingModal } from "@/screens/settings/components/TvPairingModal";
import { SyncMasterLoginModal } from "@/screens/settings/components/SyncMasterLoginModal";
import { SyncProfileSwitcherModal } from "@/screens/settings/components/SyncProfileSwitcherModal";
import { TVSidebar } from "./tv-sidebar";
import { ExitModal } from "./exit-modal";

type SidebarProfileModal = "profiles" | "pairing" | "login" | null;

interface TVScreenProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onDirectionHandledWithoutMovement?: () => void;
  withSidebar?: boolean;
  onBack?: () => void;
  isNavigationPaused?: boolean;
}

const SpatialNavigationLockBridge: React.FC<{ paused: boolean }> = ({ paused }) => {
  const { lock, unlock } = useLockSpatialNavigation();
  useEffect(() => {
    if (!paused) return;
    lock();
    return () => unlock();
  }, [paused, lock, unlock]);
  return null;
};

export const TVScreen: React.FC<TVScreenProps> = ({
  children,
  style,
  onDirectionHandledWithoutMovement,
  withSidebar = false,
  onBack,
  isNavigationPaused = false,
}) => {
  const { rt } = useUnistyles();
  void rt.themeName;
  const isFocused = useIsFocused();
  const router = useRouter();
  const pathname = usePathname();
  const [showExitModal, setShowExitModal] = useState<boolean>(false);
  const [activeProfileModal, setActiveProfileModal] =
    useState<SidebarProfileModal>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    SyncManager.getStatus(),
  );
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  const showExitModalRef = useRef(showExitModal);
  const activeProfileModalRef = useRef(activeProfileModal);
  const handleBackRef = useRef<() => boolean>(() => false);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { deviceTypeRef, setDeviceType } = useSpatialNavigationDeviceType();

  useEffect(() => {
    showExitModalRef.current = showExitModal;
  }, [showExitModal]);

  useEffect(() => {
    activeProfileModalRef.current = activeProfileModal;
  }, [activeProfileModal]);

  useEffect(() => {
    if (!withSidebar) return;
    return SyncManager.addSyncListener(setSyncStatus);
  }, [withSidebar]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showFeedbackBanner = useCallback((msg: string) => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    setProfileFeedback(msg);
    feedbackTimerRef.current = setTimeout(() => {
      setProfileFeedback(null);
      feedbackTimerRef.current = null;
    }, 2500);
  }, []);

  useEffect(() => {
    if (isFocused === false) return;
    const isHome = !pathname || pathname === "/" || pathname === "/index";

    const handleBack = () => {
      if (activeProfileModalRef.current) {
        setActiveProfileModal(null);
        return true;
      }
      if (showExitModalRef.current) {
        setShowExitModal(false);
        return true;
      }
      if (onBack) {
        onBack();
        return true;
      }
      if (withSidebar) {
        if (!isHome) {
          router.replace("/");
          return true;
        } else {
          setShowExitModal(true);
          return true;
        }
      }
      if (isHome) {
        setShowExitModal(true);
        return true;
      }
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
      return true;
    };

    handleBackRef.current = handleBack;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      handleBack,
    );

    const mouseButtonSubscription = DeviceEventEmitter.addListener(
      MOUSE_BUTTON_EVENT,
      (evt: MouseButtonEventPayload) => {
        if (evt?.button === "back" && evt?.action === "up") {
          handleBack();
        }
      },
    );

    const hwKeyboardSubscription = DeviceEventEmitter.addListener(
      HARDWARE_KEYBOARD_EVENT,
      (evt: HardwareKeyboardEventPayload) => {
        if (
          evt?.key === "Escape" &&
          evt?.eventKeyAction === 1 &&
          !evt?.isRepeat &&
          !evt?.isEditingText
        ) {
          handleBack();
        }
      },
    );

    let removeWebListener: (() => void) | undefined;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          handleBack();
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      removeWebListener = () =>
        window.removeEventListener("keydown", handleKeyDown);
    }

    return () => {
      handleBackRef.current = () => false;
      subscription.remove();
      mouseButtonSubscription.remove();
      hwKeyboardSubscription.remove();
      removeWebListener?.();
    };
  }, [withSidebar, isFocused, pathname, router, onBack]);

  const handleConfirmExit = () => {
    setShowExitModal(false);
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.close();
    } else {
      BackHandler.exitApp();
    }
  };

  const handleCancelExit = () => {
    setShowExitModal(false);
  };

  const handleProfilePress = useCallback(() => {
    setActiveProfileModal(SyncManager.isConnected() ? "profiles" : "pairing");
  }, []);

  return (
    <SpatialNavigationRoot
      isActive={isFocused !== false && !showExitModal && !activeProfileModal}
      onDirectionHandledWithoutMovement={onDirectionHandledWithoutMovement}
    >
      <SpatialNavigationLockBridge paused={isNavigationPaused} />
      <View
        style={[styles.container, style]}
        onPointerMoveCapture={(event: any) => {
          if (deviceTypeRef.current !== "remotePointer" && isMousePointerEvent(event)) {
            setDeviceType("remotePointer");
          }
        }}
        onPointerDownCapture={(event: any) => {
          if (deviceTypeRef.current !== "remotePointer" && isMousePointerEvent(event)) {
            setDeviceType("remotePointer");
          }
        }}
        onClick={(event: any) => {
          if (isSecondaryMouseClick(event)) {
            event?.stopPropagation?.();
            handleBackRef.current?.();
          }
        }}
      >
        {withSidebar ? (
          <SpatialNavigationView direction="horizontal" style={styles.layoutWrapper}>
            <TVSidebar
              onExitPress={() => setShowExitModal(true)}
              onProfilePress={handleProfilePress}
            />
            <SpatialNavigationView direction="vertical" style={styles.contentWithSidebar}>
              {children}
            </SpatialNavigationView>
          </SpatialNavigationView>
        ) : (
          <SpatialNavigationView direction="vertical" style={styles.contentRoot}>
            {children}
          </SpatialNavigationView>
        )}

        {profileFeedback ? (
          <View pointerEvents="none" style={styles.profileFeedbackBanner}>
            <Text style={styles.profileFeedbackText}>{profileFeedback}</Text>
          </View>
        ) : null}

        <ExitModal
          visible={showExitModal}
          onConfirm={handleConfirmExit}
          onCancel={handleCancelExit}
        />

        {withSidebar ? (
          <>
            <TvPairingModal
              visible={activeProfileModal === "pairing"}
              onClose={() => setActiveProfileModal(null)}
              onSuccess={({ profileName }) => {
                showFeedbackBanner(
                  `TV COLLEGATA AL PROFILO ${profileName.toUpperCase()}`,
                );
              }}
            />

            <SyncMasterLoginModal
              visible={activeProfileModal === "login"}
              onClose={() => setActiveProfileModal(null)}
              onSuccess={(profile) => {
                showFeedbackBanner(
                  `ACCESSO COMPLETATO: ${profile.name.toUpperCase()}`,
                );
              }}
            />

            <SyncProfileSwitcherModal
              visible={activeProfileModal === "profiles"}
              activeProfileId={syncStatus.profileId}
              onClose={() => setActiveProfileModal(null)}
              onProfileSelected={(profile) => {
                showFeedbackBanner(
                  `PROFILO ATTIVO: ${profile.name.toUpperCase()}`,
                );
              }}
              onProposeLogin={() => {
                setActiveProfileModal("login");
              }}
            />
          </>
        ) : null}
      </View>
    </SpatialNavigationRoot>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  layoutWrapper: {
    flex: 1,
    flexDirection: "row",
  },
  contentWithSidebar: {
    flex: 1,
    marginLeft: 72,
  },
  contentRoot: {
    flex: 1,
  },
  profileFeedbackBanner: {
    position: "absolute",
    top: 24,
    right: 32,
    zIndex: 9999,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.success,
    borderWidth: 1.5,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 10,
  },
  profileFeedbackText: {
    color: theme.colors.success,
    fontFamily: theme.typography.fontFamily,
    fontSize: theme.typography.body.fontSize,
    fontWeight: "600",
    textTransform: "uppercase",
  },
}));
