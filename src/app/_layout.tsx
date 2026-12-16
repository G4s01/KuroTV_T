import {
  applyCustomColors,
  applyThemeColors,
  resetThemeToDefaults,
  applyPikachuTheme,
  applyOrchidTheme,
  applyRainbowTheme,
} from '@/theme';
import React, { useEffect, useState } from 'react';
import { Stack, usePathname, useRouter } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Directions,
  SpatialNavigation,
  SpatialNavigationDeviceTypeProvider,
} from 'react-tv-space-navigation';
import {
  Platform,
  DeviceEventEmitter,
  AppState,
  View,
  Text,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  UnistylesRuntime,
  StyleSheet,
  useUnistyles,
} from 'react-native-unistyles';
import {
  AppStorage,
  UpdaterService,
  UpdateStore,
  SyncManager,
  MalAuthService,
  MalSyncService,
  consumePendingSearchQuery,
  subscribeExternalSearchQueries,
  dispatchMouseScroll,
  PointerDeviceProvider,
  usePointerDevice,
  MOUSE_SCROLL_EVENT,
  HARDWARE_KEYBOARD_EVENT,
  isTextInputFocused,
  blurCurrentlyFocusedTextInput,
  resolveGlobalKeyboardDirection,
  isGlobalSearchShortcut,
  type HardwareKeyboardEventPayload,
  type MouseScrollEventPayload,
  type UpdateManifest,
} from '@/services';
import { UpdateModal, TVConfirmModal } from '@/components';

// Hydrate active scraper mirror synchronously before child routes mount and issue queries
AppStorage.hydrateScraperConfigSync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60 * 5, // 5 minutes
    },
  },
});

// Configure Spatial Navigation remote control at module initialization (before any component mounts)
const nativeKeyMapping: Record<string, Directions> = {
  right: Directions.RIGHT,
  left: Directions.LEFT,
  up: Directions.UP,
  down: Directions.DOWN,
  select: Directions.ENTER,
  enter: Directions.ENTER,
  dpadRight: Directions.RIGHT,
  dpadLeft: Directions.LEFT,
  dpadUp: Directions.UP,
  dpadDown: Directions.DOWN,
  dpadCenter: Directions.ENTER,
  longUp: Directions.UP,
  longDown: Directions.DOWN,
  longLeft: Directions.LEFT,
  longRight: Directions.RIGHT,
  longSelect: Directions.LONG_ENTER,
};

const webKeyMapping: Record<string, Directions> = {
  ArrowRight: Directions.RIGHT,
  ArrowLeft: Directions.LEFT,
  ArrowUp: Directions.UP,
  ArrowDown: Directions.DOWN,
  Enter: Directions.ENTER,
};

type SpatialCallback = (direction: Directions) => void;
const subscribers: SpatialCallback[] = [];
const activeDownKeys = new Set<string>();
let activeRoutePathname = '/';
let globalVoiceSearchHandler: (() => void) | null = null;
let globalKeyboardSearchHandler: (() => void) | null = null;
let lastGlobalVoiceTriggerAt = 0;
let setGlobalDeviceTypeHandler: ((mode: 'remoteKeys' | 'remotePointer') => void) | null = null;

if (Platform.OS !== 'web') {
  const hwKeyGlobal = globalThis as typeof globalThis & {
    __kurotvHwKeySubscription?: { remove?: () => void };
    __kurotvHwKeyboardSubscription?: { remove?: () => void };
    __kurotvMouseScrollSubscription?: { remove?: () => void };
  };
  hwKeyGlobal.__kurotvHwKeySubscription?.remove?.();
  hwKeyGlobal.__kurotvHwKeySubscription = DeviceEventEmitter.addListener('onHWKeyEvent', (event: any) => {
    if (!event || !event.eventType) return;
    const action = event.eventKeyAction !== undefined ? Number(event.eventKeyAction) : undefined;
    const eventType = event.eventType;

    if (eventType === 'rawDpadLeft' || eventType === 'rawDpadRight') {
      return;
    }

    if (eventType === 'voiceSearch') {
      const now = Date.now();
      if (now - lastGlobalVoiceTriggerAt < 250) return;
      lastGlobalVoiceTriggerAt = now;
      const cleanPath = (activeRoutePathname || '/').replace(/\/$/, '') || '/';
      if (cleanPath === '/player' || cleanPath.startsWith('/player/')) {
        return;
      }
      if (cleanPath !== '/search' && !cleanPath.startsWith('/search/')) {
        globalVoiceSearchHandler?.();
      }
      return;
    }

    // Deduplicate: If ACTION_DOWN (0) is emitted, handle it and mark as active so ACTION_UP (1) is ignored.
    // In react-native-tvos default on Android TV, only ACTION_UP (1) is emitted, which will be handled normally.
    if (action === 0) {
      activeDownKeys.add(eventType);
    } else if (action === 1) {
      if (activeDownKeys.has(eventType)) {
        activeDownKeys.delete(eventType);
        return;
      }
    }

    const dir = nativeKeyMapping[eventType];
    if (dir) {
      if (isTextInputFocused()) {
        if (dir === Directions.UP || dir === Directions.DOWN) {
          blurCurrentlyFocusedTextInput();
        } else {
          return;
        }
      }
      const activeSubscriber = subscribers[subscribers.length - 1];
      console.log('[KuroTV_Key] forwarding dir:', dir, 'to subscriber index:', subscribers.length - 1);
      if (activeSubscriber) {
        setGlobalDeviceTypeHandler?.('remoteKeys');
        activeSubscriber(dir);
      }
    }
  });

  hwKeyGlobal.__kurotvHwKeyboardSubscription?.remove?.();
  hwKeyGlobal.__kurotvHwKeyboardSubscription = DeviceEventEmitter.addListener(
    HARDWARE_KEYBOARD_EVENT,
    (event: HardwareKeyboardEventPayload) => {
      if (!event || isTextInputFocused()) return;
      const cleanPath = (activeRoutePathname || '/').replace(/\/$/, '') || '/';
      if (isGlobalSearchShortcut(event, cleanPath)) {
        globalKeyboardSearchHandler?.();
        return;
      }
      const navDir = resolveGlobalKeyboardDirection(event, cleanPath);
      if (!navDir) return;
      const mappedDir = nativeKeyMapping[navDir];
      if (!mappedDir) return;
      const activeSubscriber = subscribers[subscribers.length - 1];
      if (activeSubscriber) {
        setGlobalDeviceTypeHandler?.('remoteKeys');
        activeSubscriber(mappedDir);
      }
    },
  );

  hwKeyGlobal.__kurotvMouseScrollSubscription?.remove?.();
  hwKeyGlobal.__kurotvMouseScrollSubscription = DeviceEventEmitter.addListener(
    MOUSE_SCROLL_EVENT,
    (event: MouseScrollEventPayload) => {
      if (!event) return;
      setGlobalDeviceTypeHandler?.('remotePointer');
      dispatchMouseScroll(event);
    },
  );
}

SpatialNavigation.configureRemoteControl({
  remoteControlSubscriber: (callback) => {
    if (Platform.OS === 'web') {
      const listener = (event: KeyboardEvent) => {
        const tag = (event.target as { tagName?: string } | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || isTextInputFocused()) {
          return;
        }
        const dir = webKeyMapping[event.code];
        if (dir) {
          callback(dir);
        }
      };
      window.addEventListener('keydown', listener);
      return listener;
    }

    subscribers.push(callback);
    return callback;
  },
  remoteControlUnsubscriber: (subscriber) => {
    if (Platform.OS === 'web') {
      window.removeEventListener('keydown', subscriber as any);
    } else {
      const index = subscribers.indexOf(subscriber as SpatialCallback);
      if (index !== -1) {
        subscribers.splice(index, 1);
      }
    }
  },
});

const DeviceTypeBridge: React.FC = () => {
  const { deviceTypeRef, setDeviceType } = usePointerDevice();

  useEffect(() => {
    setGlobalDeviceTypeHandler = (mode) => {
      if (deviceTypeRef.current !== mode) {
        setDeviceType(mode);
      }
    };
    return () => {
      setGlobalDeviceTypeHandler = null;
    };
  }, [deviceTypeRef, setDeviceType]);

  return null;
};

export default function RootLayout() {
  const { theme } = useUnistyles();
  const router = useRouter();
  const pathname = usePathname();
  const [availableUpdate, setAvailableUpdate] = useState<UpdateManifest | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState<boolean>(false);
  const [syncRetryBanner, setSyncRetryBanner] = useState<string | null>(null);
  const [syncAuthLostModalVisible, setSyncAuthLostModalVisible] = useState<boolean>(false);

  useEffect(() => {
    activeRoutePathname = pathname || '/';
  }, [pathname]);

  useEffect(() => {
    globalVoiceSearchHandler = () => {
      router.replace({
        pathname: '/search',
        params: { voiceTrigger: String(Date.now()) },
      } as any);
    };
    globalKeyboardSearchHandler = () => {
      router.replace('/search' as any);
    };

    const routeExternalQuery = (externalQuery: string) => {
      const cleanPath = (activeRoutePathname || '/').replace(/\/$/, '') || '/';
      if (cleanPath === '/search' || cleanPath.startsWith('/search/')) {
        return;
      }
      router.replace({
        pathname: '/search',
        params: {
          externalQuery,
          externalTrigger: String(Date.now()),
        },
      } as any);
    };

    void consumePendingSearchQuery().then((pending) => {
      if (pending) {
        routeExternalQuery(pending);
      }
    });
    const unsubExternal = subscribeExternalSearchQueries((incoming) => {
      void consumePendingSearchQuery();
      routeExternalQuery(incoming);
    });

    return () => {
      globalVoiceSearchHandler = null;
      globalKeyboardSearchHandler = null;
      unsubExternal();
    };
  }, [router]);

  useEffect(() => {
    // Restore persisted theme on app launch
    const settings = AppStorage.getSettings();
    if (settings.themeFamily === 'pikachu') {
      const pMode = settings.pikachuMode || 'dark';
      const unistylesTheme = pMode === 'light' ? 'light' : 'oled';
      UnistylesRuntime.setTheme(unistylesTheme);
      applyPikachuTheme(unistylesTheme);
    } else if (settings.themeFamily === 'orchid') {
      const oMode = settings.orchidMode || 'dark';
      const unistylesTheme = oMode === 'light' ? 'light' : 'oled';
      UnistylesRuntime.setTheme(unistylesTheme);
      applyOrchidTheme(unistylesTheme);
    } else if (settings.themeFamily === 'rainbow') {
      const rMode = settings.rainbowMode || 'dark';
      const unistylesTheme = rMode === 'light' ? 'light' : 'oled';
      UnistylesRuntime.setTheme(unistylesTheme);
      applyRainbowTheme(unistylesTheme);
    } else if (settings.themeFamily === 'custom') {
      UnistylesRuntime.setTheme('custom');
      const savedCustom = AppStorage.getCustomColors('custom');
      if (savedCustom && Object.keys(savedCustom).length > 0) {
        applyCustomColors(savedCustom);
      } else {
        resetThemeToDefaults('custom');
      }
    } else {
      const savedCustomOled = AppStorage.getCustomColors('oled');
      if (savedCustomOled && Object.keys(savedCustomOled).length > 0) {
        applyThemeColors('oled', savedCustomOled);
        applyCustomColors(savedCustomOled);
      }
      const savedCustomLight = AppStorage.getCustomColors('light');
      if (savedCustomLight && Object.keys(savedCustomLight).length > 0) {
        applyThemeColors('light', savedCustomLight);
      }
      if (settings.themeMode === 'oled' || settings.themeMode === 'light') {
        UnistylesRuntime.setTheme(settings.themeMode);
      }
    }

    // Ensure scraper mirror matches persisted settings or last healthy failover TLD
    AppStorage.hydrateScraperConfigSync();

    // One-time cold startup cleanup of expired history
    try {
      AppStorage.cleanupExpiredHistory();
    } catch (e) {
      console.warn('[RootLayout] History cleanup warning:', e);
    }

    let isMounted = true;

    // Silent OTA update check on launch
    UpdaterService.checkForUpdates()
      .then((result) => {
        if (!isMounted) return;
        UpdateStore.setStartupCheckFinished(true);
        if (result.isUpdateAvailable && result.manifest) {
          UpdateStore.setPendingUpdate(result);
          setAvailableUpdate(result.manifest);
          setShowUpdateModal(true);
        } else if (!result.error) {
          UpdateStore.clearUpdate();
        }
      })
      .catch((err) => {
        if (isMounted) UpdateStore.setStartupCheckFinished(true);
        console.warn('[RootLayout] Silent update check warning:', err?.message || err);
      });

    // KuroSync cold startup sync (non-blocking, with network retry HUD and auth expiry modal)
    const startupSyncTimer = setTimeout(() => {
      if (!isMounted || !SyncManager.isConnected()) return;
      SyncManager.performFullSyncWithRetries(2, (attempt, maxRetries) => {
        if (!isMounted) return;
        setSyncRetryBanner(`KuroSync: errore di rete. Riprovo (${attempt}/${maxRetries})...`);
      })
        .then((res) => {
          if (!isMounted) return;
          setSyncRetryBanner(null);
          if (res.ok) {
            SyncManager.startPeriodicSync(60000);
          } else if (res.wasLoggedOut) {
            setSyncAuthLostModalVisible(true);
          }
          if (MalAuthService.isConnected()) {
            if (MalSyncService.getPendingUpdatesCount() > 0) {
              void MalSyncService.flushPendingUpdates().catch(() => {});
            }
            void MalSyncService.warmListCacheIfStale().catch(() => {});
          }
        })
        .catch(() => {
          if (isMounted) setSyncRetryBanner(null);
        });
    }, 1200);

    // KuroSync lifecycle synchronization on foreground/background transitions
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        const flushMalIfConnected = () => {
          if (MalAuthService.isConnected()) {
            void MalSyncService.flushPendingUpdates().catch(() => {});
            void MalSyncService.warmListCacheIfStale().catch(() => {});
          }
        };
        if (SyncManager.isConnected()) {
          SyncManager.startPeriodicSync(60000);
          SyncManager.pullDelta()
            .catch(() => {})
            .finally(flushMalIfConnected);
        } else {
          flushMalIfConnected();
        }
      } else if (nextState === 'background' || nextState === 'inactive') {
        if (SyncManager.isConnected()) {
          SyncManager.stopPeriodicSync();
          SyncManager.pushPending(true).catch(() => {});
        }
      }
    });

    return () => {
      isMounted = false;
      clearTimeout(startupSyncTimer);
      appStateSub.remove();
      SyncManager.stopPeriodicSync();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SpatialNavigationDeviceTypeProvider>
        <PointerDeviceProvider>
          <DeviceTypeBridge />
        <StatusBar hidden />
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'fade',
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="detail" />
          <Stack.Screen name="player" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="search" />
          <Stack.Screen name="schedule" />
          <Stack.Screen name="upcoming" />
          <Stack.Screen name="favorites" />
          <Stack.Screen name="history" />
          <Stack.Screen name="mal" />
        </Stack>
        <UpdateModal
          visible={showUpdateModal}
          manifest={availableUpdate}
          onClose={() => setShowUpdateModal(false)}
        />
        {syncRetryBanner && (
          <View pointerEvents="none" style={styles.syncHudBanner}>
            <ActivityIndicator size="small" color={theme.colors.primary} />
            <Text style={styles.syncHudText}>{syncRetryBanner}</Text>
          </View>
        )}
          <TVConfirmModal
            visible={syncAuthLostModalVisible}
            title="Sessione KuroSync scaduta"
            message="Questo dispositivo è stato disconnesso o rimosso dal server KuroSync. Apri le impostazioni per ricollegarlo."
            confirmLabel="Apri Impostazioni"
            cancelLabel="Più tardi"
            confirmVariant="primary"
            onConfirm={() => {
              setSyncAuthLostModalVisible(false);
              router.replace('/settings');
            }}
            onCancel={() => setSyncAuthLostModalVisible(false)}
          />
        </PointerDeviceProvider>
      </SpatialNavigationDeviceTypeProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create((theme) => ({
  syncHudBanner: {
    position: 'absolute',
    bottom: 24,
    right: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceGlassElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    zIndex: 999,
  },
  syncHudText: {
    fontFamily: theme.typography.fontFamily,
    color: theme.colors.text,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
}));
