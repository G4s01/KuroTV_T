import React, { useState, useMemo } from 'react';
import { View, Text } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useRouter } from 'expo-router';
import { Heart } from 'phosphor-react-native';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { TVScreen, TVFocusable, AnimeCard, ScreenHeader } from '@/components';
import { AppStorage } from '@/services';
import { AnimeItem } from '@/types';

export const FavoritesScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useUnistyles();
  const [favorites] = useState<AnimeItem[]>(() => AppStorage.getFavorites());

  const favoriteRows = useMemo(() => {
    const rows: AnimeItem[][] = [];
    for (let i = 0; i < favorites.length; i += 5) {
      rows.push(favorites.slice(i, i + 5));
    }
    return rows;
  }, [favorites]);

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
        offsetFromStart={110}
        contentContainerStyle={styles.container}
      >
        <ScreenHeader
          title="I Tuoi Preferiti"
          subtitle={`${favorites.length} anime salvati nella tua lista`}
        />

        {favorites.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Heart size={64} color={theme.colors.border} weight="duotone" />
            <Text style={styles.emptyTitle}>Nessun anime nei preferiti</Text>
            <Text style={styles.emptySubtitle}>
              Aggiungi serie o film ai tuoi preferiti aprendo la scheda dettaglio e
              selezionando il pulsante &quot;Preferiti&quot;.
            </Text>
            <TVFocusable
              autoFocus
              onSelect={() => router.push('/')}
              style={styles.emptyCta}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.emptyCtaInner,
                    isFocused && styles.emptyCtaInnerFocused,
                  ]}
                >
                  <Text
                    style={[
                      styles.emptyCtaText,
                      isFocused && styles.emptyCtaTextFocused,
                    ]}
                  >
                    Esplora Catalogo
                  </Text>
                </View>
              )}
            </TVFocusable>
          </View>
        ) : (
          <SpatialNavigationView direction="vertical" style={styles.grid}>
            {favoriteRows.map((row, rIdx) => (
              <SpatialNavigationView
                key={`fav-row-${rIdx}`}
                direction="horizontal"
                style={styles.row}
              >
                {row.map((item, index) => (
                  <View key={item.id} style={styles.cardWrapper}>
                    <AnimeCard
                      item={item}
                      autoFocus={rIdx === 0 && index === 0}
                      onSelect={handleSelectAnime}
                      width={190}
                      height={280}
                    />
                  </View>
                ))}
              </SpatialNavigationView>
            ))}
          </SpatialNavigationView>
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
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  emptyTitle: {
    fontSize: theme.typography.subtitle.fontSize,
    fontWeight: 'bold',
    color: theme.colors.text,
    marginTop: theme.spacing.md,
    textTransform: 'uppercase',
  },
  emptySubtitle: {
    fontSize: theme.typography.body.fontSize,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    maxWidth: 500,
    lineHeight: 24,
    textTransform: 'uppercase',
  },
  emptyCta: {
    marginTop: theme.spacing.lg,
  },
  emptyCtaInner: {
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaInnerFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
    borderWidth: 2,
  },
  emptyCtaText: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  emptyCtaTextFocused: {
    color: theme.colors.text,
  },
  grid: {
    gap: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 20,
  },
  cardWrapper: {
    width: 190,
  },
}));
