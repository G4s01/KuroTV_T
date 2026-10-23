import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useRouter } from 'expo-router';
import { Heart } from 'phosphor-react-native';
import { SpatialNavigationScrollView } from 'react-tv-space-navigation';
import { TVScreen, AnimeCard } from '@/components';
import { AppStorage } from '@/services';
import { AnimeItem } from '@/types';

export const FavoritesScreen: React.FC = () => {
  const router = useRouter();
  const [favorites] = useState<AnimeItem[]>(() => AppStorage.getFavorites());

  const handleSelectAnime = (anime: AnimeItem) => {
    router.push({
      pathname: '/detail',
      params: {
        id: anime.id,
        slug: anime.id,
        title: anime.title,
      },
    });
  };

  return (
    <TVScreen withSidebar>
      <SpatialNavigationScrollView
        offsetFromStart={20}
        contentContainerStyle={styles.container}
      >
        <View style={styles.header}>
          <Text style={styles.title}>I Tuoi Preferiti</Text>
          <Text style={styles.subtitle}>
            {favorites.length} anime salvati nella tua lista
          </Text>
        </View>

        {favorites.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Heart size={64} color="#333333" weight="duotone" />
            <Text style={styles.emptyTitle}>Nessun anime nei preferiti</Text>
            <Text style={styles.emptySubtitle}>
              Aggiungi serie o film ai tuoi preferiti aprendo la scheda dettaglio e
              selezionando il pulsante &quot;Preferiti&quot;.
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {favorites.map((item, index) => (
              <AnimeCard
                key={item.id}
                item={item}
                autoFocus={index === 0}
                onSelect={handleSelectAnime}
                width={190}
                height={280}
              />
            ))}
          </View>
        )}
      </SpatialNavigationScrollView>
    </TVScreen>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingTop: theme.spacing.xl,
    paddingBottom: 60,
  },
  header: {
    marginBottom: theme.spacing.xl,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: theme.colors.textSecondary,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: 'bold',
  },
  emptySubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    maxWidth: 500,
    lineHeight: 22,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
}));
