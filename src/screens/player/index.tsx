import React from 'react';
import { View, Text } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { TVFocusable } from '@/components';

export const PlayerScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{
    episodeId?: string;
    animeId?: string;
    episodeNumber?: string;
  }>();

  return (
    <View style={styles.container}>
      <View style={styles.videoPlaceholder}>
        <Text style={styles.playingTitle}>
          In Riproduzione: Episodio {params.episodeNumber || '1'}
        </Text>
        <Text style={styles.subtitle}>Player nativo 60fps ExoPlayer (Fase successiva)</Text>

        <TVFocusable onSelect={() => router.back()} style={styles.backButton}>
          {({ isFocused }) => (
            <Text style={[styles.backText, isFocused && styles.backTextFocused]}>
              ⬅ Torna Indietro
            </Text>
          )}
        </TVFocusable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xxl,
  },
  playingTitle: {
    fontSize: theme.typography.title.fontSize,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: theme.spacing.md,
  },
  subtitle: {
    fontSize: theme.typography.body.fontSize,
    color: '#A0A0A0',
    marginBottom: theme.spacing.xl,
  },
  backButton: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
  },
  backText: {
    color: '#FFFFFF',
    fontSize: theme.typography.body.fontSize,
    fontWeight: '600',
  },
  backTextFocused: {
    color: '#FFFFFF',
  },
}));
