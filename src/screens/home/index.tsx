import React from 'react';
import { View, Text } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useRouter } from 'expo-router';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { Play, Info } from 'phosphor-react-native';
import { TVScreen, TVHeader, AnimeCard, TVFocusable } from '@/components';
import { AnimeItem } from '@/types';

const MOCK_FEATURED: AnimeItem = {
  id: 'solo-leveling',
  title: 'Solo Leveling Season 2: Arise from the Shadow',
  synopsis:
    'Dopo gli eventi travolgenti dell’isola di Jeju, Sung Jinwoo continua la sua ascesa come il Cacciatore più potente dell’umanità.',
  thumbnail: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=800',
  genres: ['Azione', 'Fantasy', 'Soprannaturale'],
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
  {
    id: 'chainsaw-man',
    title: 'Chainsaw Man',
    thumbnail: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=400',
    genres: ['Azione', 'Splatter'],
    link: '/play/chainsaw-man',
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
    <TVScreen>
      <TVHeader />
      <SpatialNavigationScrollView
        offsetFromStart={40}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <Text style={styles.heroBadge}>IN PRIMA VISIONE</Text>
          <Text style={styles.heroTitle}>{MOCK_FEATURED.title}</Text>
          <Text style={styles.heroSynopsis} numberOfLines={3}>
            {MOCK_FEATURED.synopsis}
          </Text>

          <View style={styles.heroActions}>
            <TVFocusable
              autoFocus
              onSelect={() => handleSelectAnime(MOCK_FEATURED)}
              style={styles.heroPlayButton}
            >
              {() => (
                <View style={styles.heroButtonContent}>
                  <Play size={22} weight="fill" color="#FFFFFF" />
                  <Text style={styles.heroPlayText}>Guarda Ora</Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={() => handleSelectAnime(MOCK_FEATURED)}
              style={styles.heroDetailButton}
            >
              {() => (
                <View style={styles.heroButtonContent}>
                  <Info size={22} weight="bold" color="#FFFFFF" />
                  <Text style={styles.heroDetailText}>Dettagli</Text>
                </View>
              )}
            </TVFocusable>
          </View>
        </View>

        {/* Ultimi Episodi Row with SpatialNavigationScrollView */}
        <View style={styles.rowSection}>
          <Text style={styles.rowTitle}>Ultimi Episodi Aggiunti</Text>
          <SpatialNavigationScrollView
            horizontal
            offsetFromStart={56}
            style={styles.cardsScrollView}
          >
            <SpatialNavigationView direction="horizontal" style={styles.cardsRow}>
              {MOCK_ANIME_LIST.map((item) => (
                <AnimeCard key={item.id} item={item} onSelect={handleSelectAnime} />
              ))}
            </SpatialNavigationView>
          </SpatialNavigationScrollView>
        </View>
      </SpatialNavigationScrollView>
    </TVScreen>
  );
};

const styles = StyleSheet.create((theme) => ({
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
  heroButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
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
  cardsScrollView: {
    overflow: 'visible',
  },
  cardsRow: {
    flexDirection: 'row',
    gap: theme.spacing.lg,
    paddingRight: theme.spacing.screenHorizontal,
  },
}));
