import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { TVHeader, TVFocusable } from '@/components';

export const DetailScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; title?: string }>();

  const title = params.title || 'Dettagli Anime';
  const episodes = Array.from({ length: 12 }, (_, i) => i + 1);

  return (
    <View style={styles.container}>
      <TVHeader />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sectionTitle}>Seleziona Episodio</Text>

        <View style={styles.episodesGrid}>
          {episodes.map((epNum) => (
            <TVFocusable
              key={epNum}
              onSelect={() =>
                router.push({
                  pathname: '/player',
                  params: {
                    episodeId: `${params.id}-ep-${epNum}`,
                    animeId: params.id || '',
                    episodeNumber: epNum,
                  },
                })
              }
              style={styles.episodeCard}
            >
              {({ isFocused }) => (
                <Text style={[styles.episodeText, isFocused && styles.episodeTextFocused]}>
                  Episodio {epNum}
                </Text>
              )}
            </TVFocusable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingVertical: theme.spacing.xl,
  },
  title: {
    fontSize: theme.typography.hero.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginBottom: theme.spacing.lg,
  },
  sectionTitle: {
    fontSize: theme.typography.title.fontSize,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.md,
  },
  episodesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
  },
  episodeCard: {
    width: 160,
    height: 90,
    backgroundColor: theme.colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.sm,
  },
  episodeText: {
    fontSize: theme.typography.body.fontSize,
    color: theme.colors.text,
    fontWeight: '600',
  },
  episodeTextFocused: {
    color: theme.colors.text,
  },
}));
