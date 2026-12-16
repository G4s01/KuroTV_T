import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useUnistyles } from "react-native-unistyles";
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from "react-tv-space-navigation";
import { ArrowsClockwise, WarningCircle } from "phosphor-react-native";
import { getContrastTextColor } from "@/theme";
import { TVScreen, TVButton, TVMouseScrollArea } from "@/components";
import { scheduleQueryOptions } from "@/services/queries";
import { useDpadPrefetch } from "@/hooks";
import type { AnimeItem, ScheduleHero, ScheduleItem } from "@/types";
import {
  ScheduleAppBar,
  ScheduleDaysStrip,
  ScheduleHeroBanner,
  ScheduleTimelineList,
  ScheduleScreenSkeleton,
} from "./components";
import { scheduleStyles as styles } from "./schedule.styles";

export const ScheduleScreen: React.FC = () => {
  const router = useRouter();
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const primaryContrast = getContrastTextColor(theme.colors.primary);

  const {
    data: scheduleData,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery(scheduleQueryOptions());

  const days = useMemo(() => scheduleData?.days || [], [scheduleData?.days]);
  const todayIndex = useMemo(() => {
    const idx = days.findIndex((d) => d.isToday);
    return idx >= 0 ? idx : 0;
  }, [days]);

  const [selectedDayId, setSelectedDayId] = useState<string>("");
  const [focusedAnime, setFocusedAnime] = useState<AnimeItem | null>(null);

  useDpadPrefetch(focusedAnime);

  // Proactive image prefetching of hero and initial releases per day
  useEffect(() => {
    if (scheduleData?.days) {
      const urls: string[] = [];
      if (scheduleData.hero?.poster) urls.push(scheduleData.hero.poster);
      for (const d of scheduleData.days) {
        for (const it of d.items.slice(0, 4)) {
          if (it.poster) urls.push(it.poster);
        }
      }
      if (urls.length > 0) {
        Image.prefetch(urls.slice(0, 16), "memory-disk").catch(() => {});
      }
    }
  }, [scheduleData]);

  const effectiveDayId = useMemo(() => {
    if (selectedDayId && days.some((d) => d.dayId === selectedDayId)) {
      return selectedDayId;
    }
    return days[todayIndex]?.dayId ?? "";
  }, [selectedDayId, days, todayIndex]);

  const activeDay = useMemo(
    () => days.find((d) => d.dayId === effectiveDayId) || days[0],
    [days, effectiveDayId],
  );

  const heroItem = scheduleData?.hero;
  const showHero = Boolean(heroItem) && Boolean(activeDay?.isToday || !activeDay);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }, [router]);

  const handleRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  const handleOpenAnime = useCallback(
    (item: { id: string; title: string }) => {
      if (!item.id) return;
      router.push({
        pathname: "/detail",
        params: {
          id: item.id,
          slug: item.id,
          title: item.title,
        },
      });
    },
    [router],
  );

  const handleFocusEntry = useCallback(
    (item: ScheduleHero | ScheduleItem) => {
      if (!item.id) return;
      setFocusedAnime({
        id: item.id,
        title: item.title,
        thumbnail: item.poster,
        link: item.link,
        genres: [],
      });
    },
    [],
  );

  return (
    <TVScreen withSidebar onBack={handleBack} style={styles.root}>
      {/* Fixed Top App Bar */}
      <ScheduleAppBar
        weekLabel={scheduleData?.weekLabel}
        isRefetching={isRefetching}
        onBack={handleBack}
        onRefresh={handleRefresh}
      />

      {isLoading && !scheduleData ? (
        <ScheduleScreenSkeleton />
      ) : isError && !scheduleData ? (
        <SpatialNavigationView
          direction="vertical"
          style={styles.centerContainer}
        >
          <View style={styles.errorIconCircle}>
            <WarningCircle size={40} color={theme.colors.error} />
          </View>
          <Text style={styles.errorTitle}>
            IMPOSSIBILE CARICARE IL PALINSESTO
          </Text>
          <Text style={styles.errorSubtitle}>
            VERIFICA LA CONNESSIONE O LA SORGENTE E RIPROVA.
          </Text>
          <TVButton variant="primary" autoFocus onSelect={handleRefresh}>
            {({ isFocused }) => (
              <>
                <ArrowsClockwise
                  size={16}
                  color={isFocused ? theme.colors.text : primaryContrast}
                  weight="bold"
                />
                <Text
                  style={[
                    styles.retryBtnText,
                    { color: isFocused ? theme.colors.text : primaryContrast },
                  ]}
                >
                  RIPROVA
                </Text>
              </>
            )}
          </TVButton>
        </SpatialNavigationView>
      ) : (
        <View style={styles.contentContainer}>
          {/* Day Selector Tabs (Horizontal Scroll) */}
          <ScheduleDaysStrip
            days={days}
            selectedDayId={effectiveDayId}
            todayIndex={todayIndex}
            onSelectDay={setSelectedDayId}
          />

          {/* Scrollable Hero + Timeline List */}
          <TVMouseScrollArea style={styles.listScrollView}>
            {(scrollRef) => (
          <SpatialNavigationScrollView
            ref={scrollRef as any}
            offsetFromStart={110}
            style={styles.listScrollView}
            contentContainerStyle={styles.listScrollContent}
          >
            <SpatialNavigationView
              key={`schedule-body-${activeDay?.dayId ?? "none"}-${showHero ? "hero" : "nohero"}-${(activeDay?.items.length ?? 0) > 0 ? "items" : "empty"}`}
              direction="vertical"
              style={styles.bodyVertical}
            >
              {showHero && heroItem ? (
                <ScheduleHeroBanner
                  hero={heroItem}
                  autoFocus={days.length === 0}
                  onSelectHero={handleOpenAnime}
                  onFocusHero={handleFocusEntry}
                />
              ) : null}

              <ScheduleTimelineList
                dayId={activeDay?.dayId || "none"}
                items={activeDay?.items || []}
                onSelectItem={handleOpenAnime}
                onFocusItem={handleFocusEntry}
              />
            </SpatialNavigationView>
          </SpatialNavigationScrollView>
            )}
          </TVMouseScrollArea>
        </View>
      )}
    </TVScreen>
  );
};
