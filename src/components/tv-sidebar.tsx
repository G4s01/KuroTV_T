import React, { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import { View, Text, Pressable, Platform, DeviceEventEmitter } from 'react-native';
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
  CalendarBlank,
  Heart,
  ClockCounterClockwise,
  Gear,
  SignOut,
  SignIn,
  IconProps,
} from 'phosphor-react-native';
import {
  SpatialNavigationFocusableView,
  SpatialNavigationScrollView,
  SpatialNavigationView,
  SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';
import {
  AppStorage,
  MalAuthService,
  SyncManager,
  addMalDataListener,
  usePointerDevice,
  extractPointerButton,
  hasExceededDragThreshold,
  isMousePointerEvent,
  isPrimaryMouseClick,
  useMouseWheelScroll,
  type ScrollableNodeHandle,
  type SyncStatus,
} from '@/services';
import { MalIcon } from './theme-icons';

interface SidebarItem {
  key: string;
  label: string;
  route: string;
  icon: React.ComponentType<IconProps>;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { key: 'home', label: 'Home', route: '/', icon: House },
  { key: 'search', label: 'Cerca', route: '/search', icon: MagnifyingGlass },
  { key: 'schedule', label: 'Palinsesto', route: '/schedule', icon: CalendarBlank },
  { key: 'favorites', label: 'Preferiti', route: '/favorites', icon: Heart },
  { key: 'history', label: 'Cronologia', route: '/history', icon: ClockCounterClockwise },
  { key: 'settings', label: 'Impostazioni', route: '/settings', icon: Gear },
  { key: 'exit', label: 'Esci', route: '#exit', icon: SignOut },
];

const PROFILE_INDEX = -1;
const COLLAPSED_WIDTH = 72;
const EXPANDED_WIDTH = 216;

export interface TVSidebarProps {
  onExitPress?: () => void;
  onProfilePress?: () => void;
}

export const TVSidebar: React.FC<TVSidebarProps> = ({
  onExitPress,
  onProfilePress,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const { deviceType, deviceTypeRef, setDeviceType } = usePointerDevice();
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isPointerHovering, setIsPointerHovering] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    SyncManager.getStatus(),
  );
  const [isMalConnected, setIsMalConnected] = useState<boolean>(() =>
    MalAuthService.isConnected(),
  );
  const blurTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const focusTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const itemRefs = useRef<(SpatialNavigationNodeRef | null)[]>([]);
  const profileRef = useRef<SpatialNavigationNodeRef | null>(null);
  const itemsScrollRef = useRef<ScrollableNodeHandle | null>(null);
  const itemsViewportRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number; button: number } | null>(null);

  const {
    onPointerEnter: onItemsScrollPointerEnter,
    onPointerLeave: onItemsScrollPointerLeave,
  } = useMouseWheelScroll({
    horizontal: false,
    scrollViewRef: itemsScrollRef,
    viewportRef: itemsViewportRef,
  });

  const isExpanded =
    focusedIndex !== null ||
    ((isPointerHovering || hoveredIndex !== null) && deviceType === 'remotePointer');

  useEffect(() => {
    const refreshMal = () => {
      setIsMalConnected(MalAuthService.isConnected());
    };
    const unsubSync = SyncManager.addSyncListener(setSyncStatus);
    const unsubMalAuth = MalAuthService.addAuthListener((status) => {
      setIsMalConnected(status.isConnected);
    });
    const unsubMalData = addMalDataListener(refreshMal);
    const unsubStorage = AppStorage.addStorageListener(refreshMal);
    return () => {
      unsubSync();
      unsubMalAuth();
      unsubMalData();
      unsubStorage();
    };
  }, []);

  const sidebarItems = useMemo(() => {
    if (!isMalConnected) return SIDEBAR_ITEMS;
    const favIdx = SIDEBAR_ITEMS.findIndex((item) => item.key === 'favorites');
    const insertAt = favIdx >= 0 ? favIdx + 1 : 4;
    return [
      ...SIDEBAR_ITEMS.slice(0, insertAt),
      { key: 'mal', label: 'MyAnimeList', route: '/mal', icon: MalIcon },
      ...SIDEBAR_ITEMS.slice(insertAt),
    ];
  }, [isMalConnected]);

  useEffect(() => {
    itemRefs.current.length = sidebarItems.length;
  }, [sidebarItems.length]);

  const cleanPath = (pathname || '').replace(/\/$/, '') || '/';
  const currentActiveIndex = sidebarItems.findIndex((item) => {
    if (item.route === '/') {
      return cleanPath === '/' || cleanPath === '/index';
    }
    return cleanPath === item.route || cleanPath.startsWith(item.route + '/');
  });
  const activeIndex = currentActiveIndex >= 0 ? currentActiveIndex : 0;

  const widthAnim = useSharedValue(COLLAPSED_WIDTH);
  const opacityAnim = useSharedValue(0);

  useEffect(() => {
    widthAnim.value = withTiming(isExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH, {
      duration: 220,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
    opacityAnim.value = withTiming(isExpanded ? 1 : 0, {
      duration: 200,
    });
  }, [isExpanded, widthAnim, opacityAnim]);

  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current);
      }
      if (focusTimeoutRef.current) {
        clearTimeout(focusTimeoutRef.current);
      }
    };
  }, []);

  const handleItemFocus = (index: number) => {
    if (blurTimeoutRef.current) {
      clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
    if (focusedIndex === null && index !== activeIndex) {
      if (deviceTypeRef.current === 'remoteKeys') {
        // Returned from content section to sidebar: redirect focus to active route
        setTimeout(() => {
          itemRefs.current[activeIndex]?.focus();
        }, 0);
        return;
      }
    }
    if (focusedIndex === null) {
      if (focusTimeoutRef.current) {
        clearTimeout(focusTimeoutRef.current);
      }
      focusTimeoutRef.current = setTimeout(() => {
        setFocusedIndex(index);
        focusTimeoutRef.current = null;
      }, 70);
    } else {
      setFocusedIndex(index);
    }
  };

  const handleItemBlur = (index: number) => {
    if (focusTimeoutRef.current) {
      clearTimeout(focusTimeoutRef.current);
      focusTimeoutRef.current = null;
    }
    blurTimeoutRef.current = setTimeout(() => {
      setFocusedIndex((prev) => (prev === index ? null : prev));
      blurTimeoutRef.current = null;
    }, 70);
  };

  const handleProfileSelect = () => {
    setIsPointerHovering(false);
    setHoveredIndex(null);
    setFocusedIndex(null);
    if (onProfilePress) {
      onProfilePress();
      return;
    }
    if (cleanPath !== '/settings/sync') {
      router.push('/settings/sync' as any);
    }
  };

  const handleItemSelect = (route: string) => {
    setIsPointerHovering(false);
    setHoveredIndex(null);
    if (route === '#exit' || route === 'exit') {
      setFocusedIndex(null);
      onExitPress?.();
      return;
    }
    const isCurrent =
      route === '/'
        ? cleanPath === '/' || cleanPath === '/index'
        : cleanPath === route || cleanPath.startsWith(route + '/');
    if (!isCurrent) {
      router.replace(route as any);
    } else {
      setFocusedIndex(null);
      if (deviceTypeRef.current !== 'remotePointer') {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.dispatchEvent(
            new KeyboardEvent('keydown', { code: 'ArrowRight', key: 'ArrowRight' })
          );
        } else if (typeof DeviceEventEmitter.emit === 'function') {
          DeviceEventEmitter.emit('onHWKeyEvent', { eventType: 'right', eventKeyAction: 0 });
          DeviceEventEmitter.emit('onHWKeyEvent', { eventType: 'right', eventKeyAction: 1 });
        }
      }
    }
  };

  const handleItemPointerEnter = useCallback(
    (itemIndex: number, event: any) => {
      if (!isMousePointerEvent(event)) return;
      if (deviceTypeRef.current !== 'remotePointer') {
        setDeviceType('remotePointer');
      }
      setIsPointerHovering(true);
      setHoveredIndex(itemIndex);
    },
    [deviceTypeRef, setDeviceType],
  );

  const handleItemPointerLeave = useCallback((itemIndex: number, event: any) => {
    if (!isMousePointerEvent(event)) return;
    setHoveredIndex((prev) => (prev === itemIndex ? null : prev));
  }, []);

  const handleItemPointerDown = useCallback(
    (event: any) => {
      if (deviceTypeRef.current !== 'remotePointer' && isMousePointerEvent(event)) {
        setDeviceType('remotePointer');
      }
      pointerDownRef.current = {
        x: Number(event?.nativeEvent?.pageX ?? event?.nativeEvent?.locationX ?? 0),
        y: Number(event?.nativeEvent?.pageY ?? event?.nativeEvent?.locationY ?? 0),
        button: extractPointerButton(event),
      };
    },
    [deviceTypeRef, setDeviceType],
  );

  const handleItemPointerCancel = useCallback(() => {
    pointerDownRef.current = null;
  }, []);

  const handleItemResponderRelease = useCallback((onActivate: () => void) => {
    if (pointerDownRef.current === null) {
      onActivate();
    } else {
      setTimeout(() => {
        pointerDownRef.current = null;
      }, 0);
    }
  }, []);

  const handleItemClick = useCallback(
    (onActivate: () => void, event: any) => {
      const down = pointerDownRef.current;
      pointerDownRef.current = null;
      const endX = Number(event?.nativeEvent?.pageX ?? event?.nativeEvent?.locationX ?? 0);
      const endY = Number(event?.nativeEvent?.pageY ?? event?.nativeEvent?.locationY ?? 0);
      if (down && hasExceededDragThreshold(down.x, down.y, endX, endY)) {
        return;
      }
      if (!isPrimaryMouseClick(event)) return;
      event?.stopPropagation?.();
      if (deviceTypeRef.current !== 'remotePointer' && isMousePointerEvent(event)) {
        setDeviceType('remotePointer');
      }
      onActivate();
    },
    [deviceTypeRef, setDeviceType],
  );

  const sidebarAnimatedStyle = useAnimatedStyle(() => ({
    width: widthAnim.value,
  }));

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacityAnim.value,
  }));

  const labelAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacityAnim.value,
  }));

  const activeProfileName = syncStatus.profileName?.trim();
  const profileInitial = activeProfileName
    ? activeProfileName.charAt(0).toUpperCase()
    : null;
  const isConnected = syncStatus.isConnected;
  const hasProfile = Boolean(isConnected && (profileInitial || syncStatus.profileId));
  const displayInitial = profileInitial || 'P';
  const profileTitleLabel = hasProfile
    ? activeProfileName || 'Profilo'
    : 'KuroSync';
  const profileStatusLabel = !isConnected
    ? 'Accedi / Collega'
    : syncStatus.isSyncing
      ? 'Sincronia...'
      : syncStatus.pendingCount > 0
        ? `${syncStatus.pendingCount} In attesa`
        : 'Cambia profilo';
  const statusDotColor = syncStatus.isSyncing
    ? theme.colors.primary
    : syncStatus.pendingCount > 0
      ? theme.colors.warning
      : theme.colors.success;

  return (
    <>
      {/* Dimmed backdrop when sidebar expands */}
      <Animated.View
        pointerEvents={isExpanded ? 'auto' : 'none'}
        style={[styles.backdrop, backdropAnimatedStyle]}
      >
        <Pressable
          style={styles.backdropPressTarget}
          onPress={() => {
            setIsPointerHovering(false);
            setHoveredIndex(null);
            setFocusedIndex(null);
          }}
        />
      </Animated.View>

      {/* Collapsible Sidebar Container */}
      <Animated.View
        style={[styles.container, sidebarAnimatedStyle]}
        onPointerEnter={(event: any) => {
          if (!isMousePointerEvent(event)) return;
          if (deviceTypeRef.current !== 'remotePointer') {
            setDeviceType('remotePointer');
          }
          setIsPointerHovering(true);
        }}
        onPointerLeave={(event: any) => {
          if (!isMousePointerEvent(event)) return;
          setIsPointerHovering(false);
          setHoveredIndex(null);
          if (deviceTypeRef.current === 'remotePointer') {
            setFocusedIndex(null);
          }
        }}
      >
        <SpatialNavigationView direction="vertical" style={styles.sidebarSpatialRoot}>
          {/* Top Section: Interactive Profile Selector (mirrors mobile TabletNavigationRail) */}
          <View style={styles.profileSection}>
            <SpatialNavigationFocusableView
              ref={profileRef}
              onFocus={() => handleItemFocus(PROFILE_INDEX)}
              onBlur={() => handleItemBlur(PROFILE_INDEX)}
              onSelect={handleProfileSelect}
              viewProps={{
                onStartShouldSetResponder: () => true,
                onResponderTerminate: handleItemPointerCancel,
                onResponderRelease: () => handleItemResponderRelease(handleProfileSelect),
                onPointerEnter: (event: any) => handleItemPointerEnter(PROFILE_INDEX, event),
                onPointerLeave: (event: any) => handleItemPointerLeave(PROFILE_INDEX, event),
                onPointerDown: handleItemPointerDown,
                onPointerCancel: handleItemPointerCancel,
                onClick: (event: any) => handleItemClick(handleProfileSelect, event),
                accessibilityLabel: hasProfile
                  ? `PROFILO: ${activeProfileName || 'PRINCIPALE'}`
                  : 'ACCEDI / COLLEGA KUROSYNC',
              }}
            >
              {({ isFocused }) => {
                const isProfileFocused =
                  isFocused && isExpanded && focusedIndex === PROFILE_INDEX;
                const isPointerProfileHovered =
                  deviceType === 'remotePointer' && hoveredIndex === PROFILE_INDEX;
                const isProfileHighlighted = isProfileFocused || isPointerProfileHovered;

                return (
                  <View
                    style={[
                      styles.profileItem,
                      isProfileFocused && styles.navItemFocused,
                      isPointerProfileHovered && styles.navItemFocused,
                    ]}
                  >
                    <View
                      style={[
                        styles.profileAvatar,
                        hasProfile && styles.profileAvatarConnected,
                        isProfileHighlighted && styles.profileAvatarFocused,
                      ]}
                    >
                      {hasProfile ? (
                        <Text style={styles.profileInitial} numberOfLines={1}>
                          {displayInitial}
                        </Text>
                      ) : (
                        <SignIn
                          size={18}
                          weight={isProfileHighlighted ? 'fill' : 'regular'}
                          color={
                            isProfileHighlighted
                              ? theme.colors.text
                              : theme.colors.textSecondary
                          }
                        />
                      )}
                      {isConnected ? (
                        <View
                          style={[
                            styles.profileStatusDot,
                            { backgroundColor: statusDotColor },
                          ]}
                        />
                      ) : null}
                    </View>

                    <Animated.View style={[styles.profileLabelContainer, labelAnimatedStyle]}>
                      <Text numberOfLines={1} style={styles.profileName}>
                        {profileTitleLabel}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.profileStatusText,
                          isConnected && styles.profileStatusTextConnected,
                          syncStatus.isSyncing && styles.profileStatusTextSyncing,
                        ]}
                      >
                        {profileStatusLabel}
                      </Text>
                    </Animated.View>
                  </View>
                );
              }}
            </SpatialNavigationFocusableView>
          </View>

          <View style={styles.profileDivider} />

          {/* Navigation Items */}
          <View
            ref={itemsViewportRef}
            style={styles.itemsScroll}
            onPointerEnter={onItemsScrollPointerEnter}
            onPointerLeave={onItemsScrollPointerLeave}
          >
            <SpatialNavigationScrollView
              ref={itemsScrollRef as any}
              style={styles.itemsScroll}
              offsetFromStart={40}
              contentContainerStyle={styles.itemsScrollContent}
            >
              <View key={isMalConnected ? 'sidebar-items-mal' : 'sidebar-items-base'}>
                <SpatialNavigationView direction="vertical" style={styles.itemsList}>
                {sidebarItems.map((item, index) => {
                  const isRouteActive = index === activeIndex;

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
                        onResponderTerminate: handleItemPointerCancel,
                        onResponderRelease: () =>
                          handleItemResponderRelease(() => handleItemSelect(item.route)),
                        onPointerEnter: (event: any) => handleItemPointerEnter(index, event),
                        onPointerLeave: (event: any) => handleItemPointerLeave(index, event),
                        onPointerDown: handleItemPointerDown,
                        onPointerCancel: handleItemPointerCancel,
                        onClick: (event: any) =>
                          handleItemClick(() => handleItemSelect(item.route), event),
                      }}
                    >
                    {({ isFocused }) => {
                      const Icon = item.icon;
                      const isItemFocused = isFocused && isExpanded && index === focusedIndex;
                      const isPointerItemHovered =
                        deviceType === 'remotePointer' && hoveredIndex === index;
                      const isItemHighlighted = isItemFocused || isPointerItemHovered;
                      // Phosphor icon transitions from regular to fill on D-Pad focus
                      const iconWeight = isItemHighlighted ? 'fill' : 'regular';
                      const iconColor = isItemHighlighted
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
                            isPointerItemHovered && styles.navItemFocused,
                          ]}
                        >
                          {/* Active Left Indicator Bar */}
                          {isRouteActive && <View style={styles.activeBar} />}

                          <View style={styles.iconContainer}>
                            {item.key === 'mal' ? (
                              <View style={styles.malIconWrapper}>
                                <Icon size={20} weight={iconWeight} color={iconColor} />
                                <View style={styles.malStatusDot} />
                              </View>
                            ) : (
                              <Icon size={20} weight={iconWeight} color={iconColor} />
                            )}
                          </View>

                          <Animated.View style={[styles.labelContainer, labelAnimatedStyle]}>
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.navLabel,
                                (isItemHighlighted || isRouteActive) && styles.navLabelActive,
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
              </View>
            </SpatialNavigationScrollView>
          </View>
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
  backdropPressTarget: {
    flex: 1,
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
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    overflow: 'hidden',
  },
  sidebarSpatialRoot: {
    flex: 1,
  },
  profileSection: {
    paddingBottom: theme.spacing.sm,
  },
  profileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingLeft: 9,
    marginHorizontal: 8,
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  profileAvatar: {
    width: 34,
    height: 34,
    borderRadius: theme.radius.full,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  profileAvatarConnected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryTint,
  },
  profileAvatarFocused: {
    borderColor: theme.colors.focusRing,
  },
  profileInitial: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 15,
    fontWeight: 'bold',
    color: theme.colors.primary,
    textTransform: 'uppercase',
  },
  profileStatusDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: theme.radius.full,
    borderWidth: 2,
    borderColor: theme.colors.background,
  },
  profileLabelContainer: {
    flex: 1,
    marginLeft: 11,
    paddingRight: 8,
    justifyContent: 'center',
    gap: 1,
  },
  profileName: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 12,
    fontWeight: 'bold',
    color: theme.colors.text,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  profileStatusText: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 9.5,
    fontWeight: '600',
    color: theme.colors.textMuted,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  profileStatusTextConnected: {
    color: theme.colors.success,
  },
  profileStatusTextSyncing: {
    color: theme.colors.primary,
  },
  profileDivider: {
    height: 1,
    marginHorizontal: 14,
    marginBottom: theme.spacing.sm,
    backgroundColor: theme.colors.borderSubtle,
  },
  itemsScroll: {
    flex: 1,
  },
  itemsScrollContent: {
    paddingVertical: 4,
  },
  itemsList: {
    gap: 4,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    paddingLeft: 20,
    marginHorizontal: 8,
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  navItemRouteActive: {
    backgroundColor: theme.colors.surfaceGlassElevated,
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
    top: 8,
    bottom: 8,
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
  malIconWrapper: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  malStatusDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 8,
    height: 8,
    borderRadius: theme.radius.full,
    borderWidth: 1.5,
    borderColor: theme.colors.background,
    backgroundColor: theme.colors.success,
  },
  labelContainer: {
    flex: 1,
    marginLeft: 12,
    paddingRight: 8,
  },
  navLabel: {
    fontFamily: theme.typography.fontFamily,
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  navLabelActive: {
    color: theme.colors.text,
    fontWeight: 'bold',
  },
}));
