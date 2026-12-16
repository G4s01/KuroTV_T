import React, { useRef, useState, type RefObject } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { CaretLeft, CaretRight } from 'phosphor-react-native';
import { useSpatialNavigationDeviceType } from 'react-tv-space-navigation';
import {
  isMousePointerEvent,
  useMouseWheelScroll,
  type ScrollableNodeHandle,
} from '@/services';

export interface TVMouseScrollAreaProps {
  horizontal?: boolean;
  enabled?: boolean;
  showHoverArrows?: boolean;
  fillContainer?: boolean;
  scrollViewRef?: RefObject<ScrollableNodeHandle | null>;
  style?: StyleProp<ViewStyle>;
  arrowTopOffset?: number;
  leftArrowAccessibilityLabel?: string;
  rightArrowAccessibilityLabel?: string;
  children:
    | React.ReactNode
    | ((scrollRef: RefObject<ScrollableNodeHandle | null>) => React.ReactNode);
}

/**
 * Adds mouse wheel scrolling and optional pointer-only edge navigation arrows
 * around a SpatialNavigationScrollView without altering the LRUD spatial graph.
 */
export const TVMouseScrollArea: React.FC<TVMouseScrollAreaProps> = ({
  horizontal = false,
  enabled = true,
  showHoverArrows = false,
  fillContainer = false,
  scrollViewRef,
  style,
  arrowTopOffset,
  leftArrowAccessibilityLabel = 'Scorri carosello a sinistra',
  rightArrowAccessibilityLabel = 'Scorri carosello a destra',
  children,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const { deviceType } = useSpatialNavigationDeviceType();
  const internalScrollRef = useRef<ScrollableNodeHandle | null>(null);
  const activeScrollRef = scrollViewRef ?? internalScrollRef;
  const viewportRef = useRef<View | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  const { onPointerEnter, onPointerLeave, scrollPage } = useMouseWheelScroll({
    horizontal,
    scrollViewRef: activeScrollRef,
    viewportRef,
    enabled,
  });

  const shouldRenderArrows =
    Boolean(showHoverArrows && horizontal && enabled && isHovered && deviceType === 'remotePointer');

  const arrowVerticalPos =
    typeof arrowTopOffset === 'number' ? { top: arrowTopOffset } : styles.arrowCentered;

  return (
    <View
      ref={viewportRef}
      style={[styles.container, fillContainer && styles.fillContainer, style]}
      onPointerEnter={(event: any) => {
        onPointerEnter();
        if (showHoverArrows && isMousePointerEvent(event)) {
          setIsHovered(true);
        }
      }}
      onPointerLeave={(event: any) => {
        onPointerLeave();
        if (showHoverArrows && isMousePointerEvent(event)) {
          setIsHovered(false);
        }
      }}
    >
      {typeof children === 'function' ? children(activeScrollRef) : children}

      {shouldRenderArrows && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={leftArrowAccessibilityLabel}
            onPress={(event: any) => {
              event?.stopPropagation?.();
              scrollPage(-1);
            }}
            style={({ pressed, hovered }: any) => [
              styles.arrowButton,
              styles.arrowLeft,
              arrowVerticalPos,
              (pressed || hovered) && styles.arrowButtonActive,
            ]}
          >
            <CaretLeft size={20} weight="bold" color={theme.colors.text} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={rightArrowAccessibilityLabel}
            onPress={(event: any) => {
              event?.stopPropagation?.();
              scrollPage(1);
            }}
            style={({ pressed, hovered }: any) => [
              styles.arrowButton,
              styles.arrowRight,
              arrowVerticalPos,
              (pressed || hovered) && styles.arrowButtonActive,
            ]}
          >
            <CaretRight size={20} weight="bold" color={theme.colors.text} />
          </Pressable>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    position: 'relative',
    overflow: 'visible',
  },
  fillContainer: {
    flex: 1,
  },
  arrowButton: {
    position: 'absolute',
    width: 36,
    height: 44,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceGlassElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  arrowButtonActive: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
  },
  arrowCentered: {
    top: '50%',
    marginTop: -22,
  },
  arrowLeft: {
    left: 6,
  },
  arrowRight: {
    right: 6,
  },
}));
