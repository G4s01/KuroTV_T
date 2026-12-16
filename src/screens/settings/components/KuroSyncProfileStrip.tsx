import React from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from "react-tv-space-navigation";
import { User } from "phosphor-react-native";
import { TVFocusable } from "@/components/tv-focusable";
import { TVBadge } from "@/components/tv-badge";
import { TVMouseScrollArea } from "@/components/tv-mouse-scroll-area";
import type { ProfileItem } from "@/services";
import { styles } from "../settings.styles";

export interface KuroSyncProfileStripProps {
  profiles: ProfileItem[];
  activeProfileId?: string;
  loadingProfileId?: string | null;
  showActiveBadge?: boolean;
  onSelectProfile: (profile: ProfileItem) => void;
}

export const KuroSyncProfileStrip: React.FC<KuroSyncProfileStripProps> = ({
  profiles,
  activeProfileId,
  loadingProfileId = null,
  showActiveBadge = false,
  onSelectProfile,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const hasActiveMatch = activeProfileId
    ? profiles.some((p) => p.id === activeProfileId)
    : false;

  return (
    <TVMouseScrollArea horizontal showHoverArrows style={styles.kuroSyncProfileStripScroll}>
      {(scrollRef) => (
    <SpatialNavigationScrollView
      ref={scrollRef as any}
      horizontal
      offsetFromStart={24}
      style={styles.kuroSyncProfileStripScroll}
      contentContainerStyle={styles.kuroSyncProfileStripRow}
    >
      <SpatialNavigationView
        direction="horizontal"
        style={styles.kuroSyncProfileStripRow}
      >
        {profiles.map((p, index) => {
          const isActive = Boolean(activeProfileId && p.id === activeProfileId);
          const isLoadingCard = loadingProfileId === p.id;
          const avatarColor =
            p.avatarColor || p.avatar_color || theme.colors.primary;
          const shouldAutoFocus = isActive || (!hasActiveMatch && index === 0);

          return (
            <TVFocusable
              key={p.id}
              autoFocus={shouldAutoFocus}
              onSelect={() => onSelectProfile(p)}
              style={styles.kuroSyncProfileCardFocusable}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.kuroSyncProfileCardInner,
                    (isActive || isLoadingCard) &&
                      styles.kuroSyncProfileCardInnerActive,
                    isFocused && styles.buttonInnerFocused,
                  ]}
                >
                  <View
                    style={[
                      styles.kuroSyncProfileAvatar,
                      { backgroundColor: avatarColor },
                    ]}
                  >
                    {isLoadingCard ? (
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.text}
                      />
                    ) : (
                      <User
                        size={36}
                        color={theme.colors.text}
                        weight="bold"
                      />
                    )}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.kuroSyncProfileName,
                      isFocused && styles.textFocused,
                    ]}
                  >
                    {p.name}
                  </Text>
                  {showActiveBadge && isActive ? (
                    <TVBadge variant="primary" size="sm" label="ATTIVO" />
                  ) : null}
                </View>
              )}
            </TVFocusable>
          );
        })}
      </SpatialNavigationView>
    </SpatialNavigationScrollView>
      )}
    </TVMouseScrollArea>
  );
};
