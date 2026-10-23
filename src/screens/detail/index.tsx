import React from 'react';
import { View, Text } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SpatialNavigationScrollView, SpatialNavigationView } from 'react-tv-space-navigation';
import { Play, ArrowLeft } from 'phosphor-react-native';
import { TVScreen, TVHeader, TVFocusable } from '@/components';

export const DetailScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; title?: string }>();

  const title = params.title || 'Dettagli Anime';
  const animeId = params.id || 'anime';
  const episodes = Array.from({ length: 12 }, (_, i) => i + 1);

  return (
    <TVScreen>
      <TVHeader />
      <SpatialNavigationScrollView
        offsetFromStart={40}
        contentContainerStyle={styles.content}
      >
        <View style={styles.topActions}>
          <TVFocusable onSelect={() => router.back()} style={styles.backButton}>
            {() => (
              <View style={styles.buttonInner}>
                <ArrowLeft size={20} color="#FFFFFF" weight="bold" />
                <Text style={styles.backText}>Torna alla Home</Text>
              </View>
            )}
          </TVFocusable>
        </View>

        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sectionTitle}>Seleziona Episodio</Text>

        <SpatialNavigationView direction="horizontal" style={styles.episodesGrid}>
          {episodes.map((epNum, idx) => (
            <TVFocusable
              key={epNum}
              autoFocus={idx === 0}
              onSelect={() =>
                router.push({
                  pathname: '/player',
                  params: {
                    episodeId: `${animeId}-ep-${epNum}`,
                    animeId,
                    episodeNumber: String(epNum),
                  },
                })
              }
              style={styles.episodeCard}
            >
              {({ isFocused }) => (
                <View style={styles.episodeContent}>
                  <Play
                    size={20}
                    weight="fill"
                    color={isFocused ? '#FFFFFF' : '#A3A3A3'}
                  />
                  <Text
                    style={[styles.episodeText, isFocused && styles.episodeTextFocused]}
                  >
                    Episodio {epNum}
                  </Text>
                </View>
              )}
            </TVFocusable>
          ))}
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
    </TVScreen>
  );
};

const styles = StyleSheet.create((theme) => ({
  content: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingVertical: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
  },
  topActions: {
    marginBottom: theme.spacing.lg,
  },
  backButton: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  backText: {
    color: theme.colors.text,
    fontSize: theme.typography.body.fontSize,
    fontWeight: '600',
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
    width: 170,
    height: 90,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.sm,
  },
  episodeContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
  },
  episodeText: {
    fontSize: theme.typography.body.fontSize,
    color: theme.colors.text,
    fontWeight: '600',
  },
  episodeTextFocused: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
}));
