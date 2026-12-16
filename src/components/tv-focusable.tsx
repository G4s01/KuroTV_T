import React, { useRef, useEffect, useImperativeHandle, useState } from 'react';
import { StyleProp, ViewStyle, StyleSheet as RNStyleSheet } from 'react-native';
import {
  SpatialNavigationFocusableView,
  DefaultFocus,
  SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import {
  usePointerDevice,
  isTextInputFocused,
  blurCurrentlyFocusedTextInput,
  extractPointerButton,
  isPrimaryMouseClick,
  isMousePointerEvent,
  hasExceededDragThreshold,
} from '@/services';

export interface TVFocusableProps {
  onSelect?: () => void;
  onLongSelect?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  focusRef?: React.RefObject<SpatialNavigationNodeRef | null>;
  focusScale?: number;
  style?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  additionalOffset?: number;
  accessibilityLabel?: string;
  children: React.ReactNode | ((props: { isFocused: boolean }) => React.ReactNode);
}

export const TVFocusable: React.FC<TVFocusableProps> = ({
  onSelect,
  onLongSelect,
  onFocus,
  onBlur,
  autoFocus = false,
  focusRef,
  focusScale = 1.05,
  style,
  focusedStyle,
  additionalOffset,
  accessibilityLabel,
  children,
}) => {
  const nodeRef = useRef<SpatialNavigationNodeRef | null>(null);
  const { deviceType, deviceTypeRef, setDeviceType } = usePointerDevice();
  const [isPointerHovered, setIsPointerHovered] = useState(false);
  const pointerDownRef = useRef<{ x: number; y: number; button: number } | null>(null);

  useImperativeHandle(
    focusRef,
    () => ({
      focus: () => nodeRef.current?.focus(),
    }),
    [],
  );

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
      onLongSelect={onLongSelect}
      onFocus={onFocus}
      onBlur={onBlur}
      additionalOffset={additionalOffset}
      viewProps={{
        onStartShouldSetResponder: () => true,
        onResponderTerminate: () => {
          pointerDownRef.current = null;
        },
        onResponderRelease: () => {
          if (pointerDownRef.current === null) {
            onSelect?.();
          } else {
            setTimeout(() => {
              pointerDownRef.current = null;
            }, 0);
          }
        },
        onPointerEnter: (event: any) => {
          if (!isMousePointerEvent(event)) return;
          if (deviceTypeRef.current !== 'remotePointer') {
            setDeviceType('remotePointer');
          }
          setIsPointerHovered(true);
          if (!isTextInputFocused()) {
            onFocus?.();
          }
        },
        onPointerLeave: (event: any) => {
          if (!isMousePointerEvent(event)) return;
          setIsPointerHovered(false);
          onBlur?.();
        },
        onPointerDown: (event: any) => {
          if (deviceTypeRef.current !== 'remotePointer' && isMousePointerEvent(event)) {
            setDeviceType('remotePointer');
          }
          pointerDownRef.current = {
            x: Number(event?.nativeEvent?.pageX ?? event?.nativeEvent?.locationX ?? 0),
            y: Number(event?.nativeEvent?.pageY ?? event?.nativeEvent?.locationY ?? 0),
            button: extractPointerButton(event),
          };
        },
        onPointerCancel: () => {
          pointerDownRef.current = null;
        },
        onClick: (event: any) => {
          const down = pointerDownRef.current;
          pointerDownRef.current = null;
          const endX = Number(event?.nativeEvent?.pageX ?? event?.nativeEvent?.locationX ?? 0);
          const endY = Number(event?.nativeEvent?.pageY ?? event?.nativeEvent?.locationY ?? 0);
          if (down && hasExceededDragThreshold(down.x, down.y, endX, endY)) {
            return;
          }
          const button = extractPointerButton(event);
          if (button === 2) {
            if (onLongSelect) {
              event?.stopPropagation?.();
              if (isTextInputFocused()) blurCurrentlyFocusedTextInput();
              nodeRef.current?.focus();
              onLongSelect();
            }
            return;
          }
          if (!isPrimaryMouseClick(event)) return;
          event?.stopPropagation?.();
          if (deviceTypeRef.current !== 'remotePointer' && isMousePointerEvent(event)) {
            setDeviceType('remotePointer');
          }
          if (isTextInputFocused()) {
            blurCurrentlyFocusedTextInput();
          }
          nodeRef.current?.focus();
          onSelect?.();
        },
        accessibilityLabel,
      }}
    >
      {({ isFocused }: { isFocused: boolean }) => {
        const effectiveFocused = isFocused || (isPointerHovered && deviceType === 'remotePointer');
        return (
          <FocusableContent
            isFocused={effectiveFocused}
            focusScale={focusScale}
            style={style}
            focusedStyle={focusedStyle}
            accessibilityLabel={accessibilityLabel}
          >
            {typeof children === 'function' ? children({ isFocused: effectiveFocused }) : children}
          </FocusableContent>
        );
      }}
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
  focusScale: number;
  style?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  children: React.ReactNode;
}> = ({ isFocused, focusScale, style, focusedStyle, accessibilityLabel, children }) => {
  const { rt } = useUnistyles();
  void rt.themeName;
  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          scale: withSpring(isFocused ? focusScale : 1, {
            damping: 14,
            stiffness: 160,
            mass: 0.8,
          }),
        },
      ],
      zIndex: isFocused ? 10 : 1,
    };
  }, [isFocused, focusScale]);

  const flattened = RNStyleSheet.flatten(style) as ViewStyle | undefined;
  const contentStyle = flattened
    ? {
        ...flattened,
        ...(flattened.flex !== undefined && { flex: undefined, flexGrow: 1 }),
      }
    : undefined;

  return (
    <Animated.View
      accessibilityLabel={accessibilityLabel}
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

