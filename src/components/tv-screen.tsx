import React from 'react';
import { View, StyleProp, ViewStyle } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { SpatialNavigationRoot } from 'react-tv-space-navigation';
import { useIsFocused } from 'expo-router';

import { TVSidebar } from './tv-sidebar';

interface TVScreenProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onDirectionHandledWithoutMovement?: () => void;
  withSidebar?: boolean;
}

export const TVScreen: React.FC<TVScreenProps> = ({
  children,
  style,
  onDirectionHandledWithoutMovement,
  withSidebar = false,
}) => {
  const isFocused = useIsFocused();

  return (
    <SpatialNavigationRoot
      isActive={isFocused !== false}
      onDirectionHandledWithoutMovement={onDirectionHandledWithoutMovement}
    >
      <View style={[styles.container, style]}>
        {withSidebar ? (
          <View style={styles.layoutWrapper}>
            <TVSidebar />
            <View style={styles.contentWithSidebar}>
              {children}
            </View>
          </View>
        ) : (
          children
        )}
      </View>
    </SpatialNavigationRoot>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  layoutWrapper: {
    flex: 1,
    flexDirection: 'row',
  },
  contentWithSidebar: {
    flex: 1,
    marginLeft: 76,
  },
}));

