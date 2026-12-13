import React from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { CaretRight, type IconProps } from 'phosphor-react-native';
import { TVFocusable, TVBadge, type TVBadgeVariant } from '@/components';
import { styles } from '../settings.styles';

export interface SettingsCategoryRowProps {
  icon: React.ComponentType<IconProps>;
  title: string;
  subtitle?: string;
  badge?: {
    text: string;
    variant?: TVBadgeVariant;
  };
  onSelect: () => void;
  autoFocus?: boolean;
  accessibilityLabel?: string;
}

export const SettingsCategoryRow: React.FC<SettingsCategoryRowProps> = React.memo(
  function SettingsCategoryRow({
    icon: Icon,
    title,
    subtitle,
    badge,
    onSelect,
    autoFocus = false,
    accessibilityLabel,
  }) {
    const { theme, rt } = useUnistyles();
    void rt.themeName;

    return (
      <TVFocusable
        autoFocus={autoFocus}
        focusScale={1.02}
        onSelect={onSelect}
        style={styles.categoryRowFocusable}
        focusedStyle={styles.noOuterBorderFocused}
        accessibilityLabel={
          accessibilityLabel || `${title}${subtitle ? `: ${subtitle}` : ''}`
        }
      >
        {({ isFocused }) => (
          <View
            style={[
              styles.categoryRowInner,
              isFocused && styles.categoryRowInnerFocused,
            ]}
          >
            <View
              style={[
                styles.categoryIconBox,
                isFocused && styles.categoryIconBoxFocused,
              ]}
            >
              <Icon
                size={20}
                weight={isFocused ? 'fill' : 'duotone'}
                color={isFocused ? theme.colors.focusRing : theme.colors.primary}
              />
            </View>

            <View style={styles.categoryContent}>
              <Text
                style={[styles.categoryTitle, isFocused && styles.textFocused]}
                numberOfLines={1}
              >
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.categorySubtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>

            <View style={styles.categoryRight}>
              {badge ? (
                <TVBadge
                  size="sm"
                  variant={badge.variant || 'primary'}
                  label={badge.text}
                />
              ) : null}
              <CaretRight
                size={18}
                weight="bold"
                color={
                  isFocused ? theme.colors.focusRing : theme.colors.textMuted
                }
              />
            </View>
          </View>
        )}
      </TVFocusable>
    );
  },
);
