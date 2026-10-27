import React, { useRef, useState } from 'react';
import { View, Text, Platform, DeviceEventEmitter } from 'react-native';
import { Image } from 'expo-image';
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
import {
  SpatialNavigationFocusableView,
  SpatialNavigationView,
  SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';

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
  const itemRefs = useRef<(SpatialNavigationNodeRef | null)[]>([]);

  const isExpanded = focusedIndex !== null;

  const currentActiveIndex = SIDEBAR_ITEMS.findIndex((item) =>
    item.route === '/'
      ? pathname === '/' || pathname === '/index' || pathname === ''
      : pathname.startsWith(item.route)
  );
  const activeIndex = currentActiveIndex >= 0 ? currentActiveIndex : 0;

  const widthAnim = useSharedValue(COLLAPSED_WIDTH);
  const opacityAnim = useSharedValue(0);
  const brandHeightAnim = useSharedValue(52);

  React.useEffect(() => {
    widthAnim.value = withTiming(isExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH, {
      duration: 220,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
    opacityAnim.value = withTiming(isExpanded ? 1 : 0, {
      duration: 200,
    });
    brandHeightAnim.value = withTiming(isExpanded ? 138 : 52, {
      duration: 220,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
  }, [isExpanded, widthAnim, opacityAnim, brandHeightAnim]);

  React.useEffect(() => {
    return () => {
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current);
      }
    };
  }, []);

  const handleItemFocus = (index: number) => {
    if (blurTimeoutRef.current) {
      clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
    if (focusedIndex === null && index !== activeIndex) {
      // Returned from content section to sidebar: redirect focus to active route
      const target = itemRefs.current[activeIndex];
      if (target && typeof target.focus === 'function') {
        itemRefs.current[activeIndex]?.focus();
        return;
      }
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
    } else {
      setFocusedIndex(null);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.dispatchEvent(
          new KeyboardEvent('keydown', { code: 'ArrowRight', key: 'ArrowRight' })
        );
      } else if (typeof DeviceEventEmitter.emit === 'function') {
        DeviceEventEmitter.emit('onHWKeyEvent', { eventType: 'right', eventKeyAction: 0 });
        DeviceEventEmitter.emit('onHWKeyEvent', { eventType: 'right', eventKeyAction: 1 });
      }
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

  const brandAnimatedStyle = useAnimatedStyle(() => ({
    height: brandHeightAnim.value,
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
        {/* Brand Header: tv-banner logo wrapped and proportioned to buttons below */}
        <Animated.View style={[styles.brandWrapper, brandAnimatedStyle]}>
          <Image
            source={require('../../assets/images/tv-banner.png')}
            style={styles.brandBanner}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
        </Animated.View>

        {/* Navigation Items */}
        <SpatialNavigationView direction="vertical" style={styles.itemsList}>
          {SIDEBAR_ITEMS.map((item, index) => {
            const isRouteActive =
              item.route === '/'
                ? pathname === '/' || pathname === '/index' || pathname === ''
                : pathname.startsWith(item.route);

            return (
              <SpatialNavigationFocusableView
                key={item.key}
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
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
                  const isItemFocused = isFocused && isExpanded;
                  // Phosphor icon transitions from regular to fill on D-Pad focus
                  const iconWeight = isItemFocused ? 'fill' : 'regular';
                  const iconColor = isItemFocused
                    ? theme.colors.text
                    : isRouteActive
                    ? theme.colors.primary
                    : theme.colors.textSecondary;

                  return (
                    <View
                      style={[
                        styles.navItem,
                        isRouteActive && isExpanded && styles.navItemRouteActive,
                        isItemFocused && styles.navItemFocused,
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
                            (isItemFocused || isRouteActive) && styles.navLabelActive,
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
        </SpatialNavigationView>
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
    backgroundColor: theme.colors.overlay,
    zIndex: 90,
  },
  container: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: theme.colors.background,
    borderRightWidth: 1,
    borderRightColor: theme.colors.border,
    zIndex: 100,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.lg,
    overflow: 'hidden',
  },
  brandRow: {
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginBottom: theme.spacing.xl,
  },
  brandWrapper: {
    marginHorizontal: 8,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.xl,
    backgroundColor: '#000000',
  },
  brandBanner: {
    width: '100%',
    height: '100%',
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
    backgroundColor: theme.colors.surfaceSubtle,
  },
  navItemFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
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
    marginLeft: -10,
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
    textTransform: 'uppercase',
  },
  navLabelActive: {
    color: theme.colors.text,
    fontWeight: 'bold',
  },
}));
