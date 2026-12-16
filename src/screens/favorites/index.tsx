import React, { useState, useMemo, useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useRouter, useIsFocused } from 'expo-router';
import { Heart } from 'phosphor-react-native';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { TVScreen, AnimeCard, ScreenHeader, TVConfirmModal, TVEmptyState, TVMouseScrollArea } from '@/components';
import { AppStorage } from '@/services';
import { AnimeItem } from '@/types';

const TARGET_CARD_WIDTH = 148;
const GAP = 14;

export const FavoritesScreen: React.FC = () => {
  const router = useRouter();
  const isScreenFocused = useIsFocused();
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const { width: windowWidth } = useWindowDimensions();
  const [favorites, setFavorites] = useState<AnimeItem[]>(() => AppStorage.getFavorites());
  const [favoriteToRemove, setFavoriteToRemove] = useState<AnimeItem | null>(null);

  useEffect(() => {
    const syncFavorites = () => {
      setFavorites(AppStorage.getFavorites());
    };
    const unsubscribeStorage = AppStorage.addStorageListener(syncFavorites);
    const unsubscribeMutation = AppStorage.addMutationListener(syncFavorites);

    let timer: ReturnType<typeof setTimeout> | null = null;
    if (isScreenFocused) {
      timer = setTimeout(syncFavorites, 0);
    }
    return () => {
      unsubscribeStorage();
      unsubscribeMutation();
      if (timer) clearTimeout(timer);
    };
  }, [isScreenFocused]);

  // Layout geometry: 72 (TVSidebar collapsed width) + 2 * theme.spacing.screenHorizontal (32 * 2) = 136px
  // Safety clearance: 16px to prevent 1.05x focus scaling clipping at perimeter
  const availableGridWidth = useMemo(() => {
    return Math.max(300, windowWidth - (72 + theme.spacing.screenHorizontal * 2 + 16));
  }, [windowWidth, theme.spacing.screenHorizontal]);

  const numColumns = useMemo(() => {
    return Math.max(2, Math.min(6, Math.floor((availableGridWidth + GAP) / (TARGET_CARD_WIDTH + GAP))));
  }, [availableGridWidth]);

  const cardWidth = useMemo(() => {
    return Math.floor((availableGridWidth - (numColumns - 1) * GAP) / numColumns);
  }, [availableGridWidth, numColumns]);

  const cardHeight = useMemo(() => {
    return Math.round(cardWidth * 1.47);
  }, [cardWidth]);

  const minCardSlotHeight = useMemo(() => {
    return Math.ceil(cardHeight * 1.05 + 6);
  }, [cardHeight]);

  const favoriteRows = useMemo(() => {
    const rows: AnimeItem[][] = [];
    for (let i = 0; i < favorites.length; i += numColumns) {
      rows.push(favorites.slice(i, i + numColumns));
    }
    return rows;
  }, [favorites, numColumns]);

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

  const handleConfirmRemoveFavorite = () => {
    if (!favoriteToRemove) return;
    AppStorage.removeFavorite(favoriteToRemove.id);
    setFavorites(AppStorage.getFavorites());
    setFavoriteToRemove(null);
  };

  return (
    <TVScreen
      withSidebar
      onBack={favoriteToRemove ? () => setFavoriteToRemove(null) : undefined}
    >
      <TVMouseScrollArea fillContainer>
        {(scrollRef) => (
      <SpatialNavigationScrollView
        ref={scrollRef as any}
        offsetFromStart={110}
        contentContainerStyle={styles.container}
      >
        <ScreenHeader
          title="I Tuoi Preferiti"
          subtitle={`${favorites.length} anime salvati nella tua lista`}
        />

        {favorites.length === 0 ? (
          <TVEmptyState
            icon={<Heart size={52} color={theme.colors.border} weight="duotone" />}
            title="Nessun anime nei preferiti"
            subtitle='Aggiungi serie o film ai tuoi preferiti aprendo la scheda dettaglio e selezionando il pulsante "Preferiti".'
            actionLabel="Esplora Catalogo"
            onAction={() => router.push('/')}
          />
        ) : (
          <SpatialNavigationView
            direction="vertical"
            alignInGrid
            style={styles.grid}
            key="favorites-grid"
          >
            {favoriteRows.map((row, rIdx) => (
              <SpatialNavigationView
                key={`fav-row-${rIdx}`}
                direction="horizontal"
                style={styles.row}
              >
                {row.map((item, index) => (
                  <View
                    key={item.id}
                    style={[
                      styles.cardWrapper,
                      {
                        width: cardWidth,
                        minHeight: minCardSlotHeight,
                        justifyContent: 'center',
                      },
                    ]}
                  >
                    <AnimeCard
                      item={item}
                      autoFocus={rIdx === 0 && index === 0}
                      onSelect={handleSelectAnime}
                      onLongSelect={setFavoriteToRemove}
                      width={cardWidth}
                      height={cardHeight}
                    />
                  </View>
                ))}
              </SpatialNavigationView>
            ))}
          </SpatialNavigationView>
        )}
      </SpatialNavigationScrollView>
        )}
      </TVMouseScrollArea>

      {favoriteToRemove && (
        <TVConfirmModal
          visible={Boolean(favoriteToRemove)}
          title="Rimuovi dai Preferiti"
          message={`Vuoi rimuovere "${favoriteToRemove.title}" dai tuoi preferiti?`}
          confirmLabel="Rimuovi"
          confirmVariant="danger"
          onConfirm={handleConfirmRemoveFavorite}
          onCancel={() => setFavoriteToRemove(null)}
        />
      )}
    </TVScreen>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingTop: theme.spacing.xl,
    paddingBottom: 60,
  },
  grid: {
    gap: GAP,
    overflow: 'visible',
  },
  row: {
    flexDirection: 'row',
    gap: GAP,
    overflow: 'visible',
  },
  cardWrapper: {
    overflow: 'visible',
  },
}));
