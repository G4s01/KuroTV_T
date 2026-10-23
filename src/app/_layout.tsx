import '@/theme';
import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Directions,
  SpatialNavigation,
  SpatialNavigationDeviceTypeProvider,
} from 'react-tv-space-navigation';
import { Platform, TVEventHandler, DeviceEventEmitter } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { UnistylesRuntime } from 'react-native-unistyles';
import { AppStorage, StorageKeys, UpdaterService, type UpdateManifest } from '@/services';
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
};

const webKeyMapping: Record<string, Directions> = {
  ArrowRight: Directions.RIGHT,
  ArrowLeft: Directions.LEFT,
  ArrowUp: Directions.UP,
  ArrowDown: Directions.DOWN,
  Enter: Directions.ENTER,
};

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

    const onKey = (event: any) => {
      if (!event) return;
      if (event.eventKeyAction === 0 || event.eventKeyAction === undefined) {
        const dir = nativeKeyMapping[event.eventType];
        if (dir) {
          callback(dir);
        }
      }
    };

    const sub1 = TVEventHandler?.addListener?.(onKey);
    const sub2 = DeviceEventEmitter?.addListener?.('onHWKeyEvent', onKey);

    return {
      remove: () => {
        sub1?.remove?.();
        sub2?.remove?.();
      },
    };
  },
  remoteControlUnsubscriber: (subscription) => {
    if (Platform.OS === 'web') {
      window.removeEventListener('keydown', subscription as any);
    } else {
      subscription?.remove?.();
    }
  },
});

export default function RootLayout() {
  const [availableUpdate, setAvailableUpdate] = useState<UpdateManifest | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState<boolean>(false);

  useEffect(() => {
    // Restore persisted theme on app launch
    const savedTheme = AppStorage.getString(StorageKeys.THEME_MODE);
    if (savedTheme === 'oled' || savedTheme === 'light') {
      UnistylesRuntime.setTheme(savedTheme);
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
            contentStyle: { backgroundColor: '#000000' },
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
