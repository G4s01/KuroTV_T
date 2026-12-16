import React from "react";
import { View, Text } from "react-native";
import { useUnistyles } from "react-native-unistyles";
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from "react-tv-space-navigation";
import { getContrastTextColor } from "@/theme";
import { TVFocusable, TVMouseScrollArea } from "@/components";
import type { ScheduleDay } from "@/types";
import { scheduleStyles as styles } from "../schedule.styles";

export interface ScheduleDaysStripProps {
  days: ScheduleDay[];
  selectedDayId: string;
  todayIndex: number;
  onSelectDay: (dayId: string) => void;
}

export const ScheduleDaysStrip: React.FC<ScheduleDaysStripProps> = ({
  days,
  selectedDayId,
  todayIndex,
  onSelectDay,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  if (days.length === 0) return null;

  const primaryContrast = getContrastTextColor(theme.colors.primary);
  const autoFocusTargetIndex = todayIndex >= 0 ? todayIndex : 0;

  return (
    <View style={styles.daySelectorOuter}>
      <View style={styles.daySelectorCentered}>
        <TVMouseScrollArea horizontal showHoverArrows style={styles.daySelectorScrollView}>
          {(scrollRef) => (
        <SpatialNavigationScrollView
          ref={scrollRef as any}
          horizontal
          style={styles.daySelectorScrollView}
        >
          <SpatialNavigationView
            direction="horizontal"
            style={styles.daySelectorRow}
          >
            {days.map((day, idx) => {
              const isActive = selectedDayId === day.dayId;
              const dayAbbr = day.dayName.slice(0, 3).toUpperCase();
              const dayNum = day.dayLabel.split(" ")[0] || "";
              const dayTitle = dayNum ? `${dayAbbr} ${dayNum}` : dayAbbr;

              return (
                <TVFocusable
                  key={day.dayId || `day-${idx}`}
                  autoFocus={idx === autoFocusTargetIndex}
                  onSelect={() => onSelectDay(day.dayId)}
                  style={styles.dayTabFocusable}
                  focusedStyle={styles.noOuterBorderFocused}
                  accessibilityLabel={`${dayTitle}${day.isToday ? " (Oggi)" : ""}`}
                >
                  {({ isFocused }) => {
                    const labelColor = isFocused
                      ? isActive
                        ? theme.colors.primary
                        : theme.colors.text
                      : isActive
                        ? primaryContrast
                        : theme.colors.text;
                    const dotColor = isFocused
                      ? theme.colors.primary
                      : isActive
                        ? primaryContrast
                        : theme.colors.primary;

                    return (
                      <View
                        style={[
                          styles.dayTabInner,
                          isActive && !isFocused && styles.dayTabInnerActive,
                          isFocused && styles.dayTabInnerFocused,
                        ]}
                      >
                        <Text
                          style={[styles.dayTabLabel, { color: labelColor }]}
                          numberOfLines={1}
                        >
                          {dayTitle}
                        </Text>
                        {day.isToday && (
                          <View
                            style={[
                              styles.todayDot,
                              { backgroundColor: dotColor },
                            ]}
                          />
                        )}
                      </View>
                    );
                  }}
                </TVFocusable>
              );
            })}
          </SpatialNavigationView>
        </SpatialNavigationScrollView>
          )}
        </TVMouseScrollArea>
      </View>
    </View>
  );
};
