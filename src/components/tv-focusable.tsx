import React from 'react';
import { StyleProp, ViewStyle, View } from 'react-native';
import { SpatialNavigationFocusableView } from 'react-tv-space-navigation';
import { StyleSheet } from 'react-native-unistyles';

interface TVFocusableProps {
  onSelect?: () => void;
  style?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode | ((props: { isFocused: boolean }) => React.ReactNode);
}

export const TVFocusable: React.FC<TVFocusableProps> = ({
  onSelect,
  style,
  focusedStyle,
  children,
}) => {
  return (
    <SpatialNavigationFocusableView onSelect={onSelect}>
      {({ isFocused }: { isFocused: boolean }) => (
        <View
          style={[
            styles.container,
            style,
            isFocused && styles.focused,
            isFocused && focusedStyle,
          ]}
        >
          {typeof children === 'function' ? children({ isFocused }) : children}
        </View>
      )}
    </SpatialNavigationFocusableView>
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
    transform: [{ scale: 1.05 }],
  },
}));
