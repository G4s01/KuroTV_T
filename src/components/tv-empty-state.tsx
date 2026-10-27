import React from 'react';
import { View, Text, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { TVButton } from './tv-button';

export interface TVEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  autoFocusAction?: boolean;
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
  subtitleStyle?: StyleProp<TextStyle>;
  children?: React.ReactNode;
}

export const TVEmptyState: React.FC<TVEmptyStateProps> = ({
  icon,
  title,
  subtitle,
  actionLabel,
  onAction,
  autoFocusAction = true,
  style,
  titleStyle,
  subtitleStyle,
  children,
}) => {
  return (
    <View style={[styles.container, style]}>
      {icon}
      <Text style={[styles.title, titleStyle]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.subtitle, subtitleStyle]}>{subtitle}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <TVButton
          autoFocus={autoFocusAction}
          onSelect={onAction}
          label={actionLabel}
          variant="secondary"
          size="md"
          style={styles.actionButton}
        />
      ) : null}
      {children}
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  title: {
    fontSize: theme.typography.subtitle.fontSize,
    fontWeight: theme.typography.subtitle.fontWeight,
    color: theme.colors.text,
    marginTop: theme.spacing.md,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: theme.typography.body.fontSize,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    maxWidth: 500,
    lineHeight: 24,
    textTransform: 'uppercase',
  },
  actionButton: {
    marginTop: theme.spacing.lg,
  },
}));

