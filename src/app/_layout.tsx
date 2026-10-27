import {
  applyCustomColors,
  applyThemeColors,
  PIKACHU_DARK_COLORS,
  PIKACHU_LIGHT_COLORS,
} from '@/theme';
import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Directions,
  SpatialNavigation,
  SpatialNavigationDeviceTypeProvider,
} from 'react-tv-space-navigation';
import { Platform, DeviceEventEmitter } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { UnistylesRuntime, useUnistyles } from 'react-native-unistyles';
import {
  AppStorage,
  UpdaterService,
  scraperConfig,
  type UpdateManifest,
} from '@/services';
import { UpdateModal } from '@/components';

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
  longSelect: Directions.ENTER,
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

if (Platform.OS !== 'web') {
  DeviceEventEmitter.addListener('onHWKeyEvent', (event: any) => {
    if (!event || !event.eventType) return;
    const action = event.eventKeyAction !== undefined ? Number(event.eventKeyAction) : undefined;
    const eventType = event.eventType;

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
      const activeSubscriber = subscribers[subscribers.length - 1];
      console.log('[KuroTV_Key] forwarding dir:', dir, 'to subscriber index:', subscribers.length - 1);
      if (activeSubscriber) {
        activeSubscriber(dir);
      }
    }
  });
}

SpatialNavigation.configureRemoteControl({
  remoteControlSubscriber: (callback) => {
    if (Platform.OS === 'web') {
      const listener = (event: KeyboardEvent) => {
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

export default function RootLayout() {
  const { theme } = useUnistyles();
  const [availableUpdate, setAvailableUpdate] = useState<UpdateManifest | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState<boolean>(false);

  useEffect(() => {
    // Restore persisted theme on app launch
    const settings = AppStorage.getSettings();
    if (settings.themeFamily === 'pikachu') {
      const pMode = settings.pikachuMode || 'dark';
      const colors = pMode === 'light' ? PIKACHU_LIGHT_COLORS : PIKACHU_DARK_COLORS;
      const unistylesTheme = pMode === 'light' ? 'light' : 'oled';
      UnistylesRuntime.setTheme(unistylesTheme);
      applyThemeColors(unistylesTheme, colors);
      if (unistylesTheme === 'oled') {
        applyCustomColors(colors);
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
      if (settings.themeMode === 'oled' || settings.themeMode === 'light' || settings.themeMode === 'custom') {
        UnistylesRuntime.setTheme(settings.themeMode);
      }
    }

    // Restore scraper mirror or custom domain
    if (settings.customDomain && settings.tld === settings.customDomain) {
      scraperConfig.setBaseUrl(`https://${settings.customDomain}`);
    } else if (settings.tld) {
      scraperConfig.setTld(settings.tld);
    }

    // Silent OTA update check on launch
    UpdaterService.checkForUpdates()
      .then((result) => {
        if (result.isUpdateAvailable && result.manifest) {
          setAvailableUpdate(result.manifest);
          setShowUpdateModal(true);
        }
      })
      .catch((err) => {
        console.warn('[RootLayout] Silent update check warning:', err?.message || err);
      });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SpatialNavigationDeviceTypeProvider>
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
          <Stack.Screen name="favorites" />
          <Stack.Screen name="history" />
        </Stack>
        <UpdateModal
          visible={showUpdateModal}
          manifest={availableUpdate}
          onClose={() => setShowUpdateModal(false)}
        />
      </SpatialNavigationDeviceTypeProvider>
    </QueryClientProvider>
  );
}
