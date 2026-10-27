import React, { useMemo } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import {
  HardDrives,
  CheckCircle,
  CaretUp,
  CaretDown,
} from 'phosphor-react-native';
import { TVFocusable, TVBadge } from '@/components';
import type { Episode, VideoServer } from '@/types';
import type { EpisodeBatch } from '../helpers';
import { DetailEpisodeCard } from './DetailEpisodeCard';
import { styles } from '../detail.styles';

export interface DetailEpisodesGridProps {
  activeEpisodes: Episode[];
  displayedEpisodes: Episode[];
  servers: VideoServer[];
  selectedServerId: string;
  onSelectServer: (serverId: string) => void;
  episodeBatches: EpisodeBatch[];
  activeBatchIndex: number;
  onSelectBatch: (index: number) => void;
  loadedBatchesCount: number;
  hasEarlierBatches: boolean;
  prevBatch: EpisodeBatch | null;
  onLoadEarlierEpisodes: () => void;
  hasMoreNextBatches: boolean;
  nextBatch: EpisodeBatch | null;
  onLoadMoreEpisodes: () => void;
  progressMap: Map<number, number>;
  episodeMetadataMap: Record<number, any>;
  backdropUrl: string | null | undefined;
  posterUrl: string | null | undefined;
  pendingFocusEpisodeNumber: number | null;
  onEpisodeFocus: (episode: Episode) => void;
  onEpisodeSelect: (episode: Episode) => void;
  onClearFocusedEpisode: () => void;
}

export const DetailEpisodesGrid: React.FC<DetailEpisodesGridProps> = ({
  activeEpisodes,
  displayedEpisodes,
  servers,
  selectedServerId,
  onSelectServer,
  episodeBatches,
  activeBatchIndex,
  onSelectBatch,
  loadedBatchesCount,
  hasEarlierBatches,
  prevBatch,
  onLoadEarlierEpisodes,
  hasMoreNextBatches,
  nextBatch,
  onLoadMoreEpisodes,
  progressMap,
  episodeMetadataMap,
  backdropUrl,
  posterUrl,
  pendingFocusEpisodeNumber,
  onEpisodeFocus,
  onEpisodeSelect,
  onClearFocusedEpisode,
}) => {
  const { theme } = useUnistyles();
  const hasEpisodes = activeEpisodes.length > 0;

  // Dynamic responsive grid calculation for episodes based on available viewport width
  const { width: windowWidth } = useWindowDimensions();
  const availableGridWidth = Math.max(300, windowWidth * 0.58 - 120);
  const numColumns = Math.max(
    2,
    Math.min(6, Math.floor((availableGridWidth + 12) / (180 + 12))),
  );
  const cardWidth = Math.floor(
    (availableGridWidth - (numColumns - 1) * 12) / numColumns,
  );
  const cardHeight = Math.max(105, Math.round((cardWidth * 9) / 16));

  // Chunk episodes into responsive columns per row for flawless 2D spatial navigation
  const episodeRows = useMemo(() => {
    const rows: Episode[][] = [];
    for (let i = 0; i < displayedEpisodes.length; i += numColumns) {
      rows.push(displayedEpisodes.slice(i, i + numColumns));
    }
    return rows;
  }, [displayedEpisodes, numColumns]);

  return (
    <SpatialNavigationView direction="vertical" style={styles.rightPanel}>
      {/* Header & Server Selector */}
      <View style={styles.rightHeader}>
        <View style={styles.episodesCountRow}>
          <Text style={styles.rightPanelTitle}>Episodi</Text>
          <Text style={styles.episodesTotalBadge}>
            {activeEpisodes.length}{' '}
            {activeEpisodes.length === 1 ? 'totale' : 'totali'}
          </Text>
        </View>

        {/* Server Selector Tabs (Rule 14: only rendered if servers.length > 1) */}
        {servers.length > 1 && (
          <View style={styles.serverSelectorContainer}>
            <View style={styles.serverLabelRow}>
              <HardDrives size={16} color={theme.colors.primary} />
              <Text style={styles.serverSelectorLabel}>Server Video:</Text>
              <TVBadge
                variant="default"
                size="sm"
                label={`${servers.length} disponibili`}
              />
            </View>
            <SpatialNavigationScrollView
              horizontal
              offsetFromStart={16}
              style={styles.horizontalScrollView}
              contentContainerStyle={styles.serversRow}
            >
              <SpatialNavigationView direction="horizontal">
                {servers.map((server) => {
                  const isSelected = selectedServerId === server.id;
                  return (
                    <TVFocusable
                      key={server.id}
                      onFocus={onClearFocusedEpisode}
                      onSelect={() => onSelectServer(server.id)}
                      style={[
                        styles.serverPill,
                        isSelected && styles.serverPillSelected,
                      ]}
                    >
                      {({ isFocused }) => (
                        <View style={styles.serverPillInner}>
                          {isSelected ? (
                            <CheckCircle
                              size={14}
                              weight="fill"
                              color={theme.colors.primary}
                            />
                          ) : (
                            <View style={styles.unselectedDot} />
                          )}
                          <Text
                            style={[
                              styles.serverPillText,
                              isSelected && styles.serverPillTextSelected,
                              isFocused && styles.serverPillTextFocused,
                            ]}
                          >
                            {server.name}
                          </Text>
                        </View>
                      )}
                    </TVFocusable>
                  );
                })}
              </SpatialNavigationView>
            </SpatialNavigationScrollView>
          </View>
        )}

        {/* Episode Batch Tabs (Scaglioni: 1-20, 21-40, etc.) */}
        {episodeBatches.length > 1 && (
          <SpatialNavigationScrollView
            horizontal
            offsetFromStart={16}
            style={styles.horizontalScrollView}
            contentContainerStyle={styles.batchTabsRow}
          >
            <SpatialNavigationView direction="horizontal">
              {episodeBatches.map((batch, idx) => {
                const isSelected = activeBatchIndex === idx;
                return (
                  <TVFocusable
                    key={batch.label}
                    onFocus={onClearFocusedEpisode}
                    onSelect={() => onSelectBatch(idx)}
                    style={[
                      styles.batchTab,
                      isSelected && styles.batchTabSelected,
                    ]}
                  >
                    {({ isFocused }) => (
                      <Text
                        style={[
                          styles.batchTabText,
                          isSelected && styles.batchTabTextSelected,
                          isFocused && styles.batchTabTextFocused,
                        ]}
                      >
                        {batch.label}
                      </Text>
                    )}
                  </TVFocusable>
                );
              })}
            </SpatialNavigationView>
          </SpatialNavigationScrollView>
        )}
      </View>

      {/* Episode Grid or Empty State */}
      {!hasEpisodes ? (
        <View style={styles.emptyEpisodesContainer}>
          <Text style={styles.emptyEpisodesTitle}>
            Nessun episodio disponibile
          </Text>
          <Text style={styles.emptyEpisodesSubtitle}>
            {servers.length > 1
              ? 'Prova a selezionare un altro server video in alto.'
              : 'Gli episodi per questo contenuto non sono al momento disponibili.'}
          </Text>
        </View>
      ) : (
        <SpatialNavigationScrollView
          offsetFromStart={20}
          style={styles.panelScrollView}
          contentContainerStyle={styles.episodesGridContent}
        >
          <SpatialNavigationView
            direction="vertical"
            key={`episodes-grid-${activeBatchIndex}-${loadedBatchesCount}`}
            style={styles.episodesGrid}
          >
            {/* Previous episodes button if scrolled down from a later batch */}
            {hasEarlierBatches && (
              <SpatialNavigationView
                direction="horizontal"
                style={styles.loadMoreRow}
              >
                <TVFocusable
                  onFocus={onClearFocusedEpisode}
                  onSelect={onLoadEarlierEpisodes}
                  style={styles.loadMoreButton}
                  focusedStyle={styles.noOuterBorderFocused}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.loadMoreInner,
                        isFocused && styles.loadMoreInnerFocused,
                      ]}
                    >
                      <CaretUp
                        size={18}
                        color={
                          isFocused
                            ? theme.colors.background
                            : theme.colors.primary
                        }
                        weight="bold"
                      />
                      <Text
                        style={[
                          styles.loadMoreText,
                          isFocused && styles.loadMoreTextFocused,
                        ]}
                      >
                        CARICA EPISODI PRECEDENTI ({prevBatch?.label})
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              </SpatialNavigationView>
            )}

            {episodeRows.map((row, rIdx) => (
              <SpatialNavigationView
                key={`ep-row-${rIdx}`}
                direction="horizontal"
                style={styles.episodeRow}
              >
                {row.map((episode) => {
                  const progressPercent = progressMap.get(episode.number);
                  const epMeta = episodeMetadataMap[episode.number];
                  const epThumbnail =
                    epMeta?.thumbnail ||
                    episode.thumbnail ||
                    backdropUrl ||
                    posterUrl ||
                    null;
                  const epTitle =
                    epMeta?.title ||
                    episode.title ||
                    `Episodio ${episode.number}`;

                  const isAutoFocusTarget =
                    pendingFocusEpisodeNumber !== null &&
                    episode.number === pendingFocusEpisodeNumber;

                  return (
                    <DetailEpisodeCard
                      key={episode.id || `ep-${episode.number}`}
                      episode={episode}
                      cardWidth={cardWidth}
                      cardHeight={cardHeight}
                      isAutoFocusTarget={isAutoFocusTarget}
                      progressPercent={progressPercent}
                      epThumbnail={epThumbnail}
                      epTitle={epTitle}
                      onFocus={onEpisodeFocus}
                      onSelect={onEpisodeSelect}
                    />
                  );
                })}
              </SpatialNavigationView>
            ))}

            {/* Next episodes button as you scroll down */}
            {hasMoreNextBatches && (
              <SpatialNavigationView
                direction="horizontal"
                style={styles.loadMoreRow}
              >
                <TVFocusable
                  onFocus={onClearFocusedEpisode}
                  onSelect={onLoadMoreEpisodes}
                  style={styles.loadMoreButton}
                  focusedStyle={styles.noOuterBorderFocused}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.loadMoreInner,
                        isFocused && styles.loadMoreInnerFocused,
                      ]}
                    >
                      <CaretDown
                        size={18}
                        color={
                          isFocused
                            ? theme.colors.background
                            : theme.colors.primary
                        }
                        weight="bold"
                      />
                      <Text
                        style={[
                          styles.loadMoreText,
                          isFocused && styles.loadMoreTextFocused,
                        ]}
                      >
                        CARICA ALTRI EPISODI ({nextBatch?.label}) •{' '}
                        {Math.max(
                          0,
                          activeEpisodes.length -
                            (activeBatchIndex * 20 + displayedEpisodes.length),
                        )}{' '}
                        RIMANENTI
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              </SpatialNavigationView>
            )}
          </SpatialNavigationView>
        </SpatialNavigationScrollView>
      )}
    </SpatialNavigationView>
  );
};
