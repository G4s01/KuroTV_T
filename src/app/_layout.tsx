import '@/theme';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SpatialNavigation, SpatialNavigationRoot } from 'react-tv-space-navigation';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60 * 5, // 5 minutes
    },
  },
});

export default function RootLayout() {
  useEffect(() => {
    // Configure default spatial navigation controls for TV remote
    if (Platform.OS === 'web') {
      // In web browser, map keyboard arrows to spatial navigation
      SpatialNavigation.configureRemoteControl({
        remoteControlSubscriber: (callback) => {
          const mapping: Record<string, string> = {
            ArrowRight: 'RIGHT',
            ArrowLeft: 'LEFT',
            ArrowUp: 'UP',
            ArrowDown: 'DOWN',
            Enter: 'ENTER',
          };
          const listener = (event: KeyboardEvent) => {
            const dir = mapping[event.code];
            if (dir) {
              callback(dir as any);
            }
          };
          window.addEventListener('keydown', listener);
          return listener;
        },
        remoteControlUnsubscriber: (listener) => {
          window.removeEventListener('keydown', listener as any);
        },
      });
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SpatialNavigationRoot>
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
        </Stack>
      </SpatialNavigationRoot>
    </QueryClientProvider>
  );
}

