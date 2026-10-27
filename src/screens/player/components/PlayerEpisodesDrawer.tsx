import React from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ListBullets,
  ArrowUp,
  TelevisionSimple,
  SkipBack,
  SkipForward,
  CheckCircle,
} from 'phosphor-react-native';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { TVBadge, TVFocusable } from '@/components';
import { getBatchRangeLabel } from '@/screens/detail/helpers';
import type { Episode } from '@/types';
import { styles } from '../player.styles';

export interface PlayerEpisodesDrawerProps {
  visible: boolean;
  displayAnimeTitle: string;
  detailEpisodes: Episode[];
  safeDrawerBatchIndex: number;
  totalDrawerBatches: number;
  visibleDrawerEpisodes: Episode[];
  currentEpisodeNumber: number;
  activeDrawerEpisode: Episode | null;
  activeDrawerThumbnail: string;
  activeDrawerTitle: string;
  activeDrawerSynopsis: string;
  activeDrawerDuration?: string;
  activeDrawerAirdate?: string;
  watchProgressMap: Map<number, boolean>;
  drawerMetadataMap: Record<number, any>;
  seriesFallbackThumbnail?: string;
  onClose: () => void;
  onSelectBatchIndex: (batchIndex: number) => void;
  onFocusEpisode: (episode: Episode) => void;
  onSelectEpisode: (episode: Episode) => void;
}

export const PlayerEpisodesDrawer: React.FC<PlayerEpisodesDrawerProps> = ({
  visible,
  displayAnimeTitle,
  detailEpisodes,
  safeDrawerBatchIndex,
  totalDrawerBatches,
  visibleDrawerEpisodes,
  currentEpisodeNumber,
  activeDrawerEpisode,
  activeDrawerThumbnail,
  activeDrawerTitle,
  activeDrawerSynopsis,
  activeDrawerDuration,
  activeDrawerAirdate,
  watchProgressMap,
  drawerMetadataMap,
  seriesFallbackThumbnail,
  onClose,
  onSelectBatchIndex,
  onFocusEpisode,
  onSelectEpisode,
}) => {
  const { theme } = useUnistyles();

  if (!visible) return null;

  return (
    <View style={styles.drawerOverlay}>
      <LinearGradient
        colors={[
          'transparent',
          theme.colors.overlay,
          theme.colors.background,
        ]}
        style={styles.drawerInner}
      >
        <SpatialNavigationView
          direction="vertical"
          key={`drawer-vertical-batch-${safeDrawerBatchIndex}`}
          style={{ flex: 1 }}
        >
          <View style={styles.drawerHeader}>
            <View style={styles.drawerTitleRow}>
              <ListBullets size={26} color={theme.colors.primary} weight="bold" />
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                adjustsFontSizeToFit
                minimumFontScale={0.65}
                style={styles.drawerTitle}
              >
                Episodi • {displayAnimeTitle}
                {totalDrawerBatches > 1
                  ? ` (${getBatchRangeLabel(detailEpisodes, safeDrawerBatchIndex, 20)} di ${detailEpisodes.length})`
                  : ''}
              </Text>
              {totalDrawerBatches > 1 && (
                <TVBadge
                  variant="primary"
                  size="sm"
                  label={`BATCH ${safeDrawerBatchIndex + 1}/${totalDrawerBatches}`}
                />
              )}
            </View>

            <TVFocusable
              onSelect={onClose}
              style={styles.drawerCloseIconBtn}
              focusedStyle={styles.drawerCloseIconBtnFocused}
            >
              {({ isFocused }) => (
                <View style={styles.iconButtonInner}>
                  <ArrowUp
                    size={20}
                    color={isFocused ? theme.colors.focusRing : theme.colors.text}
                    weight="bold"
                  />
                </View>
              )}
            </TVFocusable>
          </View>

          {/* Focused Episode Description & Preview Showcase Section */}
          {activeDrawerEpisode && (
            <View style={styles.drawerPreviewSection}>
              <View style={styles.drawerPreviewThumbContainer}>
                {activeDrawerThumbnail ? (
                  <Image
                    source={{ uri: activeDrawerThumbnail }}
                    style={styles.drawerPreviewThumb}
                    contentFit="cover"
                    cachePolicy="disk"
                  />
                ) : (
                  <View style={styles.drawerPreviewFallback}>
                    <TelevisionSimple size={36} color={theme.colors.textMuted} />
                  </View>
                )}
                <LinearGradient
                  colors={['transparent', theme.colors.overlay]}
                  style={styles.drawerPreviewGradient}
                />
              </View>

              <View style={styles.drawerPreviewInfo}>
                <View style={styles.drawerPreviewBadgesRow}>
                  <TVBadge
                    variant="primary"
                    size="sm"
                    label={`EPISODIO ${activeDrawerEpisode.number}`}
                  />
                  {activeDrawerDuration ? (
                    <TVBadge
                      variant="default"
                      size="sm"
                      label={activeDrawerDuration}
                    />
                  ) : null}
                  {activeDrawerAirdate ? (
                    <TVBadge
                      variant="subtle"
                      size="sm"
                      label={activeDrawerAirdate}
                    />
                  ) : null}
                  {activeDrawerEpisode.number === currentEpisodeNumber ? (
                    <TVBadge
                      variant="success"
                      size="sm"
                      label="IN RIPRODUZIONE"
                    />
                  ) : null}
                </View>

                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  adjustsFontSizeToFit
                  minimumFontScale={0.5}
                  style={styles.drawerPreviewTitle}
                >
                  {activeDrawerTitle}
                </Text>

                <Text numberOfLines={2} style={styles.drawerPreviewSynopsis}>
                  {activeDrawerSynopsis}
                </Text>
              </View>
            </View>
          )}

          <View style={{ flex: 1 }}>
            <SpatialNavigationScrollView
              horizontal
              offsetFromStart={30}
              style={styles.drawerScrollView}
              contentContainerStyle={styles.drawerEpisodesStrip}
            >
              <SpatialNavigationView direction="horizontal" style={styles.drawerEpisodesRow}>
              {/* Left batch card if not on the first batch */}
              {safeDrawerBatchIndex > 0 && (
                <TVFocusable
                  key="drawer-batch-prev"
                  onSelect={() => {
                    onSelectBatchIndex(Math.max(0, safeDrawerBatchIndex - 1));
                  }}
                  style={styles.drawerEpCard}
                  focusedStyle={styles.noOuterBorderFocused}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.drawerEpInner,
                        styles.drawerBatchCardInner,
                        isFocused && styles.drawerEpInnerFocused,
                      ]}
                    >
                      <SkipBack
                        size={28}
                        color={isFocused ? theme.colors.background : theme.colors.primary}
                        weight="bold"
                      />
                      <Text
                        style={[
                          styles.drawerBatchCardText,
                          isFocused && styles.drawerBatchCardTextFocused,
                        ]}
                      >
                        PREV
                      </Text>
                      <Text
                        style={[
                          styles.drawerBatchCardSubText,
                          isFocused && styles.drawerBatchCardTextFocused,
                        ]}
                      >
                        {getBatchRangeLabel(detailEpisodes, safeDrawerBatchIndex - 1, 20)}
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              )}

              {visibleDrawerEpisodes.map((ep) => {
                const isCurrent = ep.number === currentEpisodeNumber;
                const isWatched = Boolean(watchProgressMap.get(ep.number));
                const epThumb =
                  drawerMetadataMap[ep.number]?.thumbnail ||
                  ep.thumbnail ||
                  seriesFallbackThumbnail;

                return (
                  <TVFocusable
                    key={ep.id || String(ep.number)}
                    autoFocus={isCurrent}
                    onFocus={() => {
                      onFocusEpisode(ep);
                    }}
                    onSelect={() => onSelectEpisode(ep)}
                    style={styles.drawerEpCard}
                    focusedStyle={styles.noOuterBorderFocused}
                  >
                    {({ isFocused }) => (
                      <View
                        style={[
                          styles.drawerEpInner,
                          isCurrent && styles.drawerEpInnerActive,
                          isFocused && styles.drawerEpInnerFocused,
                        ]}
                      >
                        {epThumb ? (
                          <Image
                            source={{ uri: epThumb }}
                            style={styles.drawerEpImage}
                            contentFit="cover"
                          />
                        ) : (
                          <View style={styles.drawerEpFallback}>
                            <TelevisionSimple size={32} color={theme.colors.textMuted} />
                          </View>
                        )}

                        {isWatched && (
                          <View style={styles.watchedBadge}>
                            <CheckCircle size={14} color={theme.colors.success} weight="fill" />
                          </View>
                        )}

                        <LinearGradient
                          colors={['transparent', theme.colors.overlay]}
                          style={styles.drawerEpOverlay}
                        >
                          <Text numberOfLines={1} style={styles.drawerEpNumber}>Episodio {ep.number}</Text>
                          {isCurrent && (
                            <Text numberOfLines={1} style={styles.drawerEpCurrentText}>In riproduzione</Text>
                          )}
                        </LinearGradient>
                      </View>
                    )}
                  </TVFocusable>
                );
              })}

              {/* Right batch card if more episodes exist */}
              {(safeDrawerBatchIndex + 1) * 20 < detailEpisodes.length && (
                <TVFocusable
                  key="drawer-batch-next"
                  onSelect={() => {
                    onSelectBatchIndex(Math.min(totalDrawerBatches - 1, safeDrawerBatchIndex + 1));
                  }}
                  style={styles.drawerEpCard}
                  focusedStyle={styles.noOuterBorderFocused}
                >
                  {({ isFocused }) => (
                    <View
                      style={[
                        styles.drawerEpInner,
                        styles.drawerBatchCardInner,
                        isFocused && styles.drawerEpInnerFocused,
                      ]}
                    >
                      <SkipForward
                        size={28}
                        color={isFocused ? theme.colors.background : theme.colors.primary}
                        weight="bold"
                      />
                      <Text
                        style={[
                          styles.drawerBatchCardText,
                          isFocused && styles.drawerBatchCardTextFocused,
                        ]}
                      >
                        NEXT
                      </Text>
                      <Text
                        style={[
                          styles.drawerBatchCardSubText,
                          isFocused && styles.drawerBatchCardTextFocused,
                        ]}
                      >
                        {getBatchRangeLabel(detailEpisodes, safeDrawerBatchIndex + 1, 20)}
                      </Text>
                    </View>
                  )}
                </TVFocusable>
              )}
            </SpatialNavigationView>
          </SpatialNavigationScrollView>
        </View>
      </SpatialNavigationView>
    </LinearGradient>
  </View>
  );
};
