import React, { useRef, useState } from 'react';
import { View, Text } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useRouter, usePathname } from 'expo-router';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import {
  House,
  MagnifyingGlass,
  Heart,
  ClockCounterClockwise,
  Gear,
  IconProps,
} from 'phosphor-react-native';
import { SpatialNavigationFocusableView } from 'react-tv-space-navigation';

interface SidebarItem {
  key: string;
  label: string;
  route: string;
  icon: React.ComponentType<IconProps>;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { key: 'home', label: 'Home', route: '/', icon: House },
  { key: 'search', label: 'Cerca', route: '/search', icon: MagnifyingGlass },
  { key: 'favorites', label: 'Preferiti', route: '/favorites', icon: Heart },
  { key: 'history', label: 'Cronologia', route: '/history', icon: ClockCounterClockwise },
  { key: 'settings', label: 'Impostazioni', route: '/settings', icon: Gear },
];

const COLLAPSED_WIDTH = 76;
const EXPANDED_WIDTH = 260;

export const TVSidebar: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { theme } = useUnistyles();

  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const blurTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const isExpanded = focusedIndex !== null;

  const widthAnim = useSharedValue(COLLAPSED_WIDTH);
  const opacityAnim = useSharedValue(0);

  React.useEffect(() => {
    widthAnim.value = withTiming(isExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH, {
      duration: 220,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
    opacityAnim.value = withTiming(isExpanded ? 1 : 0, {
      duration: 200,
    });
  }, [isExpanded, widthAnim, opacityAnim]);

  const handleItemFocus = (index: number) => {
    if (blurTimeoutRef.current) {
      clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
    setFocusedIndex(index);
  };

  const handleItemBlur = (index: number) => {
    blurTimeoutRef.current = setTimeout(() => {
      setFocusedIndex((prev) => (prev === index ? null : prev));
    }, 70);
  };

  const handleItemSelect = (route: string) => {
    const isCurrent =
      route === '/'
        ? pathname === '/' || pathname === '/index' || pathname === ''
        : pathname.startsWith(route);
    if (!isCurrent) {
      router.replace(route as any);
    }
  };

  const sidebarAnimatedStyle = useAnimatedStyle(() => ({
    width: widthAnim.value,
  }));

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacityAnim.value,
  }));

  const labelAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacityAnim.value,
  }));

  return (
    <>
      {/* Dimmed backdrop when sidebar expands */}
      <Animated.View
        pointerEvents={isExpanded ? 'auto' : 'none'}
        style={[styles.backdrop, backdropAnimatedStyle]}
      />

      {/* Collapsible Sidebar Container */}
      <Animated.View style={[styles.container, sidebarAnimatedStyle]}>
        {/* Brand Header */}
        <View style={styles.brandRow}>
          <View style={styles.brandDot} />
          <Animated.View style={[styles.brandTextContainer, labelAnimatedStyle]}>
            <Text numberOfLines={1} style={styles.brandTitle}>
              KURO<Text style={styles.brandAccent}>TV</Text>
            </Text>
          </Animated.View>
        </View>

        {/* Navigation Items */}
        <View style={styles.itemsList}>
          {SIDEBAR_ITEMS.map((item, index) => {
            const isRouteActive =
              item.route === '/'
                ? pathname === '/' || pathname === '/index' || pathname === ''
                : pathname.startsWith(item.route);

            return (
              <SpatialNavigationFocusableView
                key={item.key}
                onFocus={() => handleItemFocus(index)}
                onBlur={() => handleItemBlur(index)}
                onSelect={() => handleItemSelect(item.route)}
                viewProps={{
                  onStartShouldSetResponder: () => true,
                  onResponderRelease: () => handleItemSelect(item.route),
                }}
              >
                {({ isFocused }) => {
                  const Icon = item.icon;
                  // Phosphor icon transitions from regular to fill on D-Pad focus
                  const iconWeight = isFocused ? 'fill' : 'regular';
                  const iconColor = isFocused
                    ? '#FFFFFF'
                    : isRouteActive
                    ? theme.colors.primary
                    : theme.colors.textSecondary;

                  return (
                    <View
                      style={[
                        styles.navItem,
                        isRouteActive && styles.navItemRouteActive,
                        isFocused && styles.navItemFocused,
                      ]}
                    >
                      {/* Active Left Indicator Bar */}
                      {isRouteActive && <View style={styles.activeBar} />}

                      <View style={styles.iconContainer}>
                        <Icon size={24} weight={iconWeight} color={iconColor} />
                      </View>

                      <Animated.View style={[styles.labelContainer, labelAnimatedStyle]}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.navLabel,
                            (isFocused || isRouteActive) && styles.navLabelActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Animated.View>
                    </View>
                  );
                }}
              </SpatialNavigationFocusableView>
            );
          })}
        </View>
      </Animated.View>
    </>
  );
};

const styles = StyleSheet.create((theme) => ({
  backdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: theme.name === 'light' ? 'rgba(0, 0, 0, 0.45)' : 'rgba(0, 0, 0, 0.7)',
    zIndex: 90,
  },
  container: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: theme.name === 'light' ? '#F7F7F7' : '#0A0A0A',
    borderRightWidth: 1,
    borderRightColor: theme.colors.border,
    zIndex: 100,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.lg,
    overflow: 'hidden',
  },
  brandRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 26,
    marginBottom: theme.spacing.xxl,
  },
  brandDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: theme.colors.primary,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 6,
  },
  brandTextContainer: {
    marginLeft: 18,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    letterSpacing: 2,
    color: theme.colors.text,
  },
  brandAccent: {
    color: theme.colors.primary,
  },
  itemsList: {
    gap: theme.spacing.md,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingLeft: 22,
    marginHorizontal: 8,
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  navItemRouteActive: {
    backgroundColor: theme.name === 'light' ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.05)',
  },
  navItemFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
    shadowColor: theme.colors.focusRing,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  activeBar: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 3,
    borderRadius: 2,
    backgroundColor: theme.colors.primary,
  },
  iconContainer: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelContainer: {
    marginLeft: 18,
  },
  navLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
  },
  navLabelActive: {
    color: theme.colors.text,
    fontWeight: 'bold',
  },
}));
