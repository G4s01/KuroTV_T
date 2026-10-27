import React from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { MagnifyingGlass, Backspace, XCircle } from 'phosphor-react-native';
import { TVFocusable } from '@/components';
import type { SearchMode } from '@/services';
import { styles } from '../search.styles';

// TV On-Screen Virtual Keyboard Layout
export const KEYBOARD_ROWS = [
  ['A', 'B', 'C', 'D', 'E', 'F'],
  ['G', 'H', 'I', 'J', 'K', 'L'],
  ['M', 'N', 'O', 'P', 'Q', 'R'],
  ['S', 'T', 'U', 'V', 'W', 'X'],
  ['Y', 'Z', '0', '1', '2', '3'],
  ['4', '5', '6', '7', '8', '9'],
  ['-', ':', "'", '!', '.', '/'],
];

export interface SearchVirtualKeyboardProps {
  query: string;
  manualHint: string | null;
  isFetching: boolean;
  searchMode?: SearchMode;
  debounceMs?: number;
  minChars?: number;
  onKeyPress: (char: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onExecuteSearch: (explicitQuery?: string) => void;
}

export const SearchVirtualKeyboard: React.FC<SearchVirtualKeyboardProps> = ({
  query,
  manualHint,
  isFetching,
  searchMode,
  debounceMs,
  minChars,
  onKeyPress,
  onBackspace,
  onClear,
  onExecuteSearch,
}) => {
  const { theme } = useUnistyles();

  return (
    <>
      {/* Search Input Box Display */}
      <TVFocusable
        onSelect={() => onExecuteSearch()}
        style={styles.searchBarButton}
        focusedStyle={styles.noOuterBorderFocused}
      >
        {({ isFocused }) => (
          <View style={[styles.searchBar, isFocused && styles.searchBarFocused]}>
            <MagnifyingGlass
              size={22}
              color={isFocused ? theme.colors.focusRing : theme.colors.textSecondary}
              weight="bold"
            />
            <Text
              numberOfLines={1}
              style={[
                styles.searchText,
                !query && styles.searchPlaceholder,
                manualHint && { color: theme.colors.warning },
                isFocused && styles.searchTextFocused,
              ]}
            >
              {manualHint || query || 'Cerca anime o film...'}
            </Text>
            {isFetching && (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            )}
          </View>
        )}
      </TVFocusable>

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
                onSelect={() => onKeyPress(char)}
                style={styles.keyButton}
                focusedStyle={styles.noOuterBorderFocused}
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

        {/* Dedicated Primary CERCA Button */}
        <SpatialNavigationView
          direction="horizontal"
          style={styles.searchSubmitRow}
        >
          <TVFocusable
            onSelect={() => onExecuteSearch()}
            style={styles.searchSubmitButton}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.searchSubmitInner,
                  isFocused && styles.searchSubmitInnerFocused,
                ]}
              >
                <MagnifyingGlass
                  size={18}
                  color={isFocused ? theme.colors.background : theme.colors.primary}
                  weight="bold"
                />
                <Text
                  style={[
                    styles.searchSubmitText,
                    isFocused && styles.searchSubmitTextFocused,
                  ]}
                >
                  CERCA
                </Text>
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>

        {/* Special Action Keys Row */}
        <SpatialNavigationView
          direction="horizontal"
          style={styles.actionKeysRow}
        >
          <TVFocusable
            onSelect={() => onKeyPress(' ')}
            style={styles.spaceButton}
            focusedStyle={styles.noOuterBorderFocused}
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
            onSelect={onBackspace}
            style={styles.actionIconButton}
            focusedStyle={styles.noOuterBorderFocused}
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
                  color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                  weight="bold"
                />
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            onSelect={onClear}
            style={styles.actionIconButton}
            focusedStyle={styles.noOuterBorderFocused}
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
                  color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                  weight="bold"
                />
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      </SpatialNavigationView>
    </>
  );
};
