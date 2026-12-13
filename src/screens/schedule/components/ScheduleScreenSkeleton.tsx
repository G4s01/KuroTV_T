import React from "react";
import { View } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import { SkeletonBox, SkeletonProvider } from "@/components";
import { scheduleStyles as styles } from "../schedule.styles";

export const ScheduleScreenSkeleton: React.FC = () => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  return (
    <SkeletonProvider>
      <View style={styles.skeletonContainer} pointerEvents="none">
        {/* Week Tabs Bar Skeleton (7 horizontal day tabs) */}
        <View style={styles.skeletonTabsWrapper}>
          <View style={styles.skeletonTabsRow}>
            {[1, 2, 3, 4, 5, 6, 7].map((k) => (
              <SkeletonBox
                key={`tab-skel-${k}`}
                width={84}
                height={42}
                borderRadius={theme.radius.md}
              />
            ))}
          </View>
        </View>

        <View style={styles.skeletonBody}>
          {/* Hero Prossima Uscita Skeleton */}
          <View style={styles.skeletonHeroWrapper}>
            <SkeletonBox
              width="100%"
              height={104}
              borderRadius={theme.radius.md}
            />
          </View>

          {/* Schedule Timeline Items Skeleton */}
          {[1, 2, 3, 4, 5].map((k) => (
            <View key={`item-skel-${k}`} style={styles.skeletonRowItem}>
              <View style={styles.skeletonTimeCol}>
                <SkeletonBox
                  width={50}
                  height={22}
                  borderRadius={theme.radius.sm}
                />
              </View>
              <View style={styles.skeletonCardItem}>
                <SkeletonBox
                  width={50}
                  height={72}
                  borderRadius={theme.radius.sm}
                />
                <View style={styles.skeletonCardContent}>
                  <SkeletonBox
                    width="80%"
                    height={14}
                    borderRadius={theme.radius.xs}
                  />
                  <SkeletonBox
                    width="52%"
                    height={11}
                    borderRadius={theme.radius.xs}
                  />
                  <View style={styles.skeletonBadgesRow}>
                    <SkeletonBox
                      width={58}
                      height={18}
                      borderRadius={theme.radius.xs}
                    />
                    <SkeletonBox
                      width={72}
                      height={18}
                      borderRadius={theme.radius.xs}
                    />
                  </View>
                </View>
              </View>
            </View>
          ))}
        </View>
      </View>
    </SkeletonProvider>
  );
};
