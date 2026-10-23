import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { SpatialNavigationFocusableView, DefaultFocus } from 'react-tv-space-navigation';
import { StyleSheet } from 'react-native-unistyles';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

export interface TVFocusableProps {
  onSelect?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode | ((props: { isFocused: boolean }) => React.ReactNode);
}

export const TVFocusable: React.FC<TVFocusableProps> = ({
  onSelect,
  onFocus,
  onBlur,
  autoFocus = false,
  style,
  focusedStyle,
  children,
}) => {
  const content = (
    <SpatialNavigationFocusableView
      onSelect={onSelect}
      onFocus={onFocus}
      onBlur={onBlur}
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

  if (autoFocus) {
    return <DefaultFocus enable={true}>{content}</DefaultFocus>;
  }

  return content;
};

const FocusableContent: React.FC<{
  isFocused: boolean;
  style?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}> = ({ isFocused, style, focusedStyle, children }) => {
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
    };
  }, [isFocused]);

  return (
    <Animated.View
      style={[
        styles.container,
        style,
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
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  focused: {
    borderColor: theme.colors.focusRing,
    backgroundColor: theme.colors.focusCard,
    shadowColor: theme.colors.focusRing,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
}));

