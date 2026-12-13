import React, { useMemo } from "react";
import { View, Text, StyleProp, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import type { SpatialNavigationNodeRef } from "react-tv-space-navigation";
import { TVFocusable } from "./tv-focusable";
import { AnimeItem } from "@/types";

const CARD_GRADIENT_LOCATIONS: [number, number, number] = [0.3, 0.65, 1.0];

interface AnimeCardProps {
  item: AnimeItem;
  onSelect: (item: AnimeItem) => void;
  onLongSelect?: (item: AnimeItem) => void;
  onFocus?: (item: AnimeItem) => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  focusRef?: React.RefObject<SpatialNavigationNodeRef | null>;
  style?: StyleProp<ViewStyle>;
  width?: number;
  height?: number;
}

// Helper to normalize and condense episode badge text (e.g. "Episodio 12" -> "Ep. 12")
const formatBadge = (badge?: string): string | undefined => {
  if (!badge) return undefined;
  const trimmed = badge.trim();
  // Filter out pure status strings so statusBadge handles them cleanly without duplication
  if (/^(in corso|ongoing)$/i.test(trimmed)) {
    return undefined;
  }
  return trimmed
    .replace(/episodio/gi, "Ep.")
    .replace(/episodi/gi, "Ep.")
    .replace(/ep\.:?\s*/gi, "Ep. ")
    .replace(/\(sub\s*ita\)/gi, "SUB")
    .replace(/\(ita\)/gi, "DUB")
    .replace(/\s+/g, " ")
    .trim();
};

export const AnimeCard: React.FC<AnimeCardProps> = React.memo(({
  item,
  onSelect,
  onLongSelect,
  onFocus,
  onBlur,
  autoFocus,
  focusRef,
  style,
  width = 155,
  height = 230,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const idleGradientColors = useMemo<[string, string, string]>(
    () => ["transparent", theme.colors.scrimStart, theme.colors.scrimStrong],
    [theme.colors.scrimStart, theme.colors.scrimStrong],
  );
  const focusedGradientColors = useMemo<[string, string, string]>(
    () => ["transparent", theme.colors.scrimMid, theme.colors.scrimEnd],
    [theme.colors.scrimMid, theme.colors.scrimEnd],
  );

  // Determine audio / episode badge & ongoing status
  const { audioBadge, isDub, isOngoing } = useMemo(() => {
    const lowerAudio = (item.audio || "").toLowerCase();
    const lowerTitle = (item.title || "").toLowerCase();
    const isD =
      lowerAudio.includes("ita") ||
      lowerTitle.includes("(ita)") ||
      lowerTitle.includes(" ita");
    const isS = lowerAudio.includes("sub") || lowerTitle.includes("sub");
    const formattedEpisodeBadge = formatBadge(item.badge);
    const aBadge =
      formattedEpisodeBadge || (isD ? "DUB ITA" : isS ? "SUB ITA" : undefined);
    const ongoing =
      item.status?.toLowerCase().includes("ongoing") ||
      item.status?.toLowerCase().includes("corso");
    return { audioBadge: aBadge, isDub: isD, isOngoing: Boolean(ongoing) };
  }, [item.audio, item.title, item.badge, item.status]);

  return (
    <TVFocusable
      onSelect={() => onSelect(item)}
      onLongSelect={onLongSelect ? () => onLongSelect(item) : undefined}
      onFocus={() => onFocus?.(item)}
      onBlur={onBlur}
      autoFocus={autoFocus}
      focusRef={focusRef}
      style={[styles.cardContainer, { width, height }, style]}
      focusedStyle={styles.noOuterBorderFocused}
    >
      {({ isFocused }) => (
        <View
          style={[
            styles.innerContainer,
            isFocused && styles.innerContainerFocused,
          ]}
        >
          <Image
            source={{ uri: item.thumbnail }}
            style={styles.image}
            contentFit="cover"
            cachePolicy="memory-disk" // cachePolicy="disk"
            transition={300}
          />

          {/* Badges Overlay at Top */}
          <View style={styles.topBadgesRow}>
            <View style={styles.leftBadges}>
              {item.rank ? (
                <View style={styles.rankBadge}>
                  <Text numberOfLines={1} style={styles.rankBadgeText}>{item.rank}</Text>
                </View>
              ) : null}

              {audioBadge ? (
                <View
                  style={[
                    styles.audioBadge,
                    isDub ? styles.audioBadgeDub : styles.audioBadgeSub,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={[
                      styles.audioBadgeText,
                      isDub && styles.audioBadgeTextDub,
                    ]}
                  >
                    {audioBadge}
                  </Text>
                </View>
              ) : null}
            </View>

            {isOngoing ? (
              <View style={styles.statusBadge}>
                <View style={styles.ongoingDot} />
                <Text numberOfLines={1} style={styles.statusBadgeText}>IN CORSO</Text>
              </View>
            ) : null}
          </View>

          {/* Gradient & Title Overlay at Bottom */}
          <LinearGradient
            colors={isFocused ? focusedGradientColors : idleGradientColors}
            locations={CARD_GRADIENT_LOCATIONS}
            style={styles.gradientOverlay}
          >
            <Text
              numberOfLines={2}
              style={[styles.title, isFocused && styles.titleFocused]}
            >
              {item.title}
            </Text>
            {item.genres && item.genres.length > 0 && (
              <Text numberOfLines={1} style={styles.genreText}>
                {item.genres.join(" • ")}
              </Text>
            )}
          </LinearGradient>
        </View>
      )}
    </TVFocusable>
  );
});

AnimeCard.displayName = "AnimeCard";

const styles = StyleSheet.create((theme) => ({
  cardContainer: {
    borderRadius: theme.radius.md,
    borderWidth: 0,
    borderColor: "transparent",
  },
  noOuterBorderFocused: {
    borderWidth: 0,
    backgroundColor: "transparent",
    shadowOpacity: 0,
    elevation: 0,
  },
  innerContainer: {
    flex: 1,
    borderRadius: theme.radius.md,
    overflow: "hidden",
    backgroundColor: theme.colors.card,
    borderWidth: 2,
    borderColor: "transparent",
  },
  innerContainerFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 4,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  topBadgesRow: {
    position: "absolute",
    top: 6,
    left: 6,
    right: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
    zIndex: 10,
  },
  leftBadges: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 1,
  },
  rankBadge: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: theme.radius.xs,
    flexShrink: 0,
  },
  rankBadgeText: {
    fontFamily: theme.typography.fontFamily,
    color: theme.colors.textOnPrimary,
    fontSize: 9,
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  audioBadge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: theme.radius.xs,
    maxWidth: 96,
    flexShrink: 1,
  },
  audioBadgeDub: {
    backgroundColor: theme.colors.primary,
  },
  audioBadgeSub: {
    backgroundColor: theme.colors.surfaceGlassElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  audioBadgeText: {
    fontFamily: theme.typography.fontFamily,
    color: theme.colors.text,
    fontSize: 9,
    fontWeight: "bold",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  audioBadgeTextDub: {
    color: theme.colors.textOnPrimary,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: theme.colors.surfaceGlassElevated,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: theme.radius.xs,
    flexShrink: 0,
  },
  ongoingDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: theme.colors.success,
  },
  statusBadgeText: {
    fontFamily: theme.typography.fontFamily,
    color: theme.colors.text,
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  gradientOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "60%",
    justifyContent: "flex-end",
    padding: 8,
  },
  title: {
    fontFamily: theme.typography.fontFamily,
    color: theme.colors.text,
    fontSize: 11.5,
    fontWeight: "600",
    lineHeight: 15,
    letterSpacing: 0.1,
    textShadowColor: theme.colors.scrimStrong,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
    textTransform: "uppercase",
  },
  titleFocused: {
    color: theme.colors.text,
    fontWeight: "bold",
  },
  genreText: {
    fontFamily: theme.typography.fontFamily,
    color: theme.colors.textSecondary,
    fontSize: 9.5,
    marginTop: 2,
    textTransform: "uppercase",
  },
}));
