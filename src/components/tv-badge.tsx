import React from 'react';
import { View, Text, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export type TVBadgeVariant =
  | 'default'
  | 'primary'
  | 'secondary'
  | 'success'
  | 'warning'
  | 'error'
  | 'subtle';

export interface TVBadgeProps {
  label?: string | number;
  icon?: React.ReactNode;
  variant?: TVBadgeVariant;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  children?: React.ReactNode;
}

export const TVBadge: React.FC<TVBadgeProps> = ({
  label,
  icon,
  variant = 'default',
  size = 'md',
  style,
  textStyle,
  children,
}) => {
  return (
    <View
      style={[
        styles.base,
        size === 'sm' ? styles.sizeSm : styles.sizeMd,
        styles[variant],
        style,
      ]}
    >
      {icon}
      {label !== undefined && label !== null ? (
        <Text
          numberOfLines={1}
          style={[
            styles.textBase,
            size === 'sm' ? styles.textSm : styles.textMd,
            styles[`text_${variant}`] || (variant === 'primary' ? styles.textPrimary : styles.textDefault),
            textStyle,
          ]}
        >
          {label}
        </Text>
      ) : null}
      {children}
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: theme.radius.sm,
    flexShrink: 0,
  },
  sizeSm: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  sizeMd: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  default: {
    backgroundColor: theme.colors.surfaceGlass,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  subtle: {
    backgroundColor: theme.colors.surfaceGlass,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  primary: {
    backgroundColor: theme.colors.primaryTint,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  secondary: {
    backgroundColor: theme.colors.surfaceGlassElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  success: {
    backgroundColor: theme.colors.surfaceGlass,
    borderWidth: 1,
    borderColor: theme.colors.success,
  },
  warning: {
    backgroundColor: theme.colors.surfaceGlass,
    borderWidth: 1,
    borderColor: theme.colors.warning,
  },
  error: {
    backgroundColor: theme.colors.surfaceGlass,
    borderWidth: 1,
    borderColor: theme.colors.error,
  },
  textBase: {
    fontFamily: theme.typography.fontFamily,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  textSm: {
    fontSize: 9.5,
    letterSpacing: 0.3,
  },
  textMd: {
    fontSize: 11,
    letterSpacing: 0.4,
  },
  textDefault: {
    color: theme.colors.text,
  },
  textPrimary: {
    color: theme.colors.primary,
  },
  text_default: {
    color: theme.colors.text,
  },
  text_subtle: {
    color: theme.colors.textSecondary,
  },
  text_primary: {
    color: theme.colors.primary,
  },
  text_secondary: {
    color: theme.colors.text,
  },
  text_success: {
    color: theme.colors.success,
  },
  text_warning: {
    color: theme.colors.warning,
  },
  text_error: {
    color: theme.colors.error,
  },
}));

