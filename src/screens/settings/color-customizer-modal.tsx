import React, { useState } from 'react';
import { View, Text, Modal } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView, SpatialNavigationRoot } from 'react-tv-space-navigation';
import { Check, X, ArrowCounterClockwise } from 'phosphor-react-native';
import { TVFocusable } from '@/components';
import {
  DEFAULT_OLED_COLORS,
  DEFAULT_LIGHT_COLORS,
  getContrastTextColor,
  type ColorKey,
} from '@/theme';

export interface ColorCustomizerModalProps {
  visible: boolean;
  colorKey: ColorKey | null;
  colorLabel: string;
  currentColor: string;
  onSave: (key: ColorKey, hex: string) => void;
  onResetRole?: (key: ColorKey) => void;
  onClose: () => void;
}

export const PRESET_PALETTES = [
  // Neutrals / Monochrome (includes default background, surfaces, borders, text for both OLED and Light)
  ['#000000', '#0D0D0D', '#171717', '#262626', '#4B5563', '#A3A3A3', '#F5F5F5', '#FFFFFF'],
  // Reds, Oranges, Yellows & Pinks (includes Pikachu cheek red and electric yellow)
  ['#EE1515', '#E50914', '#F40612', '#EF4444', '#FFCC00', '#FEE101', '#F59E0B', '#EC4899'],
  // Greens, Blues & Purples
  ['#059669', '#10B981', '#14B8A6', '#0EA5E9', '#3B82F6', '#6366F1', '#8B5CF6', '#A855F7'],
];

interface ColorCustomizerContentProps {
  colorKey: ColorKey;
  colorLabel: string;
  currentColor: string;
  onSave: (key: ColorKey, hex: string) => void;
  onResetRole?: (key: ColorKey) => void;
  onClose: () => void;
}

const ColorCustomizerContent: React.FC<ColorCustomizerContentProps> = ({
  colorKey,
  colorLabel,
  currentColor,
  onSave,
  onResetRole,
  onClose,
}) => {
  const { theme, rt } = useUnistyles();
  const [selectedHex, setSelectedHex] = useState<string>(
    currentColor ? currentColor.toUpperCase() : theme.colors.background,
  );

  const handleSelectPreset = (color: string) => {
    setSelectedHex(color.toUpperCase());
    onSave(colorKey, color.toUpperCase());
    onClose();
  };

  const handleResetRoleDefault = () => {
    const isLight = rt.themeName === 'light';
    const defaultVal = isLight
      ? DEFAULT_LIGHT_COLORS[colorKey]
      : DEFAULT_OLED_COLORS[colorKey];
    if (defaultVal) {
      if (onResetRole) {
        onResetRole(colorKey);
        onClose();
      } else {
        handleSelectPreset(defaultVal);
      }
    }
  };

  const matchingPreset = PRESET_PALETTES.some((row) =>
    row.some((color) => color.toUpperCase() === selectedHex.toUpperCase()),
  );

  return (
    <View style={styles.overlay}>
      <View style={styles.modalCard}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View
              style={[
                styles.previewSwatch,
                { backgroundColor: selectedHex },
              ]}
            />
            <View style={styles.headerTexts}>
              <Text style={styles.title}>PALETTE • {colorLabel}</Text>
              <Text style={styles.subtitle}>
                SELEZIONA UN COLORE PREDEFINITO ({selectedHex})
              </Text>
            </View>
          </View>
        </View>

        {/* Body with Spatial Navigation */}
        <SpatialNavigationView direction="vertical" style={styles.body}>
          <SpatialNavigationView
            direction="vertical"
            alignInGrid
            style={styles.paletteGrid}
          >
            {PRESET_PALETTES.map((row, rIdx) => (
              <SpatialNavigationView
                key={`palette-row-${rIdx}`}
                direction="horizontal"
                style={styles.paletteRow}
              >
                {row.map((color) => {
                  const isSelected = selectedHex.toUpperCase() === color.toUpperCase();
                  const isFallbackFocus = !matchingPreset && rIdx === 0 && color === PRESET_PALETTES[0][0];
                  return (
                    <TVFocusable
                      key={color}
                      autoFocus={isSelected || isFallbackFocus}
                      onSelect={() => handleSelectPreset(color)}
                      style={[
                        styles.swatchButton,
                        isSelected && styles.swatchButtonActive,
                      ]}
                      focusedStyle={styles.noOuterBorderFocused}
                    >
                      {({ isFocused }) => (
                        <View
                          style={[
                            styles.swatchInner,
                            { backgroundColor: color },
                            isFocused && styles.swatchInnerFocused,
                          ]}
                        >
                          {isSelected && (
                            <Check
                              size={18}
                              weight="bold"
                              color={getContrastTextColor(color)}
                            />
                          )}
                        </View>
                      )}
                    </TVFocusable>
                  );
                })}
              </SpatialNavigationView>
            ))}
          </SpatialNavigationView>

          {/* Action Buttons Row */}
          <SpatialNavigationView direction="horizontal" style={styles.actionsRow}>
            <TVFocusable
              onSelect={handleResetRoleDefault}
              style={styles.actionButton}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.actionButtonInner,
                    isFocused && styles.actionButtonInnerFocused,
                  ]}
                >
                  <ArrowCounterClockwise
                    size={16}
                    color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.actionButtonText,
                      isFocused && styles.actionButtonTextFocused,
                    ]}
                  >
                    RESET RUOLO
                  </Text>
                </View>
              )}
            </TVFocusable>

            <TVFocusable
              onSelect={onClose}
              style={styles.actionButton}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.actionButtonInner,
                    isFocused && styles.actionButtonInnerFocused,
                  ]}
                >
                  <X
                    size={16}
                    color={isFocused ? theme.colors.text : theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.actionButtonText,
                      isFocused && styles.actionButtonTextFocused,
                    ]}
                  >
                    CHIUDI
                  </Text>
                </View>
              )}
            </TVFocusable>
          </SpatialNavigationView>
        </SpatialNavigationView>
      </View>
    </View>
  );
};

export const ColorCustomizerModal: React.FC<ColorCustomizerModalProps> = ({
  visible,
  colorKey,
  colorLabel,
  currentColor,
  onSave,
  onResetRole,
  onClose,
}) => {
  if (!visible || !colorKey) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <SpatialNavigationRoot isActive={visible}>
        <ColorCustomizerContent
          key={`${colorKey}-${currentColor}`}
          colorKey={colorKey}
          colorLabel={colorLabel}
          currentColor={currentColor}
          onSave={onSave}
          onResetRole={onResetRole}
          onClose={onClose}
        />
      </SpatialNavigationRoot>
    </Modal>
  );
};

const styles = StyleSheet.create((theme) => ({
  overlay: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  modalCard: {
    width: '90%',
    maxWidth: 560,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    padding: theme.spacing.lg,
    elevation: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    flex: 1,
  },
  previewSwatch: {
    width: 38,
    height: 38,
    borderRadius: theme.radius.full,
    borderWidth: 2,
    borderColor: theme.colors.border,
  },
  headerTexts: {
    flex: 1,
  },
  title: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 17,
    fontWeight: 'bold',
    color: theme.colors.text,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  subtitle: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 11,
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  body: {
    gap: theme.spacing.md,
  },
  paletteGrid: {
    gap: 8,
  },
  paletteRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    overflow: 'visible',
  },
  swatchButton: {
    width: 42,
    height: 42,
    borderRadius: theme.radius.sm,
    borderWidth: 0,
    borderColor: 'transparent',
  },
  swatchButtonActive: {
    borderColor: theme.colors.primary,
  },
  swatchInner: {
    flex: 1,
    borderRadius: theme.radius.sm,
    borderWidth: 2,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchInnerFocused: {
    borderColor: theme.colors.focusRing,
    borderWidth: 2,
  },
  noOuterBorderFocused: {
    borderWidth: 0,
    backgroundColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    alignItems: 'center',
    marginTop: theme.spacing.xs,
    minHeight: 50,
    overflow: 'visible',
  },
  actionButton: {
    flex: 1,
    minWidth: 140,
    height: 40,
    borderRadius: theme.radius.md,
    borderWidth: 0,
    borderColor: 'transparent',
  },
  actionButtonInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: theme.colors.border,
    paddingHorizontal: 14,
    gap: 8,
  },
  actionButtonInnerFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
    borderWidth: 2,
  },
  actionButtonText: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 11.5,
    fontWeight: 'bold',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
  },
  actionButtonTextFocused: {
    color: theme.colors.text,
  },
}));
