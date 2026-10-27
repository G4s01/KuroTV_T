import React from "react";
import { View, Text, StyleProp, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { TVFocusable } from "./tv-focusable";
import { AnimeItem } from "@/types";

interface AnimeCardProps {
  item: AnimeItem;
  onSelect: (item: AnimeItem) => void;
  onFocus?: (item: AnimeItem) => void;
  onBlur?: () => void;
  autoFocus?: boolean;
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

export const AnimeCard: React.FC<AnimeCardProps> = ({
  item,
  onSelect,
  onFocus,
  onBlur,
  autoFocus,
  style,
  width = 200,
  height = 300,
}) => {
  const { theme } = useUnistyles();

  // Determine audio / episode badge
  const lowerAudio = (item.audio || "").toLowerCase();
  const lowerTitle = (item.title || "").toLowerCase();
  const isDub =
    lowerAudio.includes("ita") ||
    lowerTitle.includes("(ita)") ||
    lowerTitle.includes(" ita");
  const isSub = lowerAudio.includes("sub") || lowerTitle.includes("sub");
  const formattedEpisodeBadge = formatBadge(item.badge);
  const audioBadge =
    formattedEpisodeBadge || (isDub ? "DUB ITA" : isSub ? "SUB ITA" : undefined);

  // Status badge
  const isOngoing =
    item.status?.toLowerCase().includes("ongoing") ||
    item.status?.toLowerCase().includes("corso");

  return (
    <TVFocusable
      onSelect={() => onSelect(item)}
      onFocus={() => onFocus?.(item)}
      onBlur={onBlur}
      autoFocus={autoFocus}
      style={[styles.cardContainer, { width, height }, style]}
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
            cachePolicy="disk"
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
                    style={styles.audioBadgeText}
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
            colors={
              theme.name === "light"
                ? isFocused
                  ? ["transparent", "rgba(255, 255, 255, 0.75)", "rgba(255, 255, 255, 0.98)"]
                  : ["transparent", "rgba(255, 255, 255, 0.5)", "rgba(255, 255, 255, 0.92)"]
                : isFocused
                  ? ["transparent", "rgba(0, 0, 0, 0.5)", "rgba(0, 0, 0, 0.98)"]
                  : ["transparent", "rgba(0, 0, 0, 0.3)", "rgba(0, 0, 0, 0.88)"]
            }
            locations={[0.3, 0.65, 1.0]}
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
};

const styles = StyleSheet.create((theme) => ({
  cardContainer: {
    borderRadius: theme.radius.md,
  },
  innerContainer: {
    flex: 1,
    borderRadius: theme.radius.md,
    overflow: "hidden",
    backgroundColor: theme.colors.card,
    borderWidth: 2,
    borderColor: "transparent",
  },
  innerContainerFocused: {},
  image: {
    width: "100%",
    height: "100%",
  },
  topBadgesRow: {
    position: "absolute",
    top: 8,
    left: 8,
    right: 8,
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
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    flexShrink: 0,
  },
  rankBadgeText: {
    color: theme.colors.text,
    fontSize: 10,
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  audioBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    maxWidth: 110,
    flexShrink: 1,
  },
  audioBadgeDub: {
    backgroundColor: theme.colors.primary,
  },
  audioBadgeSub: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  audioBadgeText: {
    color: theme.colors.text,
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    flexShrink: 0,
  },
  ongoingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.success,
  },
  statusBadgeText: {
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
    padding: 10,
  },
  title: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
    textShadowColor: theme.name === 'light' ? 'transparent' : 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
    textTransform: "uppercase",
  },
  titleFocused: {
    color: theme.colors.text,
    fontWeight: "bold",
  },
  genreText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
    textTransform: "uppercase",
  },
}));
