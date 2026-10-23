import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { House, Gear, Clock } from 'phosphor-react-native';
import { TVFocusable } from './tv-focusable';
import { useRouter, usePathname } from 'expo-router';

export const TVHeader: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const [timeString, setTimeString] = useState('');
  const { theme } = useUnistyles();

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeString(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.brandDot} />
        <Text style={styles.brandTitle}>
          KURO<Text style={styles.brandAccent}>TV</Text>
        </Text>
      </View>

      <View style={styles.navRow}>
        <TVFocusable
          onSelect={() => router.push('/')}
          style={[styles.navButton, pathname === '/' && styles.navButtonActive]}
        >
          {({ isFocused }) => (
            <View style={styles.navItemContent}>
              <House
                size={22}
                weight={isFocused || pathname === '/' ? 'fill' : 'regular'}
                color={
                  isFocused || pathname === '/'
                    ? theme.colors.text
                    : theme.colors.textSecondary
                }
              />
              <Text
                style={[
                  styles.navText,
                  (isFocused || pathname === '/') && styles.navTextActive,
                ]}
              >
                Home
              </Text>
            </View>
          )}
        </TVFocusable>

        <TVFocusable
          onSelect={() => router.push('/settings')}
          style={[styles.navButton, pathname === '/settings' && styles.navButtonActive]}
        >
          {({ isFocused }) => (
            <View style={styles.navItemContent}>
              <Gear
                size={22}
                weight={isFocused || pathname === '/settings' ? 'fill' : 'regular'}
                color={
                  isFocused || pathname === '/settings'
                    ? theme.colors.text
                    : theme.colors.textSecondary
                }
              />
              <Text
                style={[
                  styles.navText,
                  (isFocused || pathname === '/settings') && styles.navTextActive,
                ]}
              >
                Impostazioni
              </Text>
            </View>
          )}
        </TVFocusable>
      </View>

      <View style={styles.clockContainer}>
        <Clock size={18} color={theme.colors.textMuted} weight="bold" />
        <Text style={styles.clockText}>{timeString}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingVertical: theme.spacing.md,
    backgroundColor: theme.colors.background,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  brandDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: theme.colors.primary,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    letterSpacing: 2,
    color: theme.colors.text,
  },
  brandAccent: {
    color: theme.colors.primary,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  navButton: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  navButtonActive: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  navItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  navText: {
    fontSize: theme.typography.body.fontSize,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  navTextActive: {
    color: theme.colors.text,
  },
  clockContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
  },
  clockText: {
    fontSize: theme.typography.body.fontSize,
    color: theme.colors.textMuted,
    fontWeight: '500',
  },
}));

