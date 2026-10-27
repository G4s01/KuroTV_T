import React, { useEffect } from "react";
import {
  View,
  StyleProp,
  ViewStyle,
  BackHandler,
  Platform,
} from "react-native";
import { StyleSheet } from "react-native-unistyles";
import {
  SpatialNavigationRoot,
  SpatialNavigationView,
} from "react-tv-space-navigation";
import { useIsFocused, usePathname, useRouter } from "expo-router";

import { TVSidebar } from "./tv-sidebar";

interface TVScreenProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onDirectionHandledWithoutMovement?: () => void;
  withSidebar?: boolean;
  onBack?: () => void;
}

export const TVScreen: React.FC<TVScreenProps> = ({
  children,
  style,
  onDirectionHandledWithoutMovement,
  withSidebar = false,
  onBack,
}) => {
  const isFocused = useIsFocused();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isFocused === false) return;
    const isHome = !pathname || pathname === "/" || pathname === "/index";
    if (isHome) return;

    const handleBack = () => {
      if (onBack) {
        onBack();
        return true;
      }
      if (withSidebar) {
        router.replace("/");
        return true;
      }
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
      return true;
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      handleBack,
    );

    let removeWebListener: (() => void) | undefined;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          handleBack();
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      removeWebListener = () =>
        window.removeEventListener("keydown", handleKeyDown);
    }

    return () => {
      subscription.remove();
      removeWebListener?.();
    };
  }, [withSidebar, isFocused, pathname, router, onBack]);

  return (
    <SpatialNavigationRoot
      isActive={isFocused !== false}
      onDirectionHandledWithoutMovement={onDirectionHandledWithoutMovement}
    >
      <View style={[styles.container, style]}>
        {withSidebar ? (
          <SpatialNavigationView direction="horizontal" style={styles.layoutWrapper}>
            <TVSidebar />
            <SpatialNavigationView direction="vertical" style={styles.contentWithSidebar}>
              {children}
            </SpatialNavigationView>
          </SpatialNavigationView>
        ) : (
          <SpatialNavigationView direction="vertical" style={styles.contentRoot}>
            {children}
          </SpatialNavigationView>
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
    flexDirection: "row",
  },
  contentWithSidebar: {
    flex: 1,
    marginLeft: 76,
  },
  contentRoot: {
    flex: 1,
  },
}));
