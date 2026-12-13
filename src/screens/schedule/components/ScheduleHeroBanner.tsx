import React from "react";
import { View, Text } from "react-native";
import { Image } from "expo-image";
import { useUnistyles } from "react-native-unistyles";
import { Flame, PlayCircle } from "phosphor-react-native";
import { getContrastTextColor } from "@/theme";
import { TVFocusable } from "@/components";
import type { ScheduleHero } from "@/types";
import { scheduleStyles as styles } from "../schedule.styles";

export interface ScheduleHeroBannerProps {
  hero: ScheduleHero;
  autoFocus?: boolean;
  onSelectHero: (hero: ScheduleHero) => void;
  onFocusHero?: (hero: ScheduleHero) => void;
}

export const ScheduleHeroBanner: React.FC<ScheduleHeroBannerProps> = ({
  hero,
  autoFocus = false,
  onSelectHero,
  onFocusHero,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const primaryContrast = getContrastTextColor(theme.colors.primary);

  return (
    <View style={styles.heroWrapper}>
      <TVFocusable
        autoFocus={autoFocus}
        focusScale={1.03}
        additionalOffset={1000}
        onSelect={() => onSelectHero(hero)}
        onFocus={() => onFocusHero?.(hero)}
        style={styles.heroFocusable}
        focusedStyle={styles.noOuterBorderFocused}
        accessibilityLabel={`Prossima uscita: ${hero.title}`}
      >
        {({ isFocused }) => (
          <View
            style={[styles.heroBanner, isFocused && styles.heroBannerFocused]}
          >
            <Image
              source={{ uri: hero.poster }}
              style={styles.heroPoster}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={200}
            />
            <View style={styles.heroInfo}>
              <View style={styles.heroBadgeRow}>
                <View style={styles.heroBadge}>
                  <Flame size={12} color={primaryContrast} weight="fill" />
                  <Text
                    style={[styles.heroBadgeText, { color: primaryContrast }]}
                  >
                    PROSSIMA USCITA
                  </Text>
                </View>
                {hero.timeLabel ? (
                  <Text style={styles.heroTimeLabel} numberOfLines={1}>
                    {hero.timeLabel}
                  </Text>
                ) : null}
              </View>
              <Text
                style={[styles.heroTitle, isFocused && styles.heroTitleFocused]}
                numberOfLines={2}
              >
                {hero.title}
              </Text>
              {hero.episode ? (
                <Text style={styles.heroEpisode} numberOfLines={1}>
                  {hero.episode}
                </Text>
              ) : null}
            </View>
            <PlayCircle
              size={26}
              color={isFocused ? theme.colors.focusRing : theme.colors.primary}
              weight={isFocused ? "fill" : "duotone"}
            />
          </View>
        )}
      </TVFocusable>
    </View>
  );
};
