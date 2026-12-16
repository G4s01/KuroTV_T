import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  SpatialNavigationNode,
  SpatialNavigationScrollView,
  SpatialNavigationView,
  type SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';
import { useUnistyles } from 'react-native-unistyles';
import { ArrowsClockwise } from 'phosphor-react-native';
import { TVFocusable, TVBadge, TVMouseScrollArea } from '@/components';
import type { ContinueWatchingItem } from '@/services';
import { styles } from '../home.styles';

export interface HomeContinueWatchingRowProps {
  items: ContinueWatchingItem[];
  onResume: (item: ContinueWatchingItem) => void;
  onRemove?: (item: ContinueWatchingItem) => void;
  onFocus?: (item: ContinueWatchingItem) => void;
  onRefreshCaughtUp?: () => void;
  isRefreshingCaughtUp?: boolean;
  autoFocusFirst?: boolean;
  restoreFocusAnimeId?: string | null;
}

export const HomeContinueWatchingRow: React.FC<HomeContinueWatchingRowProps> = React.memo(({
  items,
  onResume,
  onRemove,
  onFocus,
  onRefreshCaughtUp,
  isRefreshingCaughtUp = false,
  autoFocusFirst = false,
  restoreFocusAnimeId = null,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const hasCaughtUp = items.some((item) => item.isCaughtUp);
  const showRefreshCard = Boolean(hasCaughtUp && onRefreshCaughtUp);

  const listKey = useMemo(
    () => `${items.map((item) => item.animeId).join('|')}__${showRefreshCard ? 'refresh' : 'norefresh'}`,
    [items, showRefreshCard],
  );

  const firstItemRef = useRef<SpatialNavigationNodeRef | null>(null);
  const restoreItemRef = useRef<SpatialNavigationNodeRef | null>(null);
  const isRowFocusedRef = useRef(false);
  const prevListKeyRef = useRef(listKey);
  const shouldRestoreFocusRef = useRef(false);

  if (prevListKeyRef.current !== listKey) {
    prevListKeyRef.current = listKey;
    if (isRowFocusedRef.current) {
      shouldRestoreFocusRef.current = true;
    }
  }

  useEffect(() => {
    if (!shouldRestoreFocusRef.current) return;
    shouldRestoreFocusRef.current = false;
    const timer = setTimeout(() => {
      firstItemRef.current?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [listKey]);

  useEffect(() => {
    if (!restoreFocusAnimeId) return;
    const timer = setTimeout(() => {
      const targetNode =
        items[0]?.animeId === restoreFocusAnimeId
          ? firstItemRef.current
          : restoreItemRef.current || firstItemRef.current;
      targetNode?.focus();
    }, 20);
    return () => clearTimeout(timer);
  }, [restoreFocusAnimeId, items]);

  return (
    <View style={styles.continueSection}>
      <Text style={styles.carouselTitle}>Continua a Guardare</Text>
      <SpatialNavigationNode orientation="horizontal">
        <TVMouseScrollArea horizontal showHoverArrows style={styles.continueScrollView}>
          {(scrollRef) => (
        <SpatialNavigationScrollView
          ref={scrollRef as any}
          horizontal
          key={listKey}
          offsetFromStart={20}
          style={styles.continueScrollView}
          contentContainerStyle={styles.continueStrip}
        >
          <SpatialNavigationView
            direction="horizontal"
            style={styles.continueRow}
          >
            {items.map((item, index) => (
              <TVFocusable
                key={`${item.animeId}-${index}`}
                autoFocus={Boolean(autoFocusFirst && index === 0)}
                focusRef={
                  index === 0
                    ? firstItemRef
                    : item.animeId === restoreFocusAnimeId
                      ? restoreItemRef
                      : undefined
                }
                onSelect={() => onResume(item)}
                onLongSelect={onRemove ? () => onRemove(item) : undefined}
                onFocus={() => {
                  isRowFocusedRef.current = true;
                  onFocus?.(item);
                }}
                onBlur={() => {
                  isRowFocusedRef.current = false;
                }}
                style={styles.continueCard}
                focusedStyle={styles.noOuterBorderFocused}
              >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.continueCardInner,
                    isFocused && styles.continueCardFocused,
                  ]}
                >
                  <Image
                    source={{ uri: item.thumbnail }}
                    style={styles.continueCardImage}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                  {item.isCaughtUp && (
                    <View style={styles.continueCaughtUpBadge}>
                      <TVBadge label="IN PARI" variant="success" size="sm" />
                    </View>
                  )}
                  <View style={styles.continueProgressBackground}>
                    <View
                      style={[
                        styles.continueProgressBar,
                        item.isCaughtUp && styles.continueProgressBarCaughtUp,
                        {
                          width: item.isCaughtUp
                            ? '100%'
                            : `${Math.min(100, Math.max(0, item.percentage))}%`,
                        },
                      ]}
                    />
                  </View>
                  <LinearGradient
                    colors={['transparent', theme.colors.scrimStrong]}
                    style={styles.continueOverlay}
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.65}
                      style={styles.continueTitle}
                    >
                      {item.title}
                    </Text>
                    {item.isCaughtUp ? (
                      <Text numberOfLines={1} style={styles.continueEpisodeCaughtUp}>
                        Ep. {item.episodeNumber} • IN PARI
                      </Text>
                    ) : (
                      <Text numberOfLines={1} style={styles.continueEpisode}>
                        Ep. {item.episodeNumber} • {item.percentage}%
                      </Text>
                    )}
                  </LinearGradient>
                </View>
              )}
            </TVFocusable>
          ))}
          {showRefreshCard && (
            <TVFocusable
              key="cw-refresh-caught-up"
              onSelect={onRefreshCaughtUp}
              onFocus={() => {
                isRowFocusedRef.current = true;
                if (items[0]) onFocus?.(items[0]);
              }}
              onBlur={() => {
                isRowFocusedRef.current = false;
              }}
              style={styles.continueRefreshCard}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.continueRefreshCardInner,
                    isFocused && styles.continueRefreshCardFocused,
                  ]}
                >
                  {isRefreshingCaughtUp ? (
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                  ) : (
                    <ArrowsClockwise
                      size={22}
                      color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                      weight="bold"
                    />
                  )}
                  <Text
                    style={[
                      styles.continueRefreshText,
                      isFocused && styles.continueRefreshTextFocused,
                    ]}
                  >
                    {isRefreshingCaughtUp ? 'CONTROLLO...' : 'VERIFICA USCITE'}
                  </Text>
                </View>
              )}
            </TVFocusable>
          )}
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
          )}
        </TVMouseScrollArea>
      </SpatialNavigationNode>
    </View>
  );
});

HomeContinueWatchingRow.displayName = "HomeContinueWatchingRow";
