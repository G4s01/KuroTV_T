import React from 'react';
import { View, StyleProp, ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { SpatialNavigationRoot } from 'react-tv-space-navigation';
import { useIsFocused } from 'expo-router';

interface TVScreenProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onDirectionHandledWithoutMovement?: () => void;
}

export const TVScreen: React.FC<TVScreenProps> = ({
  children,
  style,
  onDirectionHandledWithoutMovement,
}) => {
  const isFocused = useIsFocused();

  return (
    <SpatialNavigationRoot
      isActive={isFocused}
      onDirectionHandledWithoutMovement={onDirectionHandledWithoutMovement}
    >
      <View style={[styles.container, style]}>
        {children}
      </View>
    </SpatialNavigationRoot>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
}));

