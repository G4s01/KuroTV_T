import { Platform } from 'react-native';
import { StyleSheet, UnistylesRuntime } from 'react-native-unistyles';

export const FONT_MONO = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

/**
 * Converts a 3-, 6-, or 8-digit hex color string into an `rgba(r, g, b, alpha)` string.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const clampedAlpha = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
  const clean = typeof hex === 'string' ? hex.replace('#', '').trim() : '';
  let r: number;
  let g: number;
  let b: number;

  if (/^[0-9a-f]{3}$/i.test(clean)) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else if (/^[0-9a-f]{6}$/i.test(clean) || /^[0-9a-f]{8}$/i.test(clean)) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else {
    return `rgba(255, 255, 255, ${clampedAlpha})`;
  }

  return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
}

/**
 * Computes high-contrast foreground text color (`#000000` or `#FFFFFF`) for a given hex surface.
 */
export function getContrastTextColor(hexColor?: string): '#000000' | '#FFFFFF' {
  if (!hexColor || typeof hexColor !== 'string') return '#FFFFFF';
  const clean = hexColor.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#FFFFFF';
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 150 ? '#000000' : '#FFFFFF';
  }
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#FFFFFF';
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 150 ? '#000000' : '#FFFFFF';
  }
  return '#FFFFFF';
}

const DARK_SEMANTIC_TOKENS = {
  surfaceGlass: 'rgba(255, 255, 255, 0.05)',
  surfaceGlassElevated: 'rgba(255, 255, 255, 0.09)',
  borderSubtle: 'rgba(255, 255, 255, 0.12)',
  scrimStart: 'rgba(0, 0, 0, 0.45)',
  scrimMid: 'rgba(0, 0, 0, 0.78)',
  scrimEnd: 'rgba(0, 0, 0, 0.96)',
  scrimStrong: 'rgba(0, 0, 0, 0.92)',
  chapterOpening: '#FBBF24',
  chapterRecap: '#38BDF8',
  chapterEnding: '#A78BFA',
  chapterPostCredits: '#34D399',
};

const LIGHT_SEMANTIC_TOKENS = {
  surfaceGlass: 'rgba(0, 0, 0, 0.04)',
  surfaceGlassElevated: 'rgba(0, 0, 0, 0.08)',
  borderSubtle: 'rgba(0, 0, 0, 0.10)',
  scrimStart: 'rgba(255, 255, 255, 0.50)',
  scrimMid: 'rgba(255, 255, 255, 0.85)',
  scrimEnd: 'rgba(255, 255, 255, 0.96)',
  scrimStrong: 'rgba(255, 255, 255, 0.92)',
  chapterOpening: '#D97706',
  chapterRecap: '#0284C7',
  chapterEnding: '#7C3AED',
  chapterPostCredits: '#059669',
};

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
    accent: '#E50914',
    focusGlow: 'rgba(255, 255, 255, 0.25)',
    focusRing: '#FFFFFF',
    focusCard: '#1C1C1C',
    error: '#EF4444',
    success: '#10B981',
    warning: '#F59E0B',
    overlay: 'rgba(0, 0, 0, 0.85)',
    ...DARK_SEMANTIC_TOKENS,
    primaryTint: hexToRgba('#E50914', 0.15),
    textOnPrimary: getContrastTextColor('#E50914') as string,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
    screenHorizontal: 32, // 10-foot TV overscan safe margin (960x540 dp)
    screenVertical: 24,
  },
  typography: {
    fontFamily: FONT_MONO,
    hero: {
      fontFamily: FONT_MONO,
      fontSize: 30,
      fontWeight: 'bold' as const,
      lineHeight: 36,
      letterSpacing: -0.4,
      textTransform: 'uppercase' as const,
    },
    title: {
      fontFamily: FONT_MONO,
      fontSize: 22,
      fontWeight: 'bold' as const,
      lineHeight: 28,
      letterSpacing: -0.2,
      textTransform: 'uppercase' as const,
    },
    subtitle: {
      fontFamily: FONT_MONO,
      fontSize: 16,
      fontWeight: '600' as const,
      lineHeight: 22,
      letterSpacing: 0.2,
      textTransform: 'uppercase' as const,
    },
    body: {
      fontFamily: FONT_MONO,
      fontSize: 13,
      fontWeight: 'normal' as const,
      lineHeight: 18,
      letterSpacing: 0.2,
      textTransform: 'uppercase' as const,
    },
    caption: {
      fontFamily: FONT_MONO,
      fontSize: 11,
      fontWeight: '500' as const,
      lineHeight: 15,
      letterSpacing: 0.4,
      textTransform: 'uppercase' as const,
    },
  },
  radius: {
    xs: 4,
    sm: 6,
    md: 10,
    lg: 14,
    xl: 20,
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
    accent: '#E50914',
    focusGlow: 'rgba(0, 0, 0, 0.2)',
    focusRing: '#000000',
    focusCard: '#E2E2E2',
    error: '#DC2626',
    success: '#059669',
    warning: '#D97706',
    overlay: 'rgba(255, 255, 255, 0.85)',
    ...LIGHT_SEMANTIC_TOKENS,
    primaryTint: hexToRgba('#E50914', 0.15),
    textOnPrimary: getContrastTextColor('#E50914') as string,
  },
  spacing: oledTheme.spacing,
  typography: oledTheme.typography,
  radius: oledTheme.radius,
};

export type ThemeColors = typeof oledTheme.colors;
export type ColorKey = keyof ThemeColors;

export interface MaterialYouPalette {
  id: string;
  name: string;
  primary: string;
  primaryHover: string;
  accent: string;
  focusRing: string;
  focusCard: string;
}

export const MATERIAL_YOU_PALETTES: MaterialYouPalette[] = [
  {
    id: 'kuro-red',
    name: 'ROSSO KURO',
    primary: '#E50914',
    primaryHover: '#F40612',
    accent: '#E50914',
    focusRing: '#FFFFFF',
    focusCard: '#1C1C1C',
  },
  {
    id: 'ocean-blue',
    name: 'BLU OCEANO',
    primary: '#3B82F6',
    primaryHover: '#60A5FA',
    accent: '#3B82F6',
    focusRing: '#93C5FD',
    focusCard: '#131D2E',
  },
  {
    id: 'emerald-green',
    name: 'SMERALDO',
    primary: '#10B981',
    primaryHover: '#34D399',
    accent: '#10B981',
    focusRing: '#6EE7B7',
    focusCard: '#0F261F',
  },
  {
    id: 'amethyst-purple',
    name: 'AMETISTA',
    primary: '#8B5CF6',
    primaryHover: '#A78BFA',
    accent: '#8B5CF6',
    focusRing: '#C4B5FD',
    focusCard: '#1E1730',
  },
  {
    id: 'amber-sunset',
    name: 'AMBRA',
    primary: '#F59E0B',
    primaryHover: '#FBBF24',
    accent: '#F59E0B',
    focusRing: '#FDE68A',
    focusCard: '#2B200E',
  },
  {
    id: 'monochrome',
    name: 'MONOCROMO',
    primary: '#E5E7EB',
    primaryHover: '#FFFFFF',
    accent: '#E5E7EB',
    focusRing: '#FFFFFF',
    focusCard: '#262626',
  },
  {
    id: 'pikachu',
    name: 'PIKACHU',
    primary: '#FAD61D',
    primaryHover: '#E19720',
    accent: '#FAD61D',
    focusRing: '#FAD61D',
    focusCard: '#241E00',
  },
  {
    id: 'orchid',
    name: 'ORCHIDEA',
    primary: '#E941FB',
    primaryHover: '#6A26F2',
    accent: '#E941FB',
    focusRing: '#E941FB',
    focusCard: '#1E0F3D',
  },
  {
    id: 'rainbow',
    name: 'RAINBOW',
    primary: '#73FEC8',
    primaryHover: '#81DBFF',
    accent: '#73FEC8',
    focusRing: '#73FEC8',
    focusCard: '#132B25',
  },
];

export const PIKACHU_DARK_COLORS: Readonly<Partial<ThemeColors>> = Object.freeze({
  primary: '#FAD61D',
  primaryHover: '#E19720',
  accent: '#FAD61D',
  focusRing: '#FAD61D',
  focusCard: '#241E00',
  error: '#F62D14',
  warning: '#E19720',
  text: '#FFFFFF',
  textSecondary: '#D4D4D4',
  textMuted: '#A3A3A3',
  background: '#000000',
  card: '#0D0D0D',
  surface: '#171717',
  surfaceSubtle: '#262626',
  border: '#333333',
  borderActive: '#FAD61D',
  ...DARK_SEMANTIC_TOKENS,
  primaryTint: hexToRgba('#FAD61D', 0.15),
  textOnPrimary: getContrastTextColor('#FAD61D'),
});

export const PIKACHU_LIGHT_COLORS: Readonly<Partial<ThemeColors>> = Object.freeze({
  primary: '#F62D14',
  primaryHover: '#811E09',
  accent: '#F62D14',
  focusRing: '#811E09',
  focusCard: '#FEF3C7',
  error: '#F62D14',
  warning: '#E19720',
  text: '#000000',
  textSecondary: '#374151',
  textMuted: '#6B7280',
  background: '#FFFFFF',
  card: '#FFFBEB',
  surface: '#FEF3C7',
  surfaceSubtle: '#FDE68A',
  border: '#FAD61D',
  borderActive: '#811E09',
  ...LIGHT_SEMANTIC_TOKENS,
  primaryTint: hexToRgba('#F62D14', 0.15),
  textOnPrimary: getContrastTextColor('#F62D14'),
});

export const ORCHID_DARK_COLORS: Readonly<Partial<ThemeColors>> = Object.freeze({
  primary: '#E941FB',
  primaryHover: '#6A26F2',
  accent: '#E941FB',
  focusRing: '#E941FB',
  focusCard: '#1E0F3D',
  error: '#E8114E',
  warning: '#F59E0B',
  text: '#F5F1E6',
  textSecondary: '#D4CEE8',
  textMuted: '#8B82A8',
  background: '#000000',
  card: '#0D0D0D',
  surface: '#171717',
  surfaceSubtle: '#331A84',
  border: '#331A84',
  borderActive: '#E941FB',
  ...DARK_SEMANTIC_TOKENS,
  primaryTint: hexToRgba('#E941FB', 0.15),
  textOnPrimary: getContrastTextColor('#E941FB'),
});

export const ORCHID_LIGHT_COLORS: Readonly<Partial<ThemeColors>> = Object.freeze({
  primary: '#9334C2',
  primaryHover: '#BB55D3',
  accent: '#DB6ED6',
  focusRing: '#9334C2',
  focusCard: '#C1E6EC',
  error: '#E8114E',
  warning: '#D97706',
  text: '#1A0B2E',
  textSecondary: '#4A3E56',
  textMuted: '#766E82',
  background: '#E9EDF0',
  card: '#FFFFFF',
  surface: '#F4F8FA',
  surfaceSubtle: '#C1E6EC',
  border: '#DB6ED6',
  borderActive: '#9334C2',
  ...LIGHT_SEMANTIC_TOKENS,
  primaryTint: hexToRgba('#9334C2', 0.15),
  textOnPrimary: getContrastTextColor('#9334C2'),
});

export const RAINBOW_DARK_COLORS: Readonly<Partial<ThemeColors>> = Object.freeze({
  primary: '#73FEC8',
  primaryHover: '#81DBFF',
  accent: '#73FEC8',
  focusRing: '#73FEC8',
  focusCard: '#132B25',
  error: '#FF575B',
  warning: '#FEA55D',
  text: '#FAFEDD',
  textSecondary: '#81DBFF',
  textMuted: '#64B5D6',
  background: '#000000',
  card: '#0D0D0D',
  surface: '#171717',
  surfaceSubtle: '#1A2936',
  border: '#1E3A4B',
  borderActive: '#73FEC8',
  ...DARK_SEMANTIC_TOKENS,
  primaryTint: hexToRgba('#73FEC8', 0.15),
  textOnPrimary: getContrastTextColor('#73FEC8'),
});

export const RAINBOW_LIGHT_COLORS: Readonly<Partial<ThemeColors>> = Object.freeze({
  primary: '#FB6EFF',
  primaryHover: '#FF575B',
  accent: '#FB6EFF',
  focusRing: '#FB6EFF',
  focusCard: '#EAF8FF',
  error: '#FF575B',
  warning: '#FEA55D',
  text: '#1A202C',
  textSecondary: '#4A5568',
  textMuted: '#718096',
  background: '#FAFEDD',
  card: '#FFFFFF',
  surface: '#F4F9EA',
  surfaceSubtle: '#E2FBEF',
  border: '#81DBFF',
  borderActive: '#FB6EFF',
  ...LIGHT_SEMANTIC_TOKENS,
  primaryTint: hexToRgba('#FB6EFF', 0.15),
  textOnPrimary: getContrastTextColor('#FB6EFF'),
});

export const customTheme = {
  name: 'custom' as const,
  colors: {
    ...oledTheme.colors,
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

export const appThemes = {
  oled: oledTheme,
  light: lightTheme,
  custom: customTheme,
};

StyleSheet.configure({
  settings: {
    initialTheme: 'oled',
    adaptiveThemes: false, // Default to OLED Black for TV
  },
  breakpoints,
  themes: appThemes,
});

export const DEFAULT_OLED_COLORS: Readonly<ThemeColors> = Object.freeze({ ...oledTheme.colors });
export const DEFAULT_LIGHT_COLORS: Readonly<ThemeColors> = Object.freeze({ ...lightTheme.colors });

function withDerivedThemeColors(
  currentColors: ThemeColors,
  colors: Partial<ThemeColors>,
): Partial<ThemeColors> {
  const nextPrimary = colors.primary ?? currentColors.primary;
  return {
    ...colors,
    primaryTint: colors.primaryTint ?? hexToRgba(nextPrimary, 0.15),
    textOnPrimary: colors.textOnPrimary ?? getContrastTextColor(nextPrimary),
  };
}

export function applyThemeColors(themeName: 'oled' | 'light', colors: Partial<ThemeColors>): void {
  const targetTheme = themeName === 'light' ? lightTheme : oledTheme;
  const resolvedColors = withDerivedThemeColors(targetTheme.colors, colors);
  Object.assign(targetTheme.colors, resolvedColors);
  UnistylesRuntime.updateTheme(themeName, (oldTheme) => ({
    ...oldTheme,
    colors: {
      ...oldTheme.colors,
      ...resolvedColors,
    },
  }));
}

export function resetThemeToDefaults(themeName: 'oled' | 'light' | 'custom'): void {
  if (themeName === 'custom') {
    const resetColors: ThemeColors = {
      ...DEFAULT_OLED_COLORS,
      primaryTint: hexToRgba(DEFAULT_OLED_COLORS.primary, 0.15),
      textOnPrimary: getContrastTextColor(DEFAULT_OLED_COLORS.primary),
    };
    Object.assign(customTheme.colors, resetColors);
    UnistylesRuntime.updateTheme('custom', (oldTheme) => ({
      ...oldTheme,
      colors: {
        ...resetColors,
      },
    }));
    return;
  }
  const defaults = themeName === 'light' ? DEFAULT_LIGHT_COLORS : DEFAULT_OLED_COLORS;
  const resetColors: ThemeColors = {
    ...defaults,
    primaryTint: hexToRgba(defaults.primary, 0.15),
    textOnPrimary: getContrastTextColor(defaults.primary),
  };
  const targetTheme = themeName === 'light' ? lightTheme : oledTheme;
  Object.assign(targetTheme.colors, resetColors);
  UnistylesRuntime.updateTheme(themeName, (oldTheme) => ({
    ...oldTheme,
    colors: {
      ...resetColors,
    },
  }));
  if (themeName === 'oled') {
    Object.assign(customTheme.colors, resetColors);
    UnistylesRuntime.updateTheme('custom', (oldTheme) => ({
      ...oldTheme,
      colors: {
        ...resetColors,
      },
    }));
  }
}

export function applyCustomColors(colors: Partial<ThemeColors>): void {
  const resolvedColors = withDerivedThemeColors(customTheme.colors, colors);
  Object.assign(customTheme.colors, resolvedColors);
  UnistylesRuntime.updateTheme('custom', (oldTheme) => ({
    ...oldTheme,
    colors: {
      ...oldTheme.colors,
      ...resolvedColors,
    },
  }));
}

export function applyPikachuTheme(themeName: 'oled' | 'light'): void {
  const baseColors = themeName === 'light' ? PIKACHU_LIGHT_COLORS : PIKACHU_DARK_COLORS;
  applyThemeColors(themeName, baseColors);
  if (themeName === 'oled') {
    applyCustomColors(baseColors);
  }
}

export function applyOrchidTheme(themeName: 'oled' | 'light'): void {
  const baseColors = themeName === 'light' ? ORCHID_LIGHT_COLORS : ORCHID_DARK_COLORS;
  applyThemeColors(themeName, baseColors);
  if (themeName === 'oled') {
    applyCustomColors(baseColors);
  }
}

export function applyRainbowTheme(themeName: 'oled' | 'light'): void {
  const baseColors = themeName === 'light' ? RAINBOW_LIGHT_COLORS : RAINBOW_DARK_COLORS;
  applyThemeColors(themeName, baseColors);
  if (themeName === 'oled') {
    applyCustomColors(baseColors);
  }
}

type AppThemes = typeof appThemes;
type AppBreakpoints = typeof breakpoints;

/* eslint-disable @typescript-eslint/no-empty-object-type */
declare module 'react-native-unistyles' {
  export interface UnistylesThemes extends AppThemes {}
  export interface UnistylesBreakpoints extends AppBreakpoints {}
}

