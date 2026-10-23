import React, { useState, useEffect } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useRouter } from 'expo-router';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import {
  MagnifyingGlass,
  Backspace,
  XCircle,
  Sparkle,
} from 'phosphor-react-native';
import { TVScreen, TVFocusable, AnimeCard } from '@/components';
import { useAnimeSearch } from '@/services';
import { AnimeItem } from '@/types';

// TV On-Screen Virtual Keyboard Layout
const KEYBOARD_ROWS = [
  ['A', 'B', 'C', 'D', 'E', 'F'],
  ['G', 'H', 'I', 'J', 'K', 'L'],
  ['M', 'N', 'O', 'P', 'Q', 'R'],
  ['S', 'T', 'U', 'V', 'W', 'X'],
  ['Y', 'Z', '0', '1', '2', '3'],
  ['4', '5', '6', '7', '8', '9'],
];

const SUGGESTIONS = [
  'Solo Leveling',
  'Frieren',
  'Jujutsu Kaisen',
  'Demon Slayer',
  'One Piece',
  'Attack on Titan',
  'Chainsaw Man',
  'Bleach',
];

export const SearchScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useUnistyles();

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  // 350ms debounce for TV search typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  // Search Query
  const {
    data: searchResult,
    isLoading,
    isFetching,
  } = useAnimeSearch(debouncedQuery, {
    enabled: debouncedQuery.length > 0,
  });

  const handleKeyPress = (char: string) => {
    setQuery((prev) => prev + char);
  };

  const handleBackspace = () => {
    setQuery((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setQuery('');
  };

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

  const items = searchResult?.items || [];

  return (
    <TVScreen withSidebar>
      <View style={styles.container}>
        {/* LEFT COLUMN: Search Bar & On-Screen TV Keyboard */}
        <View style={styles.keyboardColumn}>
          {/* Search Input Box Display */}
          <View style={styles.searchBar}>
            <MagnifyingGlass
              size={22}
              color={theme.colors.textSecondary}
              weight="bold"
            />
            <Text
              numberOfLines={1}
              style={[
                styles.searchText,
                !query && styles.searchPlaceholder,
              ]}
            >
              {query || 'Cerca anime o film...'}
            </Text>
            {isFetching && (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            )}
          </View>

          {/* Virtual Keyboard Grid */}
          <SpatialNavigationView direction="vertical" style={styles.keyboardContainer}>
            {KEYBOARD_ROWS.map((row, rIdx) => (
              <SpatialNavigationView
                key={`row-${rIdx}`}
                direction="horizontal"
                style={styles.keyRow}
              >
                {row.map((char) => (
                  <TVFocusable
                    key={char}
                    autoFocus={rIdx === 0 && char === 'A'}
                    onSelect={() => handleKeyPress(char)}
                    style={styles.keyButton}
                  >
                    {({ isFocused }) => (
                      <View
                        style={[
                          styles.keyInner,
                          isFocused && styles.keyInnerFocused,
                        ]}
                      >
                        <Text
                          style={[
                            styles.keyChar,
                            isFocused && styles.keyCharFocused,
                          ]}
                        >
                          {char}
                        </Text>
                      </View>
                    )}
                  </TVFocusable>
                ))}
              </SpatialNavigationView>
            ))}

            {/* Special Action Keys Row */}
            <SpatialNavigationView
              direction="horizontal"
              style={styles.actionKeysRow}
            >
              <TVFocusable
                onSelect={() => handleKeyPress(' ')}
                style={styles.spaceButton}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.actionKeyInner,
                      isFocused && styles.keyInnerFocused,
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionKeyText,
                        isFocused && styles.keyCharFocused,
                      ]}
                    >
                      SPAZIO
                    </Text>
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                onSelect={handleBackspace}
                style={styles.actionIconButton}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.actionKeyInner,
                      isFocused && styles.keyInnerFocused,
                    ]}
                  >
                    <Backspace
                      size={20}
                      color={isFocused ? '#FFFFFF' : '#A3A3A3'}
                      weight="bold"
                    />
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                onSelect={handleClear}
                style={styles.actionIconButton}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.actionKeyInner,
                      isFocused && styles.keyInnerFocused,
                    ]}
                  >
                    <XCircle
                      size={20}
                      color={isFocused ? '#FFFFFF' : '#A3A3A3'}
                      weight="bold"
                    />
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>
          </SpatialNavigationView>
        </View>

        {/* RIGHT COLUMN: Search Results or Suggestions Grid */}
        <View style={styles.resultsColumn}>
          <SpatialNavigationScrollView
            offsetFromStart={20}
            contentContainerStyle={styles.resultsScrollContent}
          >
            {/* Header info */}
            <View style={styles.resultsHeader}>
              <Text style={styles.resultsTitle}>
                {debouncedQuery
                  ? `Risultati per "${debouncedQuery}"`
                  : 'Suggerimenti Popolari'}
              </Text>
              {debouncedQuery && !isLoading && (
                <Text style={styles.resultsSubtitle}>
                  {items.length} anime trovati
                </Text>
              )}
            </View>

            {/* Empty query: Show Suggestions */}
            {!debouncedQuery && (
              <View style={styles.suggestionsContainer}>
                <View style={styles.suggestionNotice}>
                  <Sparkle size={18} color="#F59E0B" weight="fill" />
                  <Text style={styles.suggestionNoticeText}>
                    Usa la tastiera a sinistra o seleziona un titolo frequente:
                  </Text>
                </View>

                <View style={styles.suggestionChips}>
                  {SUGGESTIONS.map((sug) => (
                    <TVFocusable
                      key={sug}
                      onSelect={() => setQuery(sug)}
                      style={styles.suggestionChip}
                    >
                      {({ isFocused }) => (
                        <Text
                          style={[
                            styles.suggestionText,
                            isFocused && styles.suggestionTextFocused,
                          ]}
                        >
                          {sug}
                        </Text>
                      )}
                    </TVFocusable>
                  ))}
                </View>
              </View>
            )}

            {/* Loading Indicator */}
            {isLoading && (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={styles.loadingMessage}>
                  Ricerca in corso su AnimeWorld...
                </Text>
              </View>
            )}

            {/* No results notice */}
            {debouncedQuery && !isLoading && items.length === 0 && (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyTitle}>Nessun risultato trovato</Text>
                <Text style={styles.emptySubtitle}>
                  Non abbiamo trovato nessun anime corrispondente a &quot;{debouncedQuery}&quot;.
                  Prova a verificare l&apos;ortografia o a cercare in lingua originale (romaji).
                </Text>
              </View>
            )}

            {/* Results Grid */}
            {items.length > 0 && (
              <View style={styles.resultsGrid}>
                {items.map((item) => (
                  <AnimeCard
                    key={item.id}
                    item={item}
                    onSelect={handleSelectAnime}
                    width={180}
                    height={270}
                  />
                ))}
              </View>
            )}
          </SpatialNavigationScrollView>
        </View>
      </View>
    </TVScreen>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    flexDirection: 'row',
  },
  // KEYBOARD COLUMN
  keyboardColumn: {
    width: 380,
    paddingLeft: theme.spacing.screenHorizontal,
    paddingRight: theme.spacing.xl,
    paddingTop: theme.spacing.xl,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.08)',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: '#161616',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 12,
    marginBottom: theme.spacing.lg,
  },
  searchText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  searchPlaceholder: {
    color: theme.colors.textMuted,
  },
  keyboardContainer: {
    gap: 8,
  },
  keyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  keyButton: {
    width: 44,
    height: 44,
  },
  keyInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: theme.radius.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  keyInnerFocused: {
    backgroundColor: theme.colors.primary,
    borderColor: '#FFFFFF',
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
    elevation: 6,
  },
  keyChar: {
    color: '#E0E0E0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  keyCharFocused: {
    color: '#FFFFFF',
  },
  actionKeysRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  spaceButton: {
    flex: 1,
    height: 44,
  },
  actionIconButton: {
    width: 50,
    height: 44,
  },
  actionKeyInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#242424',
    borderRadius: theme.radius.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  actionKeyText: {
    color: '#E0E0E0',
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  // RESULTS COLUMN
  resultsColumn: {
    flex: 1,
    paddingLeft: theme.spacing.xl,
    paddingRight: theme.spacing.screenHorizontal,
    paddingTop: theme.spacing.xl,
  },
  resultsScrollContent: {
    paddingBottom: 60,
  },
  resultsHeader: {
    marginBottom: theme.spacing.lg,
  },
  resultsTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  resultsSubtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
  suggestionsContainer: {
    gap: theme.spacing.md,
  },
  suggestionNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  suggestionNoticeText: {
    color: '#A3A3A3',
    fontSize: 14,
    fontWeight: '500',
  },
  suggestionChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  suggestionChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  suggestionText: {
    color: '#CCCCCC',
    fontSize: 14,
    fontWeight: '600',
  },
  suggestionTextFocused: {
    color: '#FFFFFF',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
  loadingMessage: {
    color: theme.colors.textSecondary,
    fontSize: 15,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xxl,
    gap: theme.spacing.sm,
    maxWidth: 500,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  emptySubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  resultsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
}));

