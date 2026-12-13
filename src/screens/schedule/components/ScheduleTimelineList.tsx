import React from "react";
import { View, Text } from "react-native";
import { Image } from "expo-image";
import { useUnistyles } from "react-native-unistyles";
import { CalendarBlank, CaretRight, CheckCircle } from "phosphor-react-native";
import { TVFocusable } from "@/components";
import type { ScheduleItem } from "@/types";
import { scheduleStyles as styles } from "../schedule.styles";

export interface ScheduleTimelineListProps {
  dayId: string;
  items: ScheduleItem[];
  onSelectItem: (item: ScheduleItem) => void;
  onFocusItem?: (item: ScheduleItem) => void;
}

export const ScheduleTimelineList: React.FC<ScheduleTimelineListProps> = ({
  dayId,
  items,
  onSelectItem,
  onFocusItem,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  if (items.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <CalendarBlank size={40} color={theme.colors.textMuted} />
        <Text style={styles.emptyText}>
          NESSUNA USCITA IN PROGRAMMA PER QUESTO GIORNO
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.timelineList}>
      {items.map((item, index) => {
        const isDone = Boolean(item.isDone);
        const isPause = Boolean(item.isPause);

        return (
          <View
            key={`${dayId}-${item.id}-${item.time}-${index}`}
            style={styles.scheduleRowWrapper}
          >
            {/* Time Column */}
            <View style={styles.timeColumn}>
              <View
                style={[
                  styles.timeBadge,
                  isDone && styles.timeBadgeDone,
                  !isDone && isPause && styles.timeBadgePause,
                ]}
              >
                <Text
                  style={[
                    styles.timeText,
                    isDone && styles.timeTextDone,
                    !isDone && isPause && styles.timeTextPause,
                  ]}
                  numberOfLines={1}
                >
                  {item.time || "--:--"}
                </Text>
              </View>
              <View style={styles.timelineTrack} />
            </View>

            {/* Anime Card */}
            <TVFocusable
              focusScale={1.02}
              onSelect={() => onSelectItem(item)}
              onFocus={() => onFocusItem?.(item)}
              style={styles.cardFocusable}
              focusedStyle={styles.noOuterBorderFocused}
              accessibilityLabel={`${item.title}, ${item.episode || ""}, alle ${item.time}`}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.scheduleItemCard,
                    isFocused && styles.scheduleItemCardFocused,
                  ]}
                >
                  <Image
                    source={{ uri: item.poster }}
                    style={styles.itemPoster}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={200}
                  />
                  <View style={styles.itemInfo}>
                    <Text
                      style={[
                        styles.itemTitle,
                        isFocused && styles.itemTitleFocused,
                      ]}
                      numberOfLines={2}
                    >
                      {item.title}
                    </Text>
                    {item.japaneseTitle ? (
                      <Text style={styles.itemJTitle} numberOfLines={1}>
                        {item.japaneseTitle}
                      </Text>
                    ) : null}

                    <View style={styles.itemMetaRow}>
                      {item.episode ? (
                        <View style={styles.episodeBadge}>
                          <Text style={styles.episodeBadgeText}>
                            {item.episode}
                          </Text>
                        </View>
                      ) : null}

                      {item.status ? (
                        <View
                          style={[
                            styles.statusBadge,
                            isDone
                              ? styles.statusBadgeDone
                              : isPause
                                ? styles.statusBadgePause
                                : styles.statusBadgeUpcoming,
                          ]}
                        >
                          {isDone && (
                            <CheckCircle
                              size={11}
                              color={theme.colors.success}
                              weight="fill"
                            />
                          )}
                          <Text
                            style={[
                              styles.statusBadgeText,
                              isDone
                                ? styles.statusBadgeTextDone
                                : isPause
                                  ? styles.statusBadgeTextPause
                                  : styles.statusBadgeTextUpcoming,
                            ]}
                            numberOfLines={1}
                          >
                            {item.status}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                  <CaretRight
                    size={16}
                    color={
                      isFocused
                        ? theme.colors.primary
                        : theme.colors.textMuted
                    }
                    weight="bold"
                  />
                </View>
              )}
            </TVFocusable>
          </View>
        );
      })}
    </View>
  );
};
