import React from 'react';
import { View, Text } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, TelevisionSimple } from 'phosphor-react-native';
import { TVScreen, TVFocusable } from '@/components';

export const PlayerScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{
    episodeId?: string;
    slug?: string;
    animeId?: string;
    episodeNumber?: string;
    serverId?: string;
    dataId?: string;
  }>();

  return (
    <TVScreen style={styles.container}>
      <View style={styles.videoPlaceholder}>
        <TelevisionSimple size={64} color="#E50914" weight="duotone" />
        <Text style={styles.playingTitle}>
          In Riproduzione: Episodio {params.episodeNumber || '1'}
        </Text>
        <Text style={styles.subtitle}>
          Player nativo 60fps ExoPlayer (Fase successiva)
        </Text>

        <TVFocusable
          autoFocus
          onSelect={() => router.back()}
          style={styles.backButton}
        >
          {() => (
            <View style={styles.buttonInner}>
              <ArrowLeft size={20} color="#FFFFFF" weight="bold" />
              <Text style={styles.backText}>Torna Indietro</Text>
            </View>
          )}
        </TVFocusable>
      </View>
    </TVScreen>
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
    gap: theme.spacing.md,
  },
  playingTitle: {
    fontSize: theme.typography.title.fontSize,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: theme.typography.body.fontSize,
    color: '#A0A0A0',
    marginBottom: theme.spacing.md,
  },
  backButton: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.sm,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  backText: {
    color: '#FFFFFF',
    fontSize: theme.typography.body.fontSize,
    fontWeight: '600',
  },
}));

