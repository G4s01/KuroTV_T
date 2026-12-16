import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { MagnifyingGlass } from 'phosphor-react-native';
import { TVFocusable, TVMouseScrollArea } from '@/components';
import { computeLocalAutocompleteSuggestions } from '../helpers';
import { styles } from '../search.styles';

export interface SearchSuggestionsProps {
  query: string;
  completions?: string[];
  onSelectSuggestion: (suggestion: string) => void;
  onFocusResultsPanel?: () => void;
}

export const SearchSuggestions: React.FC<SearchSuggestionsProps> = ({
  query,
  completions,
  onSelectSuggestion,
  onFocusResultsPanel,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const localCompletions = useMemo(
    () => completions ?? computeLocalAutocompleteSuggestions(query, 8),
    [completions, query],
  );

  if (localCompletions.length === 0) {
    return null;
  }

  return (
    <SpatialNavigationView direction="vertical" style={styles.suggestionsContainer}>
      {/* Instant 0ms Local Autocomplete Strip while typing */}
      <View style={styles.completionSection}>
        <Text style={styles.completionHeaderText}>COMPLETAMENTO RAPIDO</Text>
        <TVMouseScrollArea horizontal showHoverArrows style={styles.completionStripScroll}>
          {(scrollRef) => (
        <SpatialNavigationScrollView ref={scrollRef as any} horizontal style={styles.completionStripScroll}>
          <SpatialNavigationView direction="horizontal" style={styles.completionStripRow}>
            {localCompletions.map((title) => (
              <TVFocusable
                key={`auto-${title}`}
                onFocus={onFocusResultsPanel}
                onSelect={() => onSelectSuggestion(title)}
                style={styles.completionChipFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.completionChipInner,
                      isFocused && styles.completionChipInnerFocused,
                    ]}
                  >
                    <MagnifyingGlass
                      size={13}
                      color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                      weight="bold"
                    />
                    <Text numberOfLines={1} style={styles.completionChipText}>
                      {title}
                    </Text>
                  </View>
                )}
              </TVFocusable>
            ))}
          </SpatialNavigationView>
        </SpatialNavigationScrollView>
          )}
        </TVMouseScrollArea>
      </View>
    </SpatialNavigationView>
  );
};
