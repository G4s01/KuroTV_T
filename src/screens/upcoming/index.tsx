import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, ActivityIndicator, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { CalendarPlus } from 'phosphor-react-native';
import { TVScreen, ScreenHeader, TVButton, TVMouseScrollArea } from '@/components';
import { useAnimeUpcomingPage } from '@/services';
import { useDpadPrefetch } from '@/hooks';
import type { AnimeItem } from '@/types';
import { getUpcomingGridLayout } from './helpers';
import { UpcomingGrid, UpcomingPaginationBar } from './components';
import { upcomingStyles as styles } from './upcoming.styles';

export const UpcomingScreen: React.FC = () => {
  const router = useRouter();
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const { width: windowWidth } = useWindowDimensions();

  const [page, setPage] = useState<number>(1);
  const [focusedItem, setFocusedItem] = useState<AnimeItem | null>(null);
  const {
    data: upcomingPage,
    isLoading,
    isError,
    refetch,
  } = useAnimeUpcomingPage(page);

  const items = upcomingPage?.items ?? [];
  const currentPage = upcomingPage?.currentPage ?? page;
  const totalPages = upcomingPage?.totalPages ?? 1;
  const hasNextPage = currentPage < totalPages;

  const { numColumns, cardWidth, cardHeight, minRowHeight } = useMemo(
    () => getUpcomingGridLayout(windowWidth, theme.spacing.screenHorizontal),
    [windowWidth, theme.spacing.screenHorizontal],
  );

  useDpadPrefetch(focusedItem);

  const handleOpenAnime = useCallback(
    (item: AnimeItem) => {
      if (!item.id) return;
      router.push({
        pathname: '/detail',
        params: {
          id: item.id,
          slug: item.id,
          title: item.title,
        },
      });
    },
    [router],
  );

  const handleSelectPage = useCallback((nextPage: number) => {
    setPage(Math.max(1, nextPage));
  }, []);

  return (
    <TVScreen withSidebar>
      <TVMouseScrollArea fillContainer>
        {(scrollRef) => (
      <SpatialNavigationScrollView
        ref={scrollRef as any}
        offsetFromStart={110}
        contentContainerStyle={styles.scrollContent}
      >
        <ScreenHeader
          title="In Arrivo"
          subtitle="Anime annunciati e prossime uscite stagionali"
        />

        {isLoading && items.length === 0 ? (
          <View style={styles.centerStateBox}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={styles.centerStateTitle}>
              CARICAMENTO PROSSIME USCITE...
            </Text>
          </View>
        ) : isError && items.length === 0 ? (
          <SpatialNavigationView
            direction="vertical"
            style={styles.centerStateBox}
          >
            <CalendarPlus
              size={52}
              color={theme.colors.error}
              weight="duotone"
            />
            <Text style={styles.centerStateTitle}>
              IMPOSSIBILE CARICARE LE PROSSIME USCITE
            </Text>
            <Text style={styles.centerStateSubtitle}>
              Verifica la connessione o prova a cambiare mirror nelle impostazioni.
            </Text>
            <TVButton
              label="RIPROVA"
              variant="primary"
              autoFocus
              onSelect={() => void refetch()}
            />
          </SpatialNavigationView>
        ) : items.length === 0 ? (
          <SpatialNavigationView
            direction="vertical"
            style={styles.centerStateBox}
          >
            <CalendarPlus
              size={52}
              color={theme.colors.border}
              weight="duotone"
            />
            <Text style={styles.centerStateTitle}>
              NESSUNA PROSSIMA USCITA DISPONIBILE
            </Text>
            <Text style={styles.centerStateSubtitle}>
              Nessun anime in arrivo trovato per questa pagina.
            </Text>
            <TVButton
              label="RIPROVA"
              variant="primary"
              autoFocus
              onSelect={() => void refetch()}
            />
          </SpatialNavigationView>
        ) : (
          <SpatialNavigationView
            key="upcoming-root-vertical"
            direction="vertical"
            style={styles.rootVertical}
          >
            <UpcomingGrid
              items={items}
              page={page}
              numColumns={numColumns}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              minRowHeight={minRowHeight}
              onSelectItem={handleOpenAnime}
              onFocusItem={setFocusedItem}
            />

            <UpcomingPaginationBar
              currentPage={currentPage}
              totalPages={totalPages}
              hasNextPage={hasNextPage}
              onSelectPage={handleSelectPage}
            />
          </SpatialNavigationView>
        )}
      </SpatialNavigationScrollView>
        )}
      </TVMouseScrollArea>
    </TVScreen>
  );
};
