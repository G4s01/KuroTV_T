import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  DeviceEventEmitter,
  Platform,
} from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { useRouter } from 'expo-router';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { MagnifyingGlass } from 'phosphor-react-native';
import { TVScreen, TVEmptyState } from '@/components';
import { useAnimeSearch, AppStorage, type SearchMode } from '@/services';
import type { AnimeItem } from '@/types';
import { styles } from './search.styles';
import {
  SearchVirtualKeyboard,
  SearchSuggestions,
  SearchResultsGrid,
} from './components';

export const SearchScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useUnistyles();

  const [settings, setSettings] = useState(() => AppStorage.getSettings());
  const searchMode: SearchMode = settings.searchMode ?? 'auto';
  const debounceMs = settings.searchDebounceMs ?? 800;
  const minChars = settings.searchMinChars ?? 3;

  const [query, setQuery] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [manualHint, setManualHint] = useState<string | null>(null);

  // Auto-debounce pre-ricerca per l'inserimento successivo (previene scrape su ogni lettera)
  useEffect(() => {
    const trimmed = query.trim();

    if (trimmed.length < minChars) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveSearchQuery((prev) => (prev !== '' ? '' : prev));
      return;
    }

    // In modalità manuale non esegue la ricerca automatica
    if (searchMode === 'manual') {
      return;
    }

    const timer = setTimeout(() => {
      setActiveSearchQuery(trimmed);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [query, searchMode, debounceMs, minChars]);

  const handleExecuteSearch = (explicitQuery?: string) => {
    const target = (explicitQuery ?? query).trim();
    if (target.length < minChars) {
      setManualHint(`Inserisci almeno ${minChars} caratteri per cercare`);
      setTimeout(() => setManualHint(null), 3000);
      return;
    }
    setManualHint(null);
    setActiveSearchQuery(target);
  };

  // Search Query via Scraper
  const {
    data: searchResult,
    isLoading,
    isFetching,
  } = useAnimeSearch(activeSearchQuery, {
    enabled: activeSearchQuery.length >= minChars,
  });

  const handleKeyPress = (char: string) => {
    setQuery((prev) => prev + char);
  };

  const handleBackspace = () => {
    setQuery((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setQuery('');
    setActiveSearchQuery('');
    setManualHint(null);
  };

  // Hardware & Physical Keyboard direct typing support (Bluetooth/USB keyboard and QWERTY remotes)
  useEffect(() => {
    const activeDownKeys = new Set<string>();

    if (Platform.OS === 'web') {
      const handleWebKeyDown = (e: KeyboardEvent) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;

        // Navigation keys must be left untouched for spatial navigation
        if (
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'Enter' ||
          e.key === 'Tab' ||
          e.key === 'Escape'
        ) {
          return;
        }

        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault?.();
          setQuery((prev) => prev.slice(0, -1));
          return;
        }

        if (e.key === ' ' || e.code === 'Space') {
          e.preventDefault?.();
          setQuery((prev) => prev + ' ');
          return;
        }

        // Direct printable character input
        if (e.key.length === 1) {
          e.preventDefault?.();
          setQuery((prev) => prev + e.key.toUpperCase());
        }
      };

      window.addEventListener('keydown', handleWebKeyDown);
      return () => {
        window.removeEventListener('keydown', handleWebKeyDown);
      };
    } else {
      const sub = DeviceEventEmitter.addListener('onHWKeyEvent', (event: any) => {
        if (!event || !event.eventType) return;
        const action = event.eventKeyAction !== undefined ? Number(event.eventKeyAction) : undefined;
        const eventType = String(event.eventType);
        const lowerType = eventType.toLowerCase();

        // Deduplication: ACTION_DOWN (0) adds to active set; ACTION_UP (1) discards if already handled
        if (action === 0) {
          activeDownKeys.add(eventType);
        } else if (action === 1) {
          if (activeDownKeys.has(eventType)) {
            activeDownKeys.delete(eventType);
            return;
          }
        }

        // Navigation and D-Pad keys must be preserved for spatial navigation (case-insensitive)
        const navigationKeys = [
          'up', 'down', 'left', 'right', 'select', 'enter',
          'dpadUp', 'dpadDown', 'dpadLeft', 'dpadRight', 'dpadCenter',
          'longUp', 'longDown', 'longLeft', 'longRight', 'longSelect',
          'playPause', 'play', 'pause', 'next', 'previous', 'rewind',
          'fastForward', 'stop', 'menu', 'info', 'channelUp', 'channelDown',
          'back', 'escape', 'tab', 'volumeUp', 'volumeDown', 'volumeMute', 'mute',
        ];
        if (
          navigationKeys.includes(eventType) ||
          navigationKeys.some((k) => k.toLowerCase() === lowerType)
        ) {
          return;
        }

        // Also guard event.key for navigation keys from keyboards
        if (typeof event.key === 'string') {
          const lk = event.key.toLowerCase();
          if (
            lk.startsWith('arrow') ||
            lk === 'enter' ||
            lk === 'escape' ||
            lk === 'tab' ||
            lk === 'back'
          ) {
            return;
          }
        }

        // Backspace / Delete
        if (
          eventType === 'delete' ||
          eventType === 'backspace' ||
          lowerType === 'delete' ||
          lowerType === 'backspace' ||
          event.key === 'Backspace' ||
          event.key === 'Delete'
        ) {
          setQuery((prev) => prev.slice(0, -1));
          return;
        }

        // Space from physical keyboard
        if (
          eventType === 'space' ||
          lowerType === 'space' ||
          event.key === ' ' ||
          event.code === 'Space'
        ) {
          setQuery((prev) => prev + ' ');
          return;
        }

        // Special character name aliases
        const specialKeyMap: Record<string, string> = {
          minus: '-', hyphen: '-', dash: '-', colon: ':', quote: "'",
          apostrophe: "'", singlequote: "'", exclamation: '!', exclamationmark: '!',
          period: '.', dot: '.', slash: '/', comma: ',', underscore: '_', question: '?',
        };

        if (specialKeyMap[lowerType]) {
          setQuery((prev) => prev + specialKeyMap[lowerType]);
          return;
        }

        // Single printable character (letters, numbers, symbols)
        if (eventType.length === 1) {
          setQuery((prev) => prev + eventType.toUpperCase());
        } else if (typeof event.key === 'string' && event.key.length === 1) {
          setQuery((prev) => prev + event.key.toUpperCase());
        }
      });

      return () => {
        sub.remove();
      };
    }
  }, []);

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

  const items = useMemo(() => searchResult?.items || [], [searchResult?.items]);

  return (
    <TVScreen withSidebar>
      <SpatialNavigationView direction="horizontal" style={styles.container}>
        {/* LEFT COLUMN: Search Bar & On-Screen TV Keyboard */}
        <SpatialNavigationView direction="vertical" style={styles.keyboardColumn}>
          <SearchVirtualKeyboard
            query={query}
            manualHint={manualHint}
            isFetching={isFetching}
            searchMode={searchMode}
            debounceMs={debounceMs}
            minChars={minChars}
            onKeyPress={handleKeyPress}
            onBackspace={handleBackspace}
            onClear={handleClear}
            onExecuteSearch={handleExecuteSearch}
          />
        </SpatialNavigationView>

        {/* RIGHT COLUMN: Search Results or Suggestions Grid */}
        <SpatialNavigationView direction="vertical" style={styles.resultsColumn}>
          <SpatialNavigationScrollView
            offsetFromStart={110}
            style={styles.resultsScrollView}
            contentContainerStyle={styles.resultsScrollContent}
          >
            {/* Header info */}
            <View style={styles.resultsHeader}>
              <Text style={styles.resultsTitle}>
                {activeSearchQuery
                  ? `Risultati per "${activeSearchQuery}"`
                  : 'Suggerimenti Popolari'}
              </Text>
              {activeSearchQuery && !isLoading && (
                <Text style={styles.resultsSubtitle}>
                  {items.length} anime trovati
                </Text>
              )}
            </View>

            {/* Empty or under-threshold query: Show Suggestions */}
            {!activeSearchQuery && (
              <SearchSuggestions
                query={query}
                minChars={minChars}
                searchMode={searchMode}
                activeSearchQuery={activeSearchQuery}
                onSelectSuggestion={(sug) => {
                  setQuery(sug);
                  handleExecuteSearch(sug);
                }}
                onExecuteSearch={handleExecuteSearch}
              />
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
            {activeSearchQuery && !isLoading && items.length === 0 && (
              <TVEmptyState
                icon={<MagnifyingGlass size={56} color={theme.colors.border} weight="duotone" />}
                title="Nessun risultato trovato"
                subtitle={`Non abbiamo trovato nessun anime corrispondente a "${activeSearchQuery}". Prova a verificare l'ortografia o a cercare in lingua originale (romaji).`}
                actionLabel="CANCELLA RICERCA"
                onAction={handleClear}
              />
            )}

            {/* Results Grid */}
            {items.length > 0 && (
              <SearchResultsGrid
                items={items}
                onSelectAnime={handleSelectAnime}
              />
            )}
          </SpatialNavigationScrollView>
        </SpatialNavigationView>
      </SpatialNavigationView>
    </TVScreen>
  );
};
