import React, { useState, useEffect } from 'react';
import { View, Text } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useRouter, useIsFocused } from 'expo-router';
import { ClockCounterClockwise, Play, Clock } from 'phosphor-react-native';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { Image } from 'expo-image';
import { TVScreen, TVFocusable, ScreenHeader } from '@/components';
import { AppStorage, WatchHistoryItem } from '@/services';
import { formatWatchDateTime } from './helpers';

export const HistoryScreen: React.FC = () => {
  const router = useRouter();
  const isScreenFocused = useIsFocused();
  const { theme } = useUnistyles();
  const [history, setHistory] = useState<WatchHistoryItem[]>(() => AppStorage.getWatchHistory());
  const [retentionDays, setRetentionDays] = useState<number>(() => AppStorage.getHistoryRetentionDays());

  useEffect(() => {
    if (!isScreenFocused) return;
    const timer = setTimeout(() => {
      setHistory(AppStorage.getWatchHistory());
      setRetentionDays(AppStorage.getHistoryRetentionDays());
    }, 0);
    return () => clearTimeout(timer);
  }, [isScreenFocused]);

  const handleResume = (item: WatchHistoryItem) => {
    router.push({
      pathname: '/player',
      params: {
        slug: item.animeId,
        episodeId: item.episodeId,
        episodeNumber: String(item.episodeNumber),
        title: item.title,
      },
    });
  };

  return (
    <TVScreen withSidebar>
      <SpatialNavigationScrollView
        offsetFromStart={110}
        contentContainerStyle={styles.container}
      >
        <ScreenHeader
          title="Cronologia di Visione"
          subtitle={`${history.length} episodi guardati di recente${
            retentionDays > 0 ? ` • Cancellazione automatica dopo ${retentionDays} giorni` : ' • Conservazione illimitata'
          }`}
        />

        {history.length === 0 ? (
          <View style={styles.emptyContainer}>
            <ClockCounterClockwise size={64} color={theme.colors.border} weight="duotone" />
            <Text style={styles.emptyTitle}>Nessuna cronologia</Text>
            <Text style={styles.emptySubtitle}>
              Gli episodi che guardi verranno mostrati qui con il loro indicatore di
              avanzamento per consentirti di riprendere rapidamente la visione.
            </Text>
            <TVFocusable
              autoFocus
              onSelect={() => router.push('/')}
              style={styles.emptyCta}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.emptyCtaInner,
                    isFocused && styles.emptyCtaInnerFocused,
                  ]}
                >
                  <Text
                    style={[
                      styles.emptyCtaText,
                      isFocused && styles.emptyCtaTextFocused,
                    ]}
                  >
                    Esplora Catalogo
                  </Text>
                </View>
              )}
            </TVFocusable>
          </View>
        ) : (
          <SpatialNavigationView direction="vertical" style={styles.list}>
            {history.map((item, index) => (
              <TVFocusable
                key={`${item.animeId}-${item.episodeNumber}`}
                autoFocus={index === 0}
                onSelect={() => handleResume(item)}
                style={styles.card}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.cardInner,
                      isFocused && styles.cardInnerFocused,
                    ]}
                  >
                    {item.thumbnail ? (
                      <View style={styles.thumbnailContainer}>
                        <Image
                          source={{ uri: item.thumbnail }}
                          style={styles.thumbnail}
                          contentFit="cover"
                          cachePolicy="disk"
                        />
                      </View>
                    ) : null}

                    <View style={styles.info}>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                        style={[styles.animeTitle, isFocused && styles.animeTitleFocused]}
                      >
                        {item.title}
                      </Text>
                      <View style={styles.metaRow}>
                        <Text style={styles.episodeText}>
                          Episodio {item.episodeNumber} • {item.isCompleted || item.progressPercent >= 90 ? 'Completato' : `${item.progressPercent}%`}
                        </Text>
                        {item.updatedAt ? (
                          <View style={styles.dateBadge}>
                            <Clock size={12} color={theme.colors.textSecondary} weight="bold" />
                            <Text style={styles.dateText}>
                              {formatWatchDateTime(item.updatedAt)}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.progressBarContainer}>
                        <View
                          style={[
                            styles.progressBarFill,
                            { width: `${Math.min(100, Math.max(0, item.progressPercent))}%` },
                          ]}
                        />
                      </View>
                    </View>

                    <View style={styles.playAction}>
                      <Play
                        size={22}
                        weight={isFocused ? 'fill' : 'regular'}
                        color={isFocused ? theme.colors.primary : theme.colors.textSecondary}
                      />
                    </View>
                  </View>
                )}
              </TVFocusable>
            ))}
          </SpatialNavigationView>
        )}
      </SpatialNavigationScrollView>
    </TVScreen>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingTop: theme.spacing.xl,
    paddingBottom: 60,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: theme.typography.subtitle.fontSize,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  emptySubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.body.fontSize,
    textAlign: 'center',
    maxWidth: 500,
    lineHeight: 24,
    textTransform: 'uppercase',
  },
  emptyCta: {
    marginTop: theme.spacing.lg,
  },
  emptyCtaInner: {
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 2,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaInnerFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
    borderWidth: 2,
  },
  emptyCtaText: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  emptyCtaTextFocused: {
    color: theme.colors.text,
  },
  list: {
    gap: 12,
  },
  card: {
    height: 86,
  },
  cardInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    gap: 16,
  },
  cardInnerFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
  },
  thumbnailContainer: {
    width: 90,
    height: 58,
    borderRadius: theme.radius.sm,
    overflow: 'hidden',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  info: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
  },
  animeTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  animeTitleFocused: {
    color: theme.colors.text,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    textTransform: 'uppercase',
  },
  episodeText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    textTransform: 'uppercase',
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 4,
    width: 200,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 2,
  },
  playAction: {
    paddingRight: 8,
  },
}));
