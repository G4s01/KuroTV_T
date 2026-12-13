import React, { useState } from 'react';
import { Modal, Text, View } from 'react-native';
import { Backspace, Check, MagnifyingGlass, X, XCircle } from 'phosphor-react-native';
import {
  SpatialNavigationRoot,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { useUnistyles } from 'react-native-unistyles';
import { TVButton, TVFocusable } from '@/components';
import { TV_KEYBOARD_ROWS } from '../helpers';
import { malStyles } from '../mal.styles';

interface MalFilterModalProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  initialQuery: string;
  placeholder?: string;
  applyLabel?: string;
  onApply: (query: string) => void;
  onClose: () => void;
}

const MalFilterModalContent: React.FC<Omit<MalFilterModalProps, 'visible'>> = ({
  title,
  subtitle,
  initialQuery,
  placeholder = 'INSERISCI TESTO...',
  applyLabel = 'APPLICA',
  onApply,
  onClose,
}) => {
  const { theme } = useUnistyles();
  const [draftQuery, setDraftQuery] = useState(initialQuery);

  const handleAppend = (char: string) => {
    setDraftQuery((prev) => `${prev}${char}`);
  };

  const handleBackspace = () => {
    setDraftQuery((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setDraftQuery('');
  };

  const handleSubmit = () => {
    onApply(draftQuery.trim());
  };

  return (
    <SpatialNavigationRoot isActive>
      <View style={malStyles.modalBackdrop}>
        <SpatialNavigationView
          direction="vertical"
          style={malStyles.modalCard}
        >
          <View style={malStyles.modalHeader}>
            <View style={malStyles.modalHeaderTitleBlock}>
              <Text style={malStyles.modalTitle} numberOfLines={1}>
                {title}
              </Text>
              {!!subtitle && (
                <Text style={malStyles.modalSubtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              )}
            </View>
          </View>

          <View style={malStyles.queryDisplayBox}>
            <MagnifyingGlass
              size={18}
              color={theme.colors.primary}
              weight="bold"
            />
            <Text
              style={[
                malStyles.queryDisplayText,
                !draftQuery && malStyles.queryPlaceholderText,
              ]}
              numberOfLines={1}
            >
              {draftQuery ? `${draftQuery}_` : placeholder}
            </Text>
          </View>

          <SpatialNavigationView
            direction="vertical"
            alignInGrid
            style={malStyles.keyboardGrid}
          >
            {TV_KEYBOARD_ROWS.map((row, rowIdx) => (
              <SpatialNavigationView
                key={`kb-row-${rowIdx}`}
                direction="horizontal"
                style={malStyles.keyboardRow}
              >
                {row.map((char) => (
                  <TVFocusable
                    key={char}
                    autoFocus={rowIdx === 1 && char === 'Q'}
                    focusScale={1.08}
                    style={malStyles.keyOuter}
                    focusedStyle={malStyles.noOuterBorderFocused}
                    onSelect={() => handleAppend(char)}
                    accessibilityLabel={`Tasto ${char}`}
                  >
                    {({ isFocused }) => (
                      <View
                        style={[
                          malStyles.keyInner,
                          isFocused && malStyles.keyInnerFocused,
                        ]}
                      >
                        <Text
                          style={[
                            malStyles.keyLabel,
                            isFocused && malStyles.keyLabelFocused,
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

            <SpatialNavigationView
              direction="horizontal"
              style={malStyles.keyboardRow}
            >
              <TVFocusable
                focusScale={1.04}
                style={malStyles.keyWideOuter}
                focusedStyle={malStyles.noOuterBorderFocused}
                onSelect={() => handleAppend(' ')}
                accessibilityLabel="Spazio"
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      malStyles.keyInner,
                      isFocused && malStyles.keyInnerFocused,
                    ]}
                  >
                    <Text
                      style={[
                        malStyles.keyLabel,
                        isFocused && malStyles.keyLabelFocused,
                      ]}
                    >
                      SPAZIO
                    </Text>
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                focusScale={1.04}
                style={malStyles.keyWideOuter}
                focusedStyle={malStyles.noOuterBorderFocused}
                onSelect={handleBackspace}
                accessibilityLabel="Cancella carattere"
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      malStyles.keyInner,
                      isFocused && malStyles.keyInnerFocused,
                    ]}
                  >
                    <Backspace
                      size={18}
                      color={
                        isFocused ? theme.colors.background : theme.colors.text
                      }
                      weight="bold"
                    />
                  </View>
                )}
              </TVFocusable>

              <TVFocusable
                focusScale={1.04}
                style={malStyles.keyWideOuter}
                focusedStyle={malStyles.noOuterBorderFocused}
                onSelect={handleClear}
                accessibilityLabel="Svuota testo"
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      malStyles.keyInner,
                      isFocused && malStyles.keyInnerFocused,
                    ]}
                  >
                    <XCircle
                      size={18}
                      color={
                        isFocused ? theme.colors.background : theme.colors.error
                      }
                      weight="bold"
                    />
                  </View>
                )}
              </TVFocusable>
            </SpatialNavigationView>
          </SpatialNavigationView>

          <SpatialNavigationView
            direction="horizontal"
            style={malStyles.modalFooterRow}
          >
            <TVButton
              variant="secondary"
              size="sm"
              label="CHIUDI"
              icon={<X size={16} color={theme.colors.text} weight="bold" />}
              onSelect={onClose}
            />
            <TVButton
              variant="primary"
              size="sm"
              label={applyLabel}
              icon={
                <Check
                  size={16}
                  color={theme.colors.textOnPrimary}
                  weight="bold"
                />
              }
              onSelect={handleSubmit}
            />
          </SpatialNavigationView>
        </SpatialNavigationView>
      </View>
    </SpatialNavigationRoot>
  );
};

export const MalFilterModal: React.FC<MalFilterModalProps> = ({
  visible,
  onClose,
  ...rest
}) => {
  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <MalFilterModalContent onClose={onClose} {...rest} />
    </Modal>
  );
};
