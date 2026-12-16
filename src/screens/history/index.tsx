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
import { TVScreen, TVFocusable, ScreenHeader, TVConfirmModal, TVEmptyState, TVMouseScrollArea } from '@/components';
import { AppStorage, WatchHistoryItem } from '@/services';
import { formatWatchDateTime } from './helpers';

export const HistoryScreen: React.FC = () => {
  const router = useRouter();
  const isScreenFocused = useIsFocused();
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const [history, setHistory] = useState<WatchHistoryItem[]>(() => AppStorage.getWatchHistory());
  const [retentionDays, setRetentionDays] = useState<number>(() => AppStorage.getHistoryRetentionDays());
  const [historyToRemove, setHistoryToRemove] = useState<WatchHistoryItem | null>(null);

  useEffect(() => {
    const syncHistory = () => {
      setHistory(AppStorage.getWatchHistory());
      setRetentionDays(AppStorage.getHistoryRetentionDays());
    };
    const unsubscribeStorage = AppStorage.addStorageListener(syncHistory);
    const unsubscribeMutation = AppStorage.addMutationListener(syncHistory);
    return () => {
      unsubscribeStorage();
      unsubscribeMutation();
    };
  }, []);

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
        ...(item.dataId ? { dataId: item.dataId } : {}),
        ...(item.serverId ? { serverId: item.serverId } : {}),
      },
    });
  };

  const handleConfirmRemoveHistory = () => {
    if (!historyToRemove) return;
    AppStorage.removeWatchHistoryItem(
      historyToRemove.animeId,
      historyToRemove.episodeId,
      historyToRemove.episodeNumber,
    );
    setHistory(AppStorage.getWatchHistory());
    setHistoryToRemove(null);
  };

  return (
    <TVScreen
      withSidebar
      onBack={historyToRemove ? () => setHistoryToRemove(null) : undefined}
    >
      <TVMouseScrollArea fillContainer>
        {(scrollRef) => (
      <SpatialNavigationScrollView
        ref={scrollRef as any}
        offsetFromStart={110}
        contentContainerStyle={styles.container}
      >
        <ScreenHeader
          title="Cronologia di Visione"
          subtitle={
            retentionDays === -1
              ? 'Cronologia disattivata nelle Impostazioni'
              : `${history.length} episodi guardati di recente${
                  retentionDays > 0
                    ? ` • Cancellazione automatica dopo ${retentionDays} giorni`
                    : ' • Conservazione illimitata'
                }`
          }
        />

        {history.length === 0 ? (
          <TVEmptyState
            key="history-empty"
            icon={<ClockCounterClockwise size={52} color={theme.colors.border} weight="duotone" />}
            title="Nessuna cronologia"
            subtitle="Gli episodi che guardi verranno mostrati qui con il loro indicatore di avanzamento per consentirti di riprendere rapidamente la visione."
            actionLabel="Esplora Catalogo"
            onAction={() => router.push('/')}
          />
        ) : (
          <SpatialNavigationView
            direction="vertical"
            style={styles.list}
            key="history-list"
          >
            {history.map((item, index) => (
              <TVFocusable
                key={`${item.animeId}-${item.episodeNumber}`}
                autoFocus={index === 0}
                onSelect={() => handleResume(item)}
                onLongSelect={() => setHistoryToRemove(item)}
                style={styles.card}
                focusedStyle={styles.noOuterBorderFocused}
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
        )}
      </TVMouseScrollArea>

      {historyToRemove && (
        <TVConfirmModal
          visible={Boolean(historyToRemove)}
          title="Rimuovi dalla Cronologia"
          message={`Vuoi rimuovere "${historyToRemove.title} (Ep. ${historyToRemove.episodeNumber})" dalla cronologia di visione?`}
          confirmLabel="Rimuovi"
          confirmVariant="danger"
          onConfirm={handleConfirmRemoveHistory}
          onCancel={() => setHistoryToRemove(null)}
        />
      )}
    </TVScreen>
  );
};

const styles = StyleSheet.create((theme) => ({
  container: {
    paddingHorizontal: theme.spacing.screenHorizontal,
    paddingTop: theme.spacing.xl,
    paddingBottom: 60,
  },
  list: {
    gap: 12,
  },
  card: {
    height: 66,
    borderWidth: 0,
    borderColor: 'transparent',
  },
  noOuterBorderFocused: {
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  cardInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: 'transparent',
    gap: 14,
  },
  cardInnerFocused: {
    backgroundColor: theme.colors.focusCard,
    borderColor: theme.colors.focusRing,
  },
  thumbnailContainer: {
    width: 74,
    height: 46,
    borderRadius: theme.radius.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  info: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  animeTitle: {
    fontFamily: theme.typography.fontFamily,
    color: theme.colors.text,
    fontSize: 13,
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
    fontFamily: theme.typography.fontFamily,
    color: theme.colors.textSecondary,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  episodeText: {
    fontFamily: theme.typography.fontFamily,
    color: theme.colors.textSecondary,
    fontSize: 11,
    textTransform: 'uppercase',
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 2,
    width: 150,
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
