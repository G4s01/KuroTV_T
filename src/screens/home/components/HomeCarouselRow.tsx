import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { CalendarPlus } from 'phosphor-react-native';
import {
  SpatialNavigationNode,
  SpatialNavigationScrollView,
  SpatialNavigationView,
  type SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';
import { AnimeCard, TVFocusable, TVMouseScrollArea } from '@/components';
import type { AnimeItem } from '@/types';
import { styles } from '../home.styles';

export interface HomeCarouselRowProps {
  title: string;
  items: AnimeItem[];
  onSelect: (item: AnimeItem) => void;
  onFocus?: (item: AnimeItem) => void;
  onSeeAll?: () => void;
  seeAllLabel?: string;
  deferMount?: boolean;
}

export const HomeCarouselRow: React.FC<HomeCarouselRowProps> = React.memo(({
  title,
  items,
  onSelect,
  onFocus,
  onSeeAll,
  seeAllLabel,
  deferMount = false,
}) => {
  const { theme } = useUnistyles();

  const hasSeeAll = Boolean(onSeeAll);
  const firstItem = items[0];
  const listKey = useMemo(
    () =>
      `${items
        .slice(0, 25)
        .map((item) => item.id)
        .join('|')}__${hasSeeAll ? 'seeall' : 'noseeall'}`,
    [items, hasSeeAll],
  );

  const firstItemRef = useRef<SpatialNavigationNodeRef | null>(null);
  const isRowActiveRef = useRef(false);
  const prevListKeyRef = useRef(listKey);
  const shouldRestoreFocusRef = useRef(false);

  if (prevListKeyRef.current !== listKey) {
    prevListKeyRef.current = listKey;
    if (isRowActiveRef.current) {
      shouldRestoreFocusRef.current = true;
    }
  }

  useEffect(() => {
    if (!shouldRestoreFocusRef.current || deferMount) return;
    shouldRestoreFocusRef.current = false;
    const timer = setTimeout(() => {
      firstItemRef.current?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [listKey, deferMount]);

  if (deferMount) {
    return null;
  }

  return (
    <View style={styles.carouselSection}>
      <Text style={styles.carouselTitle}>{title}</Text>
      <SpatialNavigationNode
        orientation="horizontal"
        onActive={() => {
          isRowActiveRef.current = true;
        }}
        onInactive={() => {
          isRowActiveRef.current = false;
        }}
      >
      <TVMouseScrollArea horizontal showHoverArrows style={styles.carouselScrollView}>
        {(scrollRef) => (
      <SpatialNavigationScrollView
        ref={scrollRef as any}
        horizontal
        key={listKey}
        offsetFromStart={20}
        style={styles.carouselScrollView}
        contentContainerStyle={styles.carouselContent}
      >
        <SpatialNavigationView
          direction="horizontal"
          style={styles.carouselRow}
        >
          {items.slice(0, 25).map((item) => (
            <View key={item.id} style={styles.cardWrapper}>
              <AnimeCard
                item={item}
                onSelect={onSelect}
                onFocus={onFocus}
                focusRef={item === firstItem ? firstItemRef : undefined}
                width={150}
                height={220}
              />
            </View>
          ))}
          {onSeeAll && (
            <View style={styles.cardWrapper}>
              <TVFocusable
                onSelect={onSeeAll}
                style={styles.carouselSeeAllCard}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.carouselSeeAllCardInner,
                      isFocused && styles.continueRefreshCardFocused,
                    ]}
                  >
                    <CalendarPlus
                      size={28}
                      weight={isFocused ? 'fill' : 'regular'}
                      color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                    />
                    <Text
                      style={[
                        styles.continueRefreshText,
                        isFocused && styles.continueRefreshTextFocused,
                      ]}
                    >
                      {seeAllLabel || 'VEDI TUTTE'}
                    </Text>
                  </View>
                )}
              </TVFocusable>
            </View>
          )}
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
        )}
      </TVMouseScrollArea>
      </SpatialNavigationNode>
    </View>
  );
});

HomeCarouselRow.displayName = "HomeCarouselRow";
