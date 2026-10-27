import React, { useRef, useEffect } from 'react';
import { StyleProp, ViewStyle, StyleSheet as RNStyleSheet } from 'react-native';
import {
  SpatialNavigationFocusableView,
  DefaultFocus,
  SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

export interface TVFocusableProps {
  onSelect?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  additionalOffset?: number;
  children: React.ReactNode | ((props: { isFocused: boolean }) => React.ReactNode);
}

export const TVFocusable: React.FC<TVFocusableProps> = ({
  onSelect,
  onFocus,
  onBlur,
  autoFocus = false,
  style,
  focusedStyle,
  additionalOffset,
  children,
}) => {
  const nodeRef = useRef<SpatialNavigationNodeRef | null>(null);

  useEffect(() => {
    if (autoFocus) {
      // Force grab focus imperatively on mount when autoFocus is true.
      // This overcomes DefaultFocus being ignored by react-tv-space-navigation
      // when another node (such as TVSidebar HOME) was tentatively focused
      // during initial layout / loading state or container key changes.
      const timer = setTimeout(() => {
        nodeRef.current?.focus();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [autoFocus]);
  const flattened = RNStyleSheet.flatten(style) as ViewStyle | undefined;
  const spatialStyle: ViewStyle = flattened
    ? {
        ...(flattened.flex !== undefined && { flex: flattened.flex }),
        ...(flattened.width !== undefined && { width: flattened.width }),
        ...(flattened.height !== undefined && { height: flattened.height }),
        ...(flattened.minWidth !== undefined && { minWidth: flattened.minWidth }),
        ...(flattened.maxWidth !== undefined && { maxWidth: flattened.maxWidth }),
        ...(flattened.alignSelf !== undefined && { alignSelf: flattened.alignSelf }),
      }
    : {};

  const content = (
    <SpatialNavigationFocusableView
      ref={nodeRef}
      style={spatialStyle}
      onSelect={onSelect}
      onFocus={onFocus}
      onBlur={onBlur}
      additionalOffset={additionalOffset}
      viewProps={{
        onStartShouldSetResponder: () => true,
        onResponderRelease: () => onSelect?.(),
      }}
    >
      {({ isFocused }: { isFocused: boolean }) => (
        <FocusableContent
          isFocused={isFocused}
          style={style}
          focusedStyle={focusedStyle}
        >
          {typeof children === 'function' ? children({ isFocused }) : children}
        </FocusableContent>
      )}
    </SpatialNavigationFocusableView>
  );

  return (
    <DefaultFocus enable={Boolean(autoFocus)}>
      {content}
    </DefaultFocus>
  );
};

const FocusableContent: React.FC<{
  isFocused: boolean;
  style?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}> = ({ isFocused, style, focusedStyle, children }) => {
  const { rt } = useUnistyles();
  const _themeName = rt.themeName;
  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          scale: withSpring(isFocused ? 1.05 : 1, {
            damping: 14,
            stiffness: 160,
            mass: 0.8,
          }),
        },
      ],
      zIndex: isFocused ? 10 : 1,
    };
  }, [isFocused]);

  const flattened = RNStyleSheet.flatten(style) as ViewStyle | undefined;
  const contentStyle = flattened
    ? {
        ...flattened,
        ...(flattened.flex !== undefined && { flex: undefined, flexGrow: 1 }),
      }
    : undefined;

  return (
    <Animated.View
      style={[
        styles.container,
        contentStyle,
        animatedStyle,
        isFocused && styles.focused,
        isFocused && focusedStyle,
      ]}
    >
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    width: '100%',
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    zIndex: 1,
  },
  focused: {
    borderWidth: 2,
    borderColor: theme.colors.focusRing,
    backgroundColor: theme.colors.focusCard,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 4,
    zIndex: 10,
  },
}));

