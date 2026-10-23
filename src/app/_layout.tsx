import '@/theme';
import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Directions,
  SpatialNavigation,
  SpatialNavigationDeviceTypeProvider,
} from 'react-tv-space-navigation';
import { Platform, TVEventHandler } from 'react-native';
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

    // Configure Spatial Navigation remote control
    if (Platform.OS === 'web') {
      const webKeyMapping: Record<string, Directions> = {
        ArrowRight: Directions.RIGHT,
        ArrowLeft: Directions.LEFT,
        ArrowUp: Directions.UP,
        ArrowDown: Directions.DOWN,
        Enter: Directions.ENTER,
      };

      SpatialNavigation.configureRemoteControl({
        remoteControlSubscriber: (callback) => {
          const listener = (event: KeyboardEvent) => {
            const dir = webKeyMapping[event.code];
            if (dir) {
              callback(dir);
            }
          };
          window.addEventListener('keydown', listener);
          return listener;
        },
        remoteControlUnsubscriber: (listener) => {
          window.removeEventListener('keydown', listener as any);
        },
      });
    } else {
      // Native Android TV & tvOS remote control integration
      const nativeKeyMapping: Record<string, Directions> = {
        right: Directions.RIGHT,
        left: Directions.LEFT,
        up: Directions.UP,
        down: Directions.DOWN,
        select: Directions.ENTER,
      };

      SpatialNavigation.configureRemoteControl({
        remoteControlSubscriber: (callback) => {
          const subscription = TVEventHandler?.addListener?.((event: any) => {
            if (!event) return;
            // In react-native-tvos: eventKeyAction 0 is ACTION_DOWN
            if (event.eventKeyAction === 0 || event.eventKeyAction === undefined) {
              const dir = nativeKeyMapping[event.eventType];
              if (dir) {
                callback(dir);
              }
            }
          });
          return subscription;
        },
        remoteControlUnsubscriber: (subscription) => {
          subscription?.remove?.();
        },
      });
    }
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
