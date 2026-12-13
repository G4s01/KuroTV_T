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
  CaretLeft,
  CaretRight,
  SquaresFour,
} from 'phosphor-react-native';
import { TVFocusable, TVBadge } from '@/components';
import type { Episode, VideoServer } from '@/types';
import type { EpisodeBatch } from '../helpers';
import { DetailEpisodeCard } from './DetailEpisodeCard';
import { DetailEpisodesSkeleton } from './DetailEpisodesSkeleton';
import { styles } from '../detail.styles';

export interface DetailEpisodesGridProps {
  isLoading?: boolean;
  activeEpisodes: Episode[];
  displayedEpisodes: Episode[];
  servers: VideoServer[];
  selectedServerId: string;
  onSelectServer: (serverId: string) => void;
  episodeBatches: EpisodeBatch[];
  activeBatchIndex: number;
  onSelectBatch: (index: number, focusEpisodeNumber?: number | null) => void;
  progressMap: Map<number, number>;
  episodeMetadataMap: Record<number, any>;
  backdropUrl: string | null | undefined;
  posterUrl: string | null | undefined;
  pendingFocusEpisodeNumber?: number | null;
  onEpisodeFocus: (episode: Episode) => void;
  onEpisodeSelect: (episode: Episode) => void;
  onClearFocusedEpisode: () => void;
}

export const DetailEpisodesGrid: React.FC<DetailEpisodesGridProps> = React.memo(({
  isLoading = false,
  activeEpisodes,
  displayedEpisodes,
  servers,
  selectedServerId,
  onSelectServer,
  episodeBatches,
  activeBatchIndex,
  onSelectBatch,
  progressMap,
  episodeMetadataMap,
  backdropUrl,
  posterUrl,
  pendingFocusEpisodeNumber = null,
  onEpisodeFocus,
  onEpisodeSelect,
  onClearFocusedEpisode,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const hasEpisodes = activeEpisodes.length > 0;

  const hasPrevBatch = activeBatchIndex > 0;
  const hasNextBatch = activeBatchIndex < episodeBatches.length - 1;
  const prevBatch = hasPrevBatch ? episodeBatches[activeBatchIndex - 1] : null;
  const nextBatch = hasNextBatch ? episodeBatches[activeBatchIndex + 1] : null;

  // Dynamic responsive grid calculation for episodes based on available viewport width (40% left / 60% right, 156+10 target)
  const { width: windowWidth } = useWindowDimensions();
  const sideButtonsOffset = episodeBatches.length > 1 ? 96 : 0;
  const availableGridWidth = Math.max(
    300,
    windowWidth * 0.60 - 88 - sideButtonsOffset,
  );
  const numColumns = Math.max(
    2,
    Math.min(6, Math.floor((availableGridWidth + 10) / (156 + 10))),
  );
  const cardWidth = Math.floor(
    (availableGridWidth - (numColumns - 1) * 10) / numColumns,
  );
  const cardHeight = Math.max(88, Math.round((cardWidth * 9) / 16));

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
              <SpatialNavigationView direction="horizontal" style={styles.serversRowInner}>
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
          <View style={styles.batchSelectorContainer}>
            <View style={styles.batchLabelRow}>
              <SquaresFour size={16} color={theme.colors.primary} />
              <Text style={styles.batchSelectorLabel}>Scaglioni:</Text>
              <TVBadge
                variant="default"
                size="sm"
                label={`${activeBatchIndex + 1} di ${episodeBatches.length}`}
              />
            </View>
            <View style={styles.batchTabsContainer}>
              <SpatialNavigationScrollView
                horizontal
                offsetFromStart={16}
                style={styles.batchTabsScrollView}
                contentContainerStyle={styles.batchTabsRow}
              >
                <SpatialNavigationView direction="horizontal" style={styles.batchTabsRowInner}>
                  {episodeBatches.map((batch, idx) => {
                    const isSelected = activeBatchIndex === idx;
                    return (
                      <TVFocusable
                        key={`batch-tab-${idx}-${batch.label}`}
                        accessibilityLabel={`Scaglione episodi ${batch.label}`}
                        onFocus={onClearFocusedEpisode}
                        onSelect={() => onSelectBatch(idx, batch.episodes[0]?.number)}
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
            </View>
          </View>
        )}
      </View>

      {/* Episode Grid, Skeleton/Loading State, or Empty State */}
      {isLoading ? (
        episodeBatches.length > 1 ? (
          <View style={styles.gridOuterContainer} pointerEvents="none">
            <View style={styles.batchSidePlaceholder} />
            <DetailEpisodesSkeleton
              numColumns={numColumns}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              rowsCount={2}
              label="Caricamento episodi in corso..."
            />
            <View style={styles.batchSidePlaceholder} />
          </View>
        ) : (
          <DetailEpisodesSkeleton
            numColumns={numColumns}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            rowsCount={2}
            label="Caricamento episodi in corso..."
          />
        )
      ) : !hasEpisodes ? (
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
        <SpatialNavigationView
          key={`episodes-grid-${activeBatchIndex}-outer`}
          direction="horizontal"
          style={styles.gridOuterContainer}
        >
          {/* Previous Batch Vertical Button (Left side of grid) */}
          {hasPrevBatch && prevBatch && (
            <TVFocusable
              onFocus={onClearFocusedEpisode}
              onSelect={() => {
                const prevIdx = activeBatchIndex - 1;
                const targetEp = episodeBatches[prevIdx]?.episodes[0]?.number ?? null;
                onSelectBatch(activeBatchIndex - 1, targetEp);
              }}
              style={styles.batchSideButton}
              focusedStyle={styles.noOuterBorderFocused}
              accessibilityLabel={`Scaglione precedente (PREC) ${prevBatch.label}`}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.batchSideButtonInner,
                    isFocused && styles.batchSideButtonInnerFocused,
                  ]}
                >
                  <CaretLeft
                    size={18}
                    weight="bold"
                    color={
                      isFocused
                        ? theme.colors.focusRing
                        : theme.colors.textMuted
                    }
                  />
                </View>
              )}
            </TVFocusable>
          )}
          {!hasPrevBatch && episodeBatches.length > 1 && (
            <View style={styles.batchSidePlaceholder} />
          )}

          <SpatialNavigationScrollView
            offsetFromStart={20}
            style={styles.panelScrollView}
            contentContainerStyle={styles.episodesGridContent}
          >
            <SpatialNavigationView
              direction="vertical"
              alignInGrid
              key={`episodes-grid-${activeBatchIndex}`}
              style={styles.episodesGrid}
            >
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
            </SpatialNavigationView>
          </SpatialNavigationScrollView>

          {!hasNextBatch && episodeBatches.length > 1 && (
            <View style={styles.batchSidePlaceholder} />
          )}
          {/* Next Batch Vertical Button (Right side of grid) */}
          {hasNextBatch && nextBatch && (
            <TVFocusable
              onFocus={onClearFocusedEpisode}
              onSelect={() => {
                const nextIdx = activeBatchIndex + 1;
                const targetEp = episodeBatches[nextIdx]?.episodes[0]?.number ?? null;
                onSelectBatch(activeBatchIndex + 1, targetEp);
              }}
              style={styles.batchSideButton}
              focusedStyle={styles.noOuterBorderFocused}
              accessibilityLabel={`Scaglione successivo (SUCC) ${nextBatch.label}`}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.batchSideButtonInner,
                    isFocused && styles.batchSideButtonInnerFocused,
                  ]}
                >
                  <CaretRight
                    size={18}
                    weight="bold"
                    color={
                      isFocused
                        ? theme.colors.focusRing
                        : theme.colors.textMuted
                    }
                  />
                </View>
              )}
            </TVFocusable>
          )}
        </SpatialNavigationView>
      )}
    </SpatialNavigationView>
  );
});

DetailEpisodesGrid.displayName = "DetailEpisodesGrid";
