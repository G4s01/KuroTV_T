import React from 'react';
import { View, Text, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string | React.ReactNode;
  badge?: React.ReactNode;
  rightElement?: React.ReactNode;
  size?: 'hero' | 'title' | 'subtitle';
  style?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
  subtitleStyle?: StyleProp<TextStyle>;
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  subtitle,
  badge,
  rightElement,
  size = 'title',
  style,
  titleStyle,
  subtitleStyle,
}) => {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.titleArea}>
        <View style={styles.titleRow}>
          <Text
            numberOfLines={1}
            style={[
              styles.title,
              size === 'hero' && styles.titleHero,
              size === 'subtitle' && styles.titleSubtitle,
              titleStyle,
            ]}
          >
            {title}
          </Text>
          {badge}
        </View>
        {subtitle ? (
          typeof subtitle === 'string' ? (
            <Text numberOfLines={2} style={[styles.subtitle, subtitleStyle]}>
              {subtitle}
            </Text>
          ) : (
            subtitle
          )
        ) : null}
      </View>
      {rightElement}
    </View>
  );
};

export const TVHeader = ScreenHeader;

const styles = StyleSheet.create((theme) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  titleArea: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  title: {
    fontFamily: theme.typography.title.fontFamily,
    fontSize: theme.typography.title.fontSize,
    fontWeight: theme.typography.title.fontWeight,
    lineHeight: theme.typography.title.lineHeight,
    letterSpacing: theme.typography.title.letterSpacing,
    color: theme.colors.text,
    textTransform: theme.typography.title.textTransform,
  },
  titleHero: {
    fontFamily: theme.typography.hero.fontFamily,
    fontSize: theme.typography.hero.fontSize,
    lineHeight: theme.typography.hero.lineHeight,
    letterSpacing: theme.typography.hero.letterSpacing,
  },
  titleSubtitle: {
    fontFamily: theme.typography.subtitle.fontFamily,
    fontSize: theme.typography.subtitle.fontSize,
    lineHeight: theme.typography.subtitle.lineHeight,
    letterSpacing: theme.typography.subtitle.letterSpacing,
  },
  subtitle: {
    fontFamily: theme.typography.body.fontFamily,
    fontSize: theme.typography.body.fontSize,
    fontWeight: theme.typography.body.fontWeight,
    lineHeight: theme.typography.body.lineHeight,
    letterSpacing: theme.typography.body.letterSpacing,
    color: theme.colors.textSecondary,
    textTransform: theme.typography.body.textTransform,
  },
}));
