import React from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { MagnifyingGlass, Sparkle } from 'phosphor-react-native';
import { TVFocusable } from '@/components';
import type { SearchMode } from '@/services';
import { styles } from '../search.styles';

export const SUGGESTIONS = [
  'Solo Leveling',
  'Frieren',
  'Jujutsu Kaisen',
  'Demon Slayer',
  'One Piece',
  'Attack on Titan',
  'Chainsaw Man',
  'Bleach',
];

export interface SearchSuggestionsProps {
  query: string;
  minChars: number;
  searchMode: SearchMode;
  activeSearchQuery: string;
  onSelectSuggestion: (suggestion: string) => void;
  onExecuteSearch: (explicitQuery?: string) => void;
}

export const SearchSuggestions: React.FC<SearchSuggestionsProps> = ({
  query,
  minChars,
  searchMode,
  activeSearchQuery,
  onSelectSuggestion,
  onExecuteSearch,
}) => {
  const { theme } = useUnistyles();

  return (
    <View style={styles.suggestionsContainer}>
      {query.trim().length > 0 && query.trim().length < minChars && (
        <View style={styles.queryHintNotice}>
          <Sparkle size={18} color={theme.colors.warning} weight="fill" />
          <Text style={styles.queryHintText}>
            Digita almeno {minChars} caratteri per avviare la ricerca ({query.trim().length}/{minChars})
          </Text>
        </View>
      )}

      {searchMode === 'manual' && query.trim().length >= minChars && (
        <TVFocusable
          onSelect={() => onExecuteSearch()}
          style={styles.queryHintButton}
          focusedStyle={styles.noOuterBorderFocused}
        >
          {({ isFocused }) => (
            <View
              style={[
                styles.queryHintNotice,
                isFocused && styles.queryHintNoticeFocused,
              ]}
            >
              <MagnifyingGlass
                size={18}
                color={isFocused ? theme.colors.background : theme.colors.primary}
                weight="bold"
              />
              <Text
                style={[
                  styles.queryHintText,
                  isFocused && styles.queryHintTextFocused,
                ]}
              >
                Premi OK per cercare &ldquo;{query.trim()}&rdquo;
              </Text>
            </View>
          )}
        </TVFocusable>
      )}

      <View style={styles.suggestionNotice}>
        <Sparkle size={18} color={theme.colors.warning} weight="fill" />
        <Text style={styles.suggestionNoticeText}>
          Usa la tastiera a sinistra o seleziona un titolo frequente:
        </Text>
      </View>

      <SpatialNavigationView direction="vertical" style={styles.suggestionsGrid}>
        {[
          SUGGESTIONS.slice(0, 2),
          SUGGESTIONS.slice(2, 4),
          SUGGESTIONS.slice(4, 6),
          SUGGESTIONS.slice(6, 8),
        ].map((row, rIdx) => (
          <SpatialNavigationView
            key={`sug-row-${rIdx}`}
            direction="horizontal"
            style={styles.suggestionRow}
          >
            {row.map((sug) => (
              <TVFocusable
                key={sug}
                onSelect={() => onSelectSuggestion(sug)}
                style={styles.suggestionChip}
              >
                {({ isFocused }) => (
                  <Text
                    numberOfLines={1}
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
          </SpatialNavigationView>
        ))}
      </SpatialNavigationView>
    </View>
  );
};
