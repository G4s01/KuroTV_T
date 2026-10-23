import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useRouter } from 'expo-router';
import { ClockCounterClockwise, Play } from 'phosphor-react-native';
import { SpatialNavigationScrollView } from 'react-tv-space-navigation';
import { Image } from 'expo-image';
import { TVScreen, TVFocusable } from '@/components';
import { AppStorage, WatchHistoryItem } from '@/services';

export const HistoryScreen: React.FC = () => {
  const router = useRouter();
  const { theme } = useUnistyles();
  const [history] = useState<WatchHistoryItem[]>(() => AppStorage.getWatchHistory());

  const handleResume = (item: WatchHistoryItem) => {
    router.push({
      pathname: '/player',
      params: {
        slug: item.animeId,
        episodeId: item.episodeId,
        episodeNumber: String(item.episodeNumber),
      },
    });
  };

  return (
    <TVScreen withSidebar>
      <SpatialNavigationScrollView
        offsetFromStart={20}
        contentContainerStyle={styles.container}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Cronologia di Visione</Text>
          <Text style={styles.subtitle}>
            {history.length} episodi guardati di recente
          </Text>
        </View>

        {history.length === 0 ? (
          <View style={styles.emptyContainer}>
            <ClockCounterClockwise size={64} color="#333333" weight="duotone" />
            <Text style={styles.emptyTitle}>Nessuna cronologia</Text>
            <Text style={styles.emptySubtitle}>
              Gli episodi che guardi verranno mostrati qui con il loro indicatore di
              avanzamento per consentirti di riprendere rapidamente la visione.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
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
                      <Text numberOfLines={1} style={styles.animeTitle}>
                        {item.title}
                      </Text>
                      <Text style={styles.episodeText}>
                        Episodio {item.episodeNumber}
                      </Text>

                      {/* Progress bar */}
                      <View style={styles.progressBarContainer}>
                        <View
                          style={[
                            styles.progressBarFill,
                            {
                              width: `${Math.min(
                                100,
                                item.progressPercent || 0,
                              )}%`,
                            },
                          ]}
                        />
                      </View>
                    </View>

                    <View style={styles.actionIcon}>
                      <Play
                        size={22}
                        weight={isFocused ? 'fill' : 'regular'}
                        color={isFocused ? theme.colors.primary : '#FFFFFF'}
                      />
                    </View>
                  </View>
                )}
              </TVFocusable>
            ))}
          </View>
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
  header: {
    marginBottom: theme.spacing.xl,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: theme.colors.textSecondary,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: 'bold',
  },
  emptySubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    maxWidth: 500,
    lineHeight: 22,
  },
  list: {
    gap: 12,
  },
  card: {
    height: 80,
  },
  cardInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141414',
    borderRadius: theme.radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    gap: 16,
  },
  cardInnerFocused: {
    borderColor: theme.colors.focusRing,
    backgroundColor: '#1E1E1E',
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
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  episodeText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 4,
    width: 200,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
  },
  actionIcon: {
    paddingRight: 8,
  },
}));
