import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useRouter } from 'expo-router';
import { TVHeader, AnimeCard, TVFocusable } from '@/components';
import { AnimeItem } from '@/types';

const MOCK_FEATURED: AnimeItem = {
  id: 'solo-leveling',
  title: 'Solo Leveling Season 2: Arise from the Shadow',
  synopsis:
    'Dopo gli eventi travolgenti dell’isola di Jeju, Sung Jinwoo continua la sua ascesa come il Cacciatore più potente dell’umanità.',
  thumbnail: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=800',
  genres: ['Azione', 'Fantasy'],
  link: '/play/solo-leveling',
};

const MOCK_ANIME_LIST: AnimeItem[] = [
  {
    id: 'frieren',
    title: 'Frieren: Oltre la Fine del Viaggio',
    thumbnail: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=400',
    genres: ['Avventura', 'Drammatico'],
    link: '/play/frieren',
  },
  {
    id: 'jujutsu-kaisen',
    title: 'Jujutsu Kaisen',
    thumbnail: 'https://images.unsplash.com/photo-1563089145-599997674d42?w=400',
    genres: ['Azione', 'Soprannaturale'],
    link: '/play/jujutsu-kaisen',
  },
  {
    id: 'demon-slayer',
    title: 'Demon Slayer: Hashira Training Arc',
    thumbnail: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=400',
    genres: ['Azione', 'Demoni'],
    link: '/play/demon-slayer',
  },
  {
    id: 'attack-on-titan',
    title: 'L’Attacco dei Giganti',
    thumbnail: 'https://images.unsplash.com/photo-1618336753974-aae8e04506aa?w=400',
    genres: ['Azione', 'Mistero'],
    link: '/play/attack-on-titan',
  },
];

export const HomeScreen: React.FC = () => {
  const router = useRouter();

  const handleSelectAnime = (anime: AnimeItem) => {
    router.push({
      pathname: '/detail',
      params: { id: anime.id, title: anime.title },
    });
  };

  return (
    <View style={styles.container}>
      <TVHeader />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <Text style={styles.heroBadge}>IN PRIMA VISIONE</Text>
          <Text style={styles.heroTitle}>{MOCK_FEATURED.title}</Text>
          <Text style={styles.heroSynopsis} numberOfLines={3}>
            {MOCK_FEATURED.synopsis}
          </Text>

          <View style={styles.heroActions}>
            <TVFocusable
              onSelect={() => handleSelectAnime(MOCK_FEATURED)}
              style={styles.heroPlayButton}
            >
              {({ isFocused }) => (
                <Text style={[styles.heroPlayText, isFocused && styles.heroPlayTextFocused]}>
                  ▶ Guarda Ora
                </Text>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={() => handleSelectAnime(MOCK_FEATURED)}
              style={styles.heroDetailButton}
            >
              {({ isFocused }) => (
                <Text style={[styles.heroDetailText, isFocused && styles.heroDetailTextFocused]}>
                  Dettagli
                </Text>
              )}
            </TVFocusable>
          </View>
        </View>

        {/* Ultimi Episodi Row */}
        <View style={styles.rowSection}>
          <Text style={styles.rowTitle}>Ultimi Episodi Aggiunti</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardsRow}>
            {MOCK_ANIME_LIST.map((item) => (
              <AnimeCard key={item.id} item={item} onSelect={handleSelectAnime} />
            ))}
          </ScrollView>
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
  scrollContent: {
    paddingBottom: theme.spacing.xxl,
  },
  heroSection: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.xl,
    maxWidth: 900,
  },
  heroBadge: {
    color: theme.colors.primary,
    fontSize: theme.typography.caption.fontSize,
    fontWeight: 'bold',
    letterSpacing: 2,
    marginBottom: theme.spacing.xs,
  },
  heroTitle: {
    fontSize: theme.typography.hero.fontSize,
    lineHeight: theme.typography.hero.lineHeight,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginBottom: theme.spacing.md,
  },
  heroSynopsis: {
    fontSize: theme.typography.body.fontSize,
    lineHeight: theme.typography.body.lineHeight,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.lg,
  },
  heroActions: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  heroPlayButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
  },
  heroPlayText: {
    color: '#FFFFFF',
    fontSize: theme.typography.body.fontSize,
    fontWeight: 'bold',
  },
  heroPlayTextFocused: {
    color: '#FFFFFF',
  },
  heroDetailButton: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
  },
  heroDetailText: {
    color: theme.colors.text,
    fontSize: theme.typography.body.fontSize,
    fontWeight: '600',
  },
  heroDetailTextFocused: {
    color: theme.colors.text,
  },
  rowSection: {
    paddingLeft: theme.spacing.screenHorizontal,
    marginTop: theme.spacing.lg,
  },
  rowTitle: {
    fontSize: theme.typography.title.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginBottom: theme.spacing.md,
  },
  cardsRow: {
    flexDirection: 'row',
    gap: theme.spacing.lg,
    paddingRight: theme.spacing.screenHorizontal,
  },
}));
