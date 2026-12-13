import React from 'react';
import { View, Text, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { TVFocusable } from './tv-focusable';

export type TVButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type TVButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface TVButtonProps {
  onSelect?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  disabled?: boolean;
  variant?: TVButtonVariant;
  size?: TVButtonSize;
  label?: string;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  style?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  focusedTextStyle?: StyleProp<TextStyle>;
  focusScale?: number;
  additionalOffset?: number;
  children?: React.ReactNode | ((props: { isFocused: boolean }) => React.ReactNode);
}

export const TVButton: React.FC<TVButtonProps> = ({
  onSelect,
  onFocus,
  onBlur,
  autoFocus = false,
  disabled = false,
  variant = 'primary',
  size = 'md',
  label,
  icon,
  iconPosition = 'left',
  style,
  focusedStyle,
  textStyle,
  focusedTextStyle,
  focusScale,
  additionalOffset,
  children,
}) => {
  return (
    <TVFocusable
      autoFocus={autoFocus}
      focusScale={focusScale}
      onSelect={disabled ? undefined : onSelect}
      onFocus={onFocus}
      onBlur={onBlur}
      additionalOffset={additionalOffset}
      style={[
        styles.focusableWrapper,
        size === 'sm' && styles.wrapperSm,
        size === 'md' && styles.wrapperMd,
        size === 'lg' && styles.wrapperLg,
        size === 'icon' && styles.wrapperIcon,
        disabled && styles.disabled,
        style,
      ]}
      focusedStyle={[styles.noOuterBorderFocused, focusedStyle]}
    >
      {({ isFocused }) => (
        <View
          style={[
            styles.innerBase,
            size === 'sm' && styles.sizeSm,
            size === 'md' && styles.sizeMd,
            size === 'lg' && styles.sizeLg,
            size === 'icon' && styles.sizeIcon,
            styles[variant],
            isFocused && styles.innerFocused,
            isFocused && variant === 'primary' && styles.innerPrimaryFocused,
            isFocused && variant === 'danger' && styles.innerDangerFocused,
          ]}
        >
          {icon && iconPosition === 'left' ? icon : null}
          {label ? (
            <Text
              numberOfLines={1}
              style={[
                styles.textBase,
                size === 'sm' && styles.textSm,
                size === 'md' && styles.textMd,
                size === 'lg' && styles.textLg,
                styles[`text_${variant}`],
                isFocused && styles.textFocused,
                isFocused && focusedTextStyle,
                textStyle,
              ]}
            >
              {label}
            </Text>
          ) : null}
          {typeof children === 'function' ? children({ isFocused }) : children}
          {icon && iconPosition === 'right' ? icon : null}
        </View>
      )}
    </TVFocusable>
  );
};

const styles = StyleSheet.create((theme) => ({
  focusableWrapper: {
    borderWidth: 0,
    borderColor: 'transparent',
  },
  wrapperSm: {
    minWidth: 92,
  },
  wrapperMd: {
    minWidth: 136,
  },
  wrapperLg: {
    minWidth: 160,
  },
  wrapperIcon: {
    minWidth: 40,
  },
  disabled: {
    opacity: 0.5,
  },
  noOuterBorderFocused: {
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  innerBase: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    gap: theme.spacing.sm,
  },
  sizeSm: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 32,
  },
  sizeMd: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 38,
  },
  sizeLg: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    minHeight: 42,
  },
  sizeIcon: {
    width: 40,
    height: 40,
    minHeight: 40,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  primary: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  secondary: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
  },
  danger: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.error,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  innerFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 4,
  },
  innerPrimaryFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
  },
  innerDangerFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
  },
  textBase: {
    fontFamily: theme.typography.fontFamily,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  textSm: {
    fontSize: 11,
  },
  textMd: {
    fontSize: 12,
  },
  textLg: {
    fontSize: 13,
  },
  text_primary: {
    color: theme.colors.textOnPrimary,
  },
  text_secondary: {
    color: theme.colors.text,
  },
  text_danger: {
    color: theme.colors.error,
  },
  text_ghost: {
    color: theme.colors.textSecondary,
  },
  textFocused: {
    color: theme.colors.text,
  },
}));

