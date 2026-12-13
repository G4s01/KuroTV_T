import React, { createContext, useContext, useEffect, useMemo } from 'react';
import {
  View,
  StyleProp,
  ViewStyle,
  DimensionValue,
  ViewProps,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
  Easing,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

export interface SkeletonContextValue {
  pulseAnim: SharedValue<number>;
  isReducedMotion: boolean;
}

export const SkeletonContext = createContext<SkeletonContextValue | null>(null);

export interface SkeletonProviderProps {
  children: React.ReactNode;
  minOpacity?: number;
  maxOpacity?: number;
  duration?: number;
}

const staticFallbackAnim = { value: 0.5 } as unknown as SharedValue<number>;

const SkeletonProviderRoot: React.FC<SkeletonProviderProps> = ({
  children,
  minOpacity = 0.35,
  maxOpacity = 0.85,
  duration = 850,
}) => {
  const isReducedMotion = useReducedMotion();
  const pulseAnim = useSharedValue(isReducedMotion ? 0.5 : minOpacity);

  useEffect(() => {
    if (isReducedMotion) {
      cancelAnimation(pulseAnim);
      pulseAnim.value = 0.5;
      return;
    }

    pulseAnim.value = withRepeat(
      withTiming(maxOpacity, {
        duration,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true
    );

    return () => {
      cancelAnimation(pulseAnim);
    };
  }, [isReducedMotion, minOpacity, maxOpacity, duration, pulseAnim]);

  const contextValue = useMemo<SkeletonContextValue>(
    () => ({ pulseAnim, isReducedMotion }),
    [pulseAnim, isReducedMotion]
  );

  return (
    <SkeletonContext.Provider value={contextValue}>
      {children}
    </SkeletonContext.Provider>
  );
};

/**
 * SkeletonProvider coordinates a single Reanimated opacity animation worklet on the UI thread,
 * sharing it across all nested SkeletonBox, SkeletonText, and SkeletonCard instances.
 * If nested inside an existing SkeletonProvider, it cleanly reuses the parent's worklet
 * to prevent duplicate concurrent animation loops.
 */
export const SkeletonProvider: React.FC<SkeletonProviderProps> = ({
  children,
  minOpacity,
  maxOpacity,
  duration,
}) => {
  const parentContext = useContext(SkeletonContext);
  if (parentContext) {
    return <>{children}</>;
  }

  return (
    <SkeletonProviderRoot
      minOpacity={minOpacity}
      maxOpacity={maxOpacity}
      duration={duration}
    >
      {children}
    </SkeletonProviderRoot>
  );
};

export const useSkeletonPulse = (): SkeletonContextValue => {
  const context = useContext(SkeletonContext);
  const isReducedMotion = useReducedMotion();

  if (context) {
    return context;
  }

  // Graceful standalone fallback when used outside SkeletonProvider (zero native allocation)
  return {
    pulseAnim: staticFallbackAnim,
    isReducedMotion,
  };
};

export interface SkeletonBoxProps extends ViewProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  backgroundColor?: string;
}

/**
 * SkeletonBox is a non-interactive, hardware-composited placeholder block that
 * animates solely View.setAlpha (RenderThread compositing) with zero GPU fill-rate sweeps.
 */
export const SkeletonBox: React.FC<SkeletonBoxProps> = ({
  width,
  height,
  borderRadius,
  style,
  backgroundColor,
  ...props
}) => {
  const { theme } = useUnistyles();
  const { pulseAnim, isReducedMotion } = useSkeletonPulse();

  const animStyle = useAnimatedStyle(() => ({
    opacity: isReducedMotion ? 0.5 : pulseAnim.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.skeletonBox,
        {
          backgroundColor: backgroundColor || theme.colors.card,
          borderRadius: borderRadius ?? theme.radius.sm,
          ...(width !== undefined ? { width } : {}),
          ...(height !== undefined ? { height } : {}),
        },
        animStyle,
        style,
      ]}
      {...props}
    />
  );
};

export interface SkeletonTextProps {
  lines?: number;
  height?: number;
  gap?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  lineStyle?: StyleProp<ViewStyle>;
  lastLineWidth?: DimensionValue;
}

export const SkeletonText: React.FC<SkeletonTextProps> = ({
  lines = 1,
  height = 14,
  gap = 8,
  borderRadius = 4,
  style,
  lineStyle,
  lastLineWidth = '60%',
}) => {
  if (lines === 1) {
    return (
      <SkeletonBox
        height={height}
        borderRadius={borderRadius}
        style={[style, lineStyle]}
      />
    );
  }

  return (
    <View style={[{ gap }, style]} pointerEvents="none">
      {Array.from({ length: lines }).map((_, index) => {
        const isLast = index === lines - 1;
        return (
          <SkeletonBox
            key={index}
            height={height}
            borderRadius={borderRadius}
            style={[
              isLast ? { width: lastLineWidth } : { width: '100%' },
              lineStyle,
            ]}
          />
        );
      })}
    </View>
  );
};

export interface SkeletonCardProps {
  width: number;
  height: number;
  borderRadius?: number;
  aspectRatio?: number;
  style?: StyleProp<ViewStyle>;
  showBadge?: boolean;
  showTitle?: boolean;
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({
  width,
  height,
  borderRadius,
  aspectRatio,
  style,
  showBadge = true,
  showTitle = true,
}) => {
  const { theme } = useUnistyles();
  const radius = borderRadius ?? theme.radius.md;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.skeletonCardContainer,
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: theme.colors.card,
        },
        aspectRatio ? { aspectRatio } : null,
        style,
      ]}
    >
      <SkeletonBox
        width="100%"
        height="100%"
        borderRadius={radius}
        style={styles.skeletonCardBase}
      />
      {showBadge && (
        <View style={styles.skeletonCardBadgeSlot}>
          <SkeletonBox
            width={44}
            height={18}
            borderRadius={4}
            backgroundColor={theme.colors.surfaceSubtle}
          />
        </View>
      )}
      {showTitle && (
        <View style={styles.skeletonCardTitleSlot}>
          <SkeletonBox
            width="80%"
            height={14}
            borderRadius={4}
            backgroundColor={theme.colors.surfaceSubtle}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  skeletonBox: {
    backgroundColor: theme.colors.card,
    overflow: 'hidden',
  },
  skeletonCardContainer: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: theme.colors.card,
  },
  skeletonCardBase: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  skeletonCardBadgeSlot: {
    position: 'absolute',
    top: 8,
    left: 8,
    zIndex: 2,
  },
  skeletonCardTitleSlot: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    zIndex: 2,
  },
}));
