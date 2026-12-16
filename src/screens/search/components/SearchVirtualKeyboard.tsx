import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, ActivityIndicator, useWindowDimensions } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView, type SpatialNavigationNodeRef } from 'react-tv-space-navigation';
import { MagnifyingGlass, Backspace, XCircle, Microphone, Globe, Keyboard } from 'phosphor-react-native';
import { TVFocusable } from '@/components';
import type { VoiceLanguage } from '@/services';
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
  isFetching: boolean;
  isVoiceAvailable?: boolean;
  voiceLanguage?: VoiceLanguage;
  voiceMicRef?: React.RefObject<SpatialNavigationNodeRef | null>;
  fallbackKeyRef?: React.RefObject<SpatialNavigationNodeRef | null>;
  searchBarFocusRef?: React.RefObject<SpatialNavigationNodeRef | null>;
  onKeyPress: (char: string) => void;
  onChangeQuery?: (nextQuery: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onExecuteSearch: (explicitQuery?: string) => void;
  onStartVoice?: () => void;
  onToggleVoiceLanguage?: () => void;
  onSystemInputActiveChange?: (active: boolean) => void;
  onFocusKeyboard?: () => void;
  onBlurKeyboard?: () => void;
  onVoiceMicFocusChange?: (focused: boolean) => void;
}

export const SearchVirtualKeyboard: React.FC<SearchVirtualKeyboardProps> = ({
  query,
  isFetching,
  isVoiceAvailable = false,
  voiceLanguage = 'it-IT',
  voiceMicRef,
  fallbackKeyRef,
  searchBarFocusRef,
  onKeyPress,
  onChangeQuery,
  onBackspace,
  onClear,
  onExecuteSearch,
  onStartVoice,
  onToggleVoiceLanguage,
  onSystemInputActiveChange,
  onFocusKeyboard,
  onBlurKeyboard,
  onVoiceMicFocusChange,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const { height: windowHeight } = useWindowDimensions();
  const screenHeight = windowHeight > 0 ? windowHeight : 540;
  const [caretVisible, setCaretVisible] = useState(true);
  const [isSystemInputOpen, setIsSystemInputOpen] = useState(false);
  const internalSearchBarRef = useRef<SpatialNavigationNodeRef | null>(null);
  const searchBarRef = searchBarFocusRef ?? internalSearchBarRef;
  const systemInputRef = useRef<any>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setCaretVisible((prev) => !prev);
    }, 550);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isSystemInputOpen) return;
    const timer = setTimeout(() => {
      systemInputRef.current?.focus();
    }, 40);
    return () => clearTimeout(timer);
  }, [isSystemInputOpen]);

  const openSystemInput = useCallback(() => {
    setIsSystemInputOpen(true);
    onSystemInputActiveChange?.(true);
  }, [onSystemInputActiveChange]);

  const closeSystemInput = useCallback(
    (refocusBar = true) => {
      setIsSystemInputOpen(false);
      onSystemInputActiveChange?.(false);
      if (refocusBar) {
        setTimeout(() => {
          searchBarRef.current?.focus();
        }, 20);
      }
    },
    [onSystemInputActiveChange, searchBarRef],
  );

  // Responsive sizing adapted to screen content height so all rows fit cleanly on TV screens
  // (480dp, 540dp, 720dp, 1080dp) while strictly satisfying AGENTS.md Rule 4 Headroom:
  // minHeight >= itemHeight * 1.05 + 6px
  const {
    keyHeight,
    rowHeight,
    actionKeyHeight,
    actionRowHeight,
    voiceBtnHeight,
    voiceRowHeight,
    charFontSize,
    iconSize,
    showShortcutsHint,
  } = useMemo(() => {
    if (screenHeight <= 480) {
      return {
        keyHeight: 30,
        rowHeight: 38,
        actionKeyHeight: 30,
        actionRowHeight: 38,
        voiceBtnHeight: 30,
        voiceRowHeight: 38,
        charFontSize: 13,
        iconSize: 15,
        showShortcutsHint: false,
      };
    } else if (screenHeight <= 540) {
      return {
        keyHeight: 34,
        rowHeight: 42,
        actionKeyHeight: 34,
        actionRowHeight: 42,
        voiceBtnHeight: 34,
        voiceRowHeight: 42,
        charFontSize: 13,
        iconSize: 16,
        showShortcutsHint: true,
      };
    } else if (screenHeight <= 720) {
      return {
        keyHeight: 38,
        rowHeight: 46,
        actionKeyHeight: 38,
        actionRowHeight: 46,
        voiceBtnHeight: 36,
        voiceRowHeight: 44,
        charFontSize: 14,
        iconSize: 18,
        showShortcutsHint: true,
      };
    } else {
      return {
        keyHeight: 40,
        rowHeight: 48,
        actionKeyHeight: 40,
        actionRowHeight: 48,
        voiceBtnHeight: 36,
        voiceRowHeight: 44,
        charFontSize: 14,
        iconSize: 18,
        showShortcutsHint: true,
      };
    }
  }, [screenHeight]);

  const hasQuery = query.trim().length > 0;
  const langShortLabel = voiceLanguage === 'en-US' ? 'EN' : 'IT';

  const handleSearchBarSelect = useCallback(() => {
    if (hasQuery) {
      onExecuteSearch();
    } else if (onChangeQuery) {
      openSystemInput();
    }
  }, [hasQuery, onExecuteSearch, onChangeQuery, openSystemInput]);

  return (
    <SpatialNavigationView
      key={`keyboard-root-${isVoiceAvailable ? 'voice' : 'novoice'}`}
      direction="vertical"
      style={styles.keyboardRoot}
    >
      {/* Search Input Box Display (supports both direct CERCA and Gboard TV system TextInput) */}
      <SpatialNavigationView
        key={`search-bar-slot-${isSystemInputOpen ? 'edit' : 'view'}`}
        direction="horizontal"
        style={styles.searchBarRow}
      >
        {isSystemInputOpen ? (
          <View style={[styles.searchBar, styles.searchBarFocused, styles.searchBarManual]}>
            <View style={styles.searchInputArea}>
              <MagnifyingGlass size={17} color={theme.colors.focusRing} weight="bold" />
              <TextInput
                ref={systemInputRef}
                value={query}
                onChangeText={(txt) => onChangeQuery?.(txt)}
                onSubmitEditing={(e) => {
                  const submitted = (e?.nativeEvent?.text ?? query).trim();
                  closeSystemInput(true);
                  if (submitted.length > 0) {
                    onExecuteSearch(submitted);
                  }
                }}
                onBlur={() => closeSystemInput(true)}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                placeholder="Scrivi o detta con Gboard..."
                placeholderTextColor={theme.colors.textMuted}
                style={styles.searchSystemInput}
              />
            </View>
            <View
              style={[
                styles.searchBarTrigger,
                !hasQuery && styles.searchBarTriggerEmpty,
                styles.searchBarTriggerFocused,
              ]}
            >
              <MagnifyingGlass size={13} color={theme.colors.background} weight="bold" />
              <Text style={[styles.searchBarTriggerText, styles.searchBarTriggerTextFocused]}>
                CERCA
              </Text>
            </View>
          </View>
        ) : (
          <TVFocusable
            focusRef={searchBarRef}
            accessibilityLabel="Cerca"
            onFocus={onFocusKeyboard}
            onBlur={onBlurKeyboard}
            onSelect={handleSearchBarSelect}
            style={styles.searchBarButton}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.searchBar,
                  isFocused && styles.searchBarFocused,
                  styles.searchBarManual,
                ]}
              >
                <View style={styles.searchInputArea}>
                  <MagnifyingGlass
                    size={17}
                    color={isFocused ? theme.colors.focusRing : theme.colors.textSecondary}
                    weight="bold"
                  />
                  <View style={styles.searchTextWrapper}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.searchText,
                        !query && styles.searchPlaceholder,
                        isFocused && styles.searchTextFocused,
                      ]}
                    >
                      {query || 'Cerca anime o film...'}
                    </Text>
                    {query.length > 0 && caretVisible ? (
                      <View style={styles.searchCaret} />
                    ) : null}
                  </View>
                  {isFetching && (
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                  )}
                </View>

                <View
                  style={[
                    styles.searchBarTrigger,
                    !hasQuery && styles.searchBarTriggerEmpty,
                    isFocused && styles.searchBarTriggerFocused,
                  ]}
                >
                  <MagnifyingGlass
                    size={13}
                    color={
                      isFocused
                        ? theme.colors.background
                        : hasQuery
                          ? theme.colors.text
                          : theme.colors.textSecondary
                    }
                    weight="bold"
                  />
                  <Text
                    style={[
                      styles.searchBarTriggerText,
                      !hasQuery && styles.searchBarTriggerTextEmpty,
                      isFocused && styles.searchBarTriggerTextFocused,
                    ]}
                  >
                    CERCA
                  </Text>
                </View>
              </View>
            )}
          </TVFocusable>
        )}
      </SpatialNavigationView>

      {/* Voice Dictation & System Keyboard Bar (ordered explicitly inside keyed keyboardRoot) */}
      {isVoiceAvailable && (
        <SpatialNavigationView
          direction="horizontal"
          style={{ ...styles.voiceBarRow, minHeight: voiceRowHeight, height: voiceRowHeight }}
        >
          <TVFocusable
            focusRef={voiceMicRef}
            accessibilityLabel="Dettatura vocale"
            onFocus={() => {
              onVoiceMicFocusChange?.(true);
              onFocusKeyboard?.();
            }}
            onBlur={() => {
              onVoiceMicFocusChange?.(false);
              onBlurKeyboard?.();
            }}
            onSelect={onStartVoice}
            style={[styles.voiceMicButton, { height: voiceBtnHeight }]}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.voiceMicInner,
                  isFocused && styles.voiceMicInnerFocused,
                ]}
              >
                <Microphone
                  size={15}
                  color={isFocused ? theme.colors.textOnPrimary : theme.colors.primary}
                  weight="fill"
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                  style={[
                    styles.voiceMicText,
                    isFocused && styles.voiceMicTextFocused,
                  ]}
                >
                  DETTATURA VOCALE
                </Text>
              </View>
            )}
          </TVFocusable>

          {onChangeQuery && (
            <TVFocusable
              accessibilityLabel="Tastiera di sistema"
              onFocus={onFocusKeyboard}
              onBlur={onBlurKeyboard}
              onSelect={openSystemInput}
              style={[styles.voiceKeyboardButton, { height: voiceBtnHeight }]}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.voiceKeyboardInner,
                    isFocused && styles.voiceKeyboardInnerFocused,
                  ]}
                >
                  <Keyboard
                    size={15}
                    color={isFocused ? theme.colors.focusRing : theme.colors.textSecondary}
                    weight="bold"
                  />
                </View>
              )}
            </TVFocusable>
          )}

          <TVFocusable
            accessibilityLabel={`Lingua dettatura ${langShortLabel}`}
            onFocus={onFocusKeyboard}
            onBlur={onBlurKeyboard}
            onSelect={onToggleVoiceLanguage}
            style={[styles.voiceLangButton, { height: voiceBtnHeight }]}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.voiceLangInner,
                  isFocused && styles.voiceLangInnerFocused,
                ]}
              >
                <Globe
                  size={13}
                  color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                  weight="bold"
                />
                <Text
                  style={[
                    styles.voiceLangText,
                    isFocused && styles.voiceLangTextFocused,
                  ]}
                >
                  {langShortLabel}
                </Text>
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>
      )}

      {/* Virtual Keyboard Grid */}
      <SpatialNavigationView direction="vertical" style={styles.keyboardContainer}>
        <SpatialNavigationView
          direction="vertical"
          alignInGrid
          style={styles.keysGrid}
        >
          {KEYBOARD_ROWS.map((row, rIdx) => (
            <SpatialNavigationView
              key={`row-${rIdx}`}
              direction="horizontal"
              style={{ ...styles.keyRow, minHeight: rowHeight, height: rowHeight }}
            >
              {row.map((char) => {
                const isSymbolOrDigit = !/^[A-Z]$/.test(char);
                return (
                  <TVFocusable
                    key={char}
                    focusRef={rIdx === 0 && char === 'A' ? fallbackKeyRef : undefined}
                    autoFocus={rIdx === 0 && char === 'A'}
                    onFocus={onFocusKeyboard}
                    onBlur={onBlurKeyboard}
                    onSelect={() => onKeyPress(char)}
                    style={[styles.keyButton, { height: keyHeight }]}
                    focusedStyle={styles.noOuterBorderFocused}
                  >
                    {({ isFocused }) => (
                      <View
                        style={[
                          styles.keyInner,
                          isSymbolOrDigit && styles.keyInnerSymbol,
                          isFocused && styles.keyInnerFocused,
                        ]}
                      >
                        <Text
                          style={[
                            styles.keyChar,
                            isSymbolOrDigit && styles.keyCharSymbol,
                            { fontSize: charFontSize },
                            isFocused && styles.keyCharFocused,
                          ]}
                        >
                          {char}
                        </Text>
                      </View>
                    )}
                  </TVFocusable>
                );
              })}
            </SpatialNavigationView>
          ))}
        </SpatialNavigationView>

        {/* Special Action Keys Row */}
        <SpatialNavigationView
          direction="horizontal"
          style={{ ...styles.actionKeysRow, minHeight: actionRowHeight, height: actionRowHeight }}
        >
          <TVFocusable
            onFocus={onFocusKeyboard}
            onBlur={onBlurKeyboard}
            onSelect={() => onKeyPress(' ')}
            style={[styles.spaceButton, { height: actionKeyHeight }]}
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
                    charFontSize < 16 && { fontSize: charFontSize - 2 },
                    isFocused && styles.keyCharFocused,
                  ]}
                >
                  SPAZIO
                </Text>
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            accessibilityLabel="Cancella carattere"
            onFocus={onFocusKeyboard}
            onBlur={onBlurKeyboard}
            onSelect={onBackspace}
            style={[styles.actionIconButton, { height: actionKeyHeight }]}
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
                  size={iconSize}
                  color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                  weight="bold"
                />
              </View>
            )}
          </TVFocusable>

          <TVFocusable
            accessibilityLabel="Svuota ricerca"
            onFocus={onFocusKeyboard}
            onBlur={onBlurKeyboard}
            onSelect={onClear}
            style={[styles.actionIconButton, { height: actionKeyHeight }]}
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
                  size={iconSize}
                  color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                  weight="bold"
                />
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>

        {/* Dedicated Primary CERCA Button */}
        <SpatialNavigationView
          direction="horizontal"
          style={{ ...styles.searchSubmitRow, minHeight: actionRowHeight, height: actionRowHeight }}
        >
          <TVFocusable
            onFocus={onFocusKeyboard}
            onBlur={onBlurKeyboard}
            onSelect={() => onExecuteSearch()}
            style={[styles.searchSubmitButton, { height: actionKeyHeight }]}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.searchSubmitInner,
                  !hasQuery && styles.searchSubmitInnerDisabled,
                  isFocused && styles.searchSubmitInnerFocused,
                ]}
              >
                <MagnifyingGlass
                  size={iconSize}
                  color={
                    isFocused
                      ? theme.colors.textOnPrimary
                      : hasQuery
                        ? theme.colors.primary
                        : theme.colors.textMuted
                  }
                  weight="bold"
                />
                <Text
                  style={[
                    styles.searchSubmitText,
                    !hasQuery && styles.searchSubmitTextDisabled,
                    charFontSize < 16 && { fontSize: charFontSize - 1 },
                    isFocused && styles.searchSubmitTextFocused,
                  ]}
                >
                  CERCA
                </Text>
              </View>
            )}
          </TVFocusable>
        </SpatialNavigationView>

        {showShortcutsHint && (
          <Text numberOfLines={1} style={styles.keyboardShortcutsHint}>
            PLAY: SPAZIO • REW: CANCELLA • FF: CERCA
          </Text>
        )}
      </SpatialNavigationView>
    </SpatialNavigationView>
  );
};
