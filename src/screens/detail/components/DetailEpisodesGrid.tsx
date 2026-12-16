import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
  type SpatialNavigationNodeRef,
} from 'react-tv-space-navigation';
import {
  HardDrives,
  CheckCircle,
  CaretLeft,
  CaretRight,
  SquaresFour,
} from 'phosphor-react-native';
import { TVFocusable, TVBadge, TVMouseScrollArea } from '@/components';
import type { Episode, VideoServer } from '@/types';
import type { EpisodeBatch } from '../helpers';
import { DetailEpisodeCard } from './DetailEpisodeCard';
import { DetailEpisodesSkeleton } from './DetailEpisodesSkeleton';
import { styles } from '../detail.styles';

export type DetailPaginationFocusTarget = 'prev' | 'next' | null;

export interface DetailEpisodesGridProps {
  isLoading?: boolean;
  activeEpisodes: Episode[];
  displayedEpisodes: Episode[];
  servers: VideoServer[];
  selectedServerId: string;
  onSelectServer: (serverId: string) => void;
  episodeBatches: EpisodeBatch[];
  activeBatchIndex: number;
  onSelectBatch: (
    index: number,
    focusEpisodeNumber?: number | null,
    source?: 'prev' | 'next',
  ) => void;
  progressMap: Map<number, number>;
  episodeMetadataMap: Record<number, any>;
  backdropUrl: string | null | undefined;
  posterUrl: string | null | undefined;
  pendingFocusEpisodeNumber?: number | null;
  pendingPaginationFocus?: DetailPaginationFocusTarget;
  onEpisodeFocus: (episode: Episode) => void;
  onEpisodeSelect: (episode: Episode) => void;
  onClearFocusedEpisode: () => void;
  onClearPaginationFocus?: () => void;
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
  pendingPaginationFocus = null,
  onEpisodeFocus,
  onEpisodeSelect,
  onClearFocusedEpisode,
  onClearPaginationFocus,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;
  const hasEpisodes = activeEpisodes.length > 0;

  const prevButtonRef = useRef<SpatialNavigationNodeRef | null>(null);
  const nextButtonRef = useRef<SpatialNavigationNodeRef | null>(null);
  const isRailTransitionRef = useRef<boolean>(false);

  const showPagination = episodeBatches.length > 1;
  const hasPrevBatch = activeBatchIndex > 0;
  const hasNextBatch = activeBatchIndex < episodeBatches.length - 1;
  const prevBatch = hasPrevBatch ? episodeBatches[activeBatchIndex - 1] : null;
  const nextBatch = hasNextBatch ? episodeBatches[activeBatchIndex + 1] : null;

  useEffect(() => {
    if (!pendingPaginationFocus || !showPagination) {
      isRailTransitionRef.current = false;
      return;
    }
    const targetRef =
      pendingPaginationFocus === 'next'
        ? hasNextBatch
          ? nextButtonRef
          : hasPrevBatch
            ? prevButtonRef
            : null
        : hasPrevBatch
          ? prevButtonRef
          : hasNextBatch
            ? nextButtonRef
            : null;
    if (!targetRef) {
      isRailTransitionRef.current = false;
      return;
    }
    try {
      targetRef.current?.focus();
    } catch {
      // Node registration may still be flushing; deferred focus below handles it
    }
    const timer = setTimeout(() => {
      try {
        targetRef.current?.focus();
      } catch {
        // Ignore if unmounted
      } finally {
        isRailTransitionRef.current = false;
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [activeBatchIndex, hasPrevBatch, hasNextBatch, showPagination, pendingPaginationFocus]);

  const handleEpisodeCardFocus = useCallback(
    (episode: Episode) => {
      if (isRailTransitionRef.current) return;
      onEpisodeFocus(episode);
    },
    [onEpisodeFocus],
  );

  const handleHeaderControlFocus = useCallback(() => {
    if (!isRailTransitionRef.current) {
      onClearPaginationFocus?.();
    }
    onClearFocusedEpisode();
  }, [onClearFocusedEpisode, onClearPaginationFocus]);

  const handleRailButtonFocus = useCallback(() => {
    isRailTransitionRef.current = false;
    onClearFocusedEpisode();
  }, [onClearFocusedEpisode]);

  const handleSelectRailBatch = useCallback(
    (nextIndex: number, source: 'prev' | 'next') => {
      isRailTransitionRef.current = true;
      onSelectBatch(nextIndex, null, source);
    },
    [onSelectBatch],
  );

  // Dynamic responsive grid calculation for episodes based on available viewport width (40% left / 60% right, 156+10 target)
  const { width: windowWidth } = useWindowDimensions();
  const railOffset = showPagination ? 64 : 0;
  const availableGridWidth = Math.max(
    300,
    windowWidth * 0.60 - 88 - railOffset,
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

  const autoFocusPrev =
    pendingPaginationFocus === 'prev'
      ? hasPrevBatch
      : pendingPaginationFocus === 'next' && !hasNextBatch && hasPrevBatch;
  const autoFocusNext =
    pendingPaginationFocus === 'next'
      ? hasNextBatch
      : pendingPaginationFocus === 'prev' && !hasPrevBatch && hasNextBatch;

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
            <TVMouseScrollArea horizontal showHoverArrows style={styles.horizontalScrollView}>
              {(scrollRef) => (
            <SpatialNavigationScrollView
              ref={scrollRef as any}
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
                      onFocus={handleHeaderControlFocus}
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
              )}
            </TVMouseScrollArea>
          </View>
        )}

        {/* Episode Batch Tabs (Scaglioni: 1-20, 21-40, etc.) */}
        {showPagination && (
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
              <TVMouseScrollArea horizontal showHoverArrows style={styles.batchTabsScrollView}>
                {(scrollRef) => (
              <SpatialNavigationScrollView
                ref={scrollRef as any}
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
                        onFocus={handleHeaderControlFocus}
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
                )}
              </TVMouseScrollArea>
            </View>
          </View>
        )}
      </View>

      {/* Episode Grid, Skeleton/Loading State, or Empty State */}
      {isLoading ? (
        showPagination ? (
          <View style={styles.gridOuterContainer} pointerEvents="none">
            <DetailEpisodesSkeleton
              numColumns={numColumns}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
              rowsCount={2}
              label="Caricamento episodi in corso..."
            />
            <View style={styles.pageRailPlaceholder} />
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
          key="detail-episodes-outer"
          direction="horizontal"
          style={styles.gridOuterContainer}
        >
          {/* Persistent slot keeps LRUD child order [episodesSlot (0), pageRail (1)] across batch remounts */}
          <SpatialNavigationView
            key="detail-episodes-slot"
            direction="vertical"
            style={styles.episodesSlot}
          >
            <TVMouseScrollArea fillContainer>
              {(scrollRef) => (
            <SpatialNavigationScrollView
              ref={scrollRef as any}
              key={`episodes-scroll-b${activeBatchIndex}`}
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
                        !pendingPaginationFocus &&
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
                          onFocus={handleEpisodeCardFocus}
                          onSelect={onEpisodeSelect}
                        />
                      );
                    })}
                  </SpatialNavigationView>
                ))}
              </SpatialNavigationView>
            </SpatialNavigationScrollView>
              )}
            </TVMouseScrollArea>
          </SpatialNavigationView>

          {showPagination && (
            <SpatialNavigationView
              key={`detail-pagination-${hasPrevBatch ? 'p' : 'np'}-${hasNextBatch ? 'n' : 'nn'}`}
              direction="vertical"
              style={styles.pageRail}
            >
              {hasPrevBatch && prevBatch && (
                <TVFocusable
                  focusRef={prevButtonRef}
                  autoFocus={autoFocusPrev}
                  focusScale={1.03}
                  accessibilityLabel={`Scaglione precedente (${activeBatchIndex} di ${episodeBatches.length}: ${prevBatch.label})`}
                  onFocus={handleRailButtonFocus}
                  onSelect={() => handleSelectRailBatch(activeBatchIndex - 1, 'prev')}
                  style={styles.pageRailButton}
                  focusedStyle={styles.noOuterBorderFocused}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.pageRailButtonInner,
                        isFocused && styles.pageRailButtonInnerFocused,
                      ]}
                    >
                      <CaretLeft
                        size={18}
                        weight="bold"
                        color={isFocused ? theme.colors.focusRing : theme.colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.pageRailButtonText,
                          isFocused && styles.pageRailButtonTextFocused,
                        ]}
                      >
                        PREC
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              )}

              <View
                style={styles.pageRailCounter}
                accessibilityLabel={`SCAGLIONE ${activeBatchIndex + 1} DI ${episodeBatches.length}`}
              >
                <Text style={styles.pageRailCounterCurrent}>{activeBatchIndex + 1}</Text>
                <View style={styles.pageRailDivider} />
                <Text style={styles.pageRailCounterTotal}>{episodeBatches.length}</Text>
              </View>

              {hasNextBatch && nextBatch && (
                <TVFocusable
                  focusRef={nextButtonRef}
                  autoFocus={autoFocusNext}
                  focusScale={1.03}
                  accessibilityLabel={`Scaglione successivo (${activeBatchIndex + 2} di ${episodeBatches.length}: ${nextBatch.label})`}
                  onFocus={handleRailButtonFocus}
                  onSelect={() => handleSelectRailBatch(activeBatchIndex + 1, 'next')}
                  style={styles.pageRailButton}
                  focusedStyle={styles.noOuterBorderFocused}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.pageRailButtonInner,
                        styles.pageRailNextInner,
                        isFocused && styles.pageRailButtonInnerFocused,
                      ]}
                    >
                      <CaretRight
                        size={18}
                        weight="bold"
                        color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                      />
                      <Text
                        style={[
                          styles.pageRailButtonText,
                          styles.pageRailNextText,
                          isFocused && styles.pageRailButtonTextFocused,
                        ]}
                      >
                        SUCC
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              )}
            </SpatialNavigationView>
          )}
        </SpatialNavigationView>
      )}
    </SpatialNavigationView>
  );
});

DetailEpisodesGrid.displayName = "DetailEpisodesGrid";
