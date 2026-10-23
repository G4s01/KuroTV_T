import { StyleSheet } from 'react-native-unistyles';

export const oledTheme = {
  name: 'oled' as const,
  colors: {
    background: '#000000',
    card: '#0D0D0D',
    surface: '#171717',
    surfaceSubtle: '#262626',
    border: '#333333',
    borderActive: '#FFFFFF',
    text: '#FFFFFF',
    textSecondary: '#A3A3A3',
    textMuted: '#737373',
    primary: '#E50914',
    primaryHover: '#F40612',
    accent: '#3B82F6',
    focusGlow: 'rgba(255, 255, 255, 0.25)',
    focusRing: '#FFFFFF',
    focusCard: '#1C1C1C',
    error: '#EF4444',
    success: '#10B981',
    warning: '#F59E0B',
    overlay: 'rgba(0, 0, 0, 0.85)',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
    screenHorizontal: 56, // 10-foot TV overscan safe margin
    screenVertical: 40,
  },
  typography: {
    hero: {
      fontSize: 48,
      fontWeight: 'bold' as const,
      lineHeight: 56,
    },
    title: {
      fontSize: 32,
      fontWeight: 'bold' as const,
      lineHeight: 40,
    },
    subtitle: {
      fontSize: 24,
      fontWeight: '600' as const,
      lineHeight: 32,
    },
    body: {
      fontSize: 18,
      fontWeight: 'normal' as const,
      lineHeight: 26,
    },
    caption: {
      fontSize: 14,
      fontWeight: '500' as const,
      lineHeight: 20,
    },
  },
  radius: {
    sm: 6,
    md: 10,
    lg: 16,
    full: 9999,
  },
};

export const lightTheme = {
  name: 'light' as const,
  colors: {
    background: '#FFFFFF',
    card: '#F5F5F5',
    surface: '#EEEEEE',
    surfaceSubtle: '#E0E0E0',
    border: '#CCCCCC',
    borderActive: '#000000',
    text: '#000000',
    textSecondary: '#4A4A4A',
    textMuted: '#7A7A7A',
    primary: '#E50914',
    primaryHover: '#D00812',
    accent: '#2563EB',
    focusGlow: 'rgba(0, 0, 0, 0.2)',
    focusRing: '#000000',
    focusCard: '#E2E2E2',
    error: '#DC2626',
    success: '#059669',
    warning: '#D97706',
    overlay: 'rgba(255, 255, 255, 0.85)',
  },
  spacing: oledTheme.spacing,
  typography: oledTheme.typography,
  radius: oledTheme.radius,
};

export const breakpoints = {
  xs: 0,
  sm: 576,
  md: 768,
  lg: 1024,
  xl: 1280,
  tv: 1920,
};

const appThemes = {
  oled: oledTheme,
  light: lightTheme,
};

StyleSheet.configure({
  settings: {
    initialTheme: 'oled',
    adaptiveThemes: false, // Default to OLED Black for TV
  },
  breakpoints,
  themes: appThemes,
});

type AppThemes = typeof appThemes;
type AppBreakpoints = typeof breakpoints;

/* eslint-disable @typescript-eslint/no-empty-object-type */
declare module 'react-native-unistyles' {
  export interface UnistylesThemes extends AppThemes {}
  export interface UnistylesBreakpoints extends AppBreakpoints {}
}

