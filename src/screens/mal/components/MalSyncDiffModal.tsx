import React, { useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import {
  CheckSquare,
  CloudArrowUp,
  EyeSlash,
  Square,
  Trash,
  X,
} from 'phosphor-react-native';
import {
  SpatialNavigationRoot,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { useUnistyles } from 'react-native-unistyles';
import { TVButton, TVConfirmModal, TVFocusable } from '@/components';
import type {
  MalDiffResult,
  MalSyncProposal,
  MalUnmappedLocalSeries,
} from '@/services';
import { formatProposalTransition } from '../helpers';
import { malStyles } from '../mal.styles';

export interface MalRemoveFromSyncTarget {
  animeIds: string[];
  malId?: number | null;
  keepEpisodesUpTo?: number;
  title: string;
}

interface MalSyncDiffModalProps {
  visible: boolean;
  diff: MalDiffResult | null;
  isApplying: boolean;
  onApply: (selectedProposals: MalSyncProposal[]) => void;
  onIgnoreAnime: (animeIds: string[], title: string) => void;
  onRemoveFromSync: (target: MalRemoveFromSyncTarget) => void;
  onOpenAnimeDetail: (series: MalUnmappedLocalSeries) => void;
  onClose: () => void;
}

interface MalSyncDiffContentProps {
  diff: MalDiffResult;
  isApplying: boolean;
  onApply: (selectedProposals: MalSyncProposal[]) => void;
  onIgnoreAnime: (animeIds: string[], title: string) => void;
  onRemoveFromSync: (target: MalRemoveFromSyncTarget) => void;
  onOpenAnimeDetail: (series: MalUnmappedLocalSeries) => void;
  onClose: () => void;
}

const MalSyncDiffContent: React.FC<MalSyncDiffContentProps> = ({
  diff,
  isApplying,
  onApply,
  onIgnoreAnime,
  onRemoveFromSync,
  onOpenAnimeDetail,
  onClose,
}) => {
  const { theme } = useUnistyles();

  const [selectedMalIds, setSelectedMalIds] = useState<Set<number>>(
    () => new Set(diff.proposals.map((p) => p.malId))
  );
  const [showUnmapped, setShowUnmapped] = useState(
    () => diff.proposals.length === 0 && diff.unmapped.length > 0
  );
  const [isConfirmApplyOpen, setIsConfirmApplyOpen] = useState(false);
  const [pendingIgnore, setPendingIgnore] = useState<{
    animeIds: string[];
    title: string;
  } | null>(null);
  const [pendingRemove, setPendingRemove] =
    useState<MalRemoveFromSyncTarget | null>(null);

  const proposals = diff.proposals;
  const unmappedLocal = diff.unmapped;

  const toggleProposal = (malId: number) => {
    setSelectedMalIds((prev) => {
      const next = new Set(prev);
      if (next.has(malId)) {
        next.delete(malId);
      } else {
        next.add(malId);
      }
      return next;
    });
  };

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedMalIds(new Set());
    } else {
      setSelectedMalIds(new Set(proposals.map((p) => p.malId)));
    }
  };

  const selectedList = proposals
    .filter((p) => selectedMalIds.has(p.malId))
    .map((p) => ({ ...p, selected: true }));
  const allSelected =
    proposals.length > 0 && selectedList.length === proposals.length;

  const modalActive = !isConfirmApplyOpen && !pendingIgnore && !pendingRemove;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isConfirmApplyOpen && !pendingIgnore && !pendingRemove && !isApplying) {
          onClose();
        }
      }}
    >
      <SpatialNavigationRoot isActive={modalActive}>
        <View style={malStyles.modalBackdrop}>
          <View style={[malStyles.modalCard, malStyles.modalCardWide]}>
            <SpatialNavigationView
              direction="vertical"
              style={malStyles.modalInnerStack}
            >
              <View style={malStyles.modalHeader}>
                <View style={malStyles.modalHeaderTitleBlock}>
                  <Text style={malStyles.modalTitle} numberOfLines={1}>
                    SINCRONIZZAZIONE APP - MYANIMELIST
                  </Text>
                  <Text style={malStyles.modalSubtitle} numberOfLines={1}>
                    {`${proposals.length} AGGIORNAMENTI PROPOSTI • ${unmappedLocal.length} SERIE NON ASSOCIATE`}
                  </Text>
                </View>
              </View>

              <SpatialNavigationView
                direction="horizontal"
                style={malStyles.diffSummaryRow}
              >
                {proposals.length > 0 && (
                  <TVButton
                    variant="secondary"
                    size="sm"
                    label={allSelected ? 'DESELEZIONA TUTTI' : 'SELEZIONA TUTTI'}
                    onSelect={handleToggleAll}
                  />
                )}

                {unmappedLocal.length > 0 && (
                  <TVButton
                    variant="secondary"
                    size="sm"
                    label={
                      showUnmapped
                        ? 'NASCONDI NON ASSOCIATE'
                        : `NON ASSOCIATE (${unmappedLocal.length})`
                    }
                    onSelect={() => setShowUnmapped((prev) => !prev)}
                  />
                )}
              </SpatialNavigationView>

              <ScrollView
                style={malStyles.modalScroll}
                contentContainerStyle={malStyles.modalScrollContent}
                showsVerticalScrollIndicator={false}
              >
                {proposals.length === 0 ? (
                  <Text style={malStyles.modalSubtitle}>
                    NESSUNA DIFFERENZA DA INVIARE A MYANIMELIST PER LE SERIE ASSOCIATE.
                  </Text>
                ) : (
                  <SpatialNavigationView
                    direction="vertical"
                    style={malStyles.optionGrid}
                  >
                    {proposals.map((proposal, idx) => {
                      const isSelected = selectedMalIds.has(proposal.malId);
                      return (
                        <SpatialNavigationView
                          key={`prop-${proposal.malId}`}
                          direction="horizontal"
                          style={malStyles.diffRowContainer}
                        >
                          <TVFocusable
                            autoFocus={idx === 0}
                            focusScale={1.01}
                            style={malStyles.diffToggleOuter}
                            focusedStyle={malStyles.noOuterBorderFocused}
                            onSelect={() => toggleProposal(proposal.malId)}
                            accessibilityLabel={`Seleziona ${proposal.title}`}
                          >
                            {({ isFocused }) => (
                              <View
                                style={[
                                  malStyles.diffToggleInner,
                                  isSelected && malStyles.diffToggleInnerSelected,
                                  isFocused && malStyles.diffToggleInnerFocused,
                                ]}
                              >
                                {isSelected ? (
                                  <CheckSquare
                                    size={20}
                                    color={theme.colors.primary}
                                    weight="fill"
                                  />
                                ) : (
                                  <Square
                                    size={20}
                                    color={theme.colors.textMuted}
                                    weight="bold"
                                  />
                                )}
                                <View style={malStyles.diffInfo}>
                                  <Text style={malStyles.diffTitle} numberOfLines={1}>
                                    {proposal.title}
                                  </Text>
                                  <Text style={malStyles.diffMeta} numberOfLines={1}>
                                    {formatProposalTransition(proposal)}
                                  </Text>
                                </View>
                              </View>
                            )}
                          </TVFocusable>

                          <TVButton
                            variant="ghost"
                            size="sm"
                            label="RIMUOVI"
                            icon={
                              <Trash
                                size={15}
                                color={theme.colors.error}
                                weight="bold"
                              />
                            }
                            onSelect={() => {
                              const keepEpisodesUpTo =
                                proposal.currentMalStatus === 'watching' &&
                                proposal.currentMalEpisodes > 0
                                  ? proposal.currentMalEpisodes
                                  : 0;
                              setPendingRemove({
                                animeIds: proposal.animeIds,
                                malId: proposal.malId,
                                keepEpisodesUpTo,
                                title: proposal.title,
                              });
                            }}
                          />

                          {proposal.animeIds.length > 0 && (
                            <TVButton
                              variant="ghost"
                              size="sm"
                              label="IGNORA"
                              icon={
                                <EyeSlash
                                  size={15}
                                  color={theme.colors.textSecondary}
                                  weight="bold"
                                />
                              }
                              onSelect={() =>
                                setPendingIgnore({
                                  animeIds: proposal.animeIds,
                                  title: proposal.title,
                                })
                              }
                            />
                          )}
                        </SpatialNavigationView>
                      );
                    })}
                  </SpatialNavigationView>
                )}

                {showUnmapped && unmappedLocal.length > 0 && (
                  <View>
                    <Text style={malStyles.modalSectionLabel}>
                      SERIE LOCALI NON ASSOCIATE
                    </Text>
                    <SpatialNavigationView
                      direction="vertical"
                      style={malStyles.optionGrid}
                    >
                      {unmappedLocal.map((series, uIdx) => (
                        <SpatialNavigationView
                          key={series.animeId}
                          direction="horizontal"
                          style={malStyles.diffRowContainer}
                        >
                          <TVFocusable
                            autoFocus={proposals.length === 0 && uIdx === 0}
                            focusScale={1.01}
                            style={malStyles.diffToggleOuter}
                            focusedStyle={malStyles.noOuterBorderFocused}
                            onSelect={() => onOpenAnimeDetail(series)}
                            accessibilityLabel={`Apri scheda ${series.title}`}
                          >
                            {({ isFocused }) => (
                              <View
                                style={[
                                  malStyles.diffToggleInner,
                                  isFocused && malStyles.diffToggleInnerFocused,
                                ]}
                              >
                                <View style={malStyles.diffInfo}>
                                  <Text style={malStyles.diffTitle} numberOfLines={1}>
                                    {series.title}
                                  </Text>
                                  <Text style={malStyles.diffMeta} numberOfLines={1}>
                                    {`${series.watchedEpisodes} EP VISTI IN APP • APRI SCHEDA PER ASSOCIARE`}
                                  </Text>
                                </View>
                              </View>
                            )}
                          </TVFocusable>

                          <TVButton
                            variant="ghost"
                            size="sm"
                            label="RIMUOVI"
                            icon={
                              <Trash
                                size={15}
                                color={theme.colors.error}
                                weight="bold"
                              />
                            }
                            onSelect={() =>
                              setPendingRemove({
                                animeIds: [series.animeId],
                                malId: null,
                                keepEpisodesUpTo: 0,
                                title: series.title,
                              })
                            }
                          />

                          <TVButton
                            variant="ghost"
                            size="sm"
                            label="IGNORA"
                            icon={
                              <EyeSlash
                                size={15}
                                color={theme.colors.textSecondary}
                                weight="bold"
                              />
                            }
                            onSelect={() =>
                              setPendingIgnore({
                                animeIds: [series.animeId],
                                title: series.title,
                              })
                            }
                          />
                        </SpatialNavigationView>
                      ))}
                    </SpatialNavigationView>
                  </View>
                )}
              </ScrollView>

              <SpatialNavigationView
                direction="horizontal"
                style={malStyles.modalFooterRow}
              >
                <TVButton
                  variant="secondary"
                  size="sm"
                  autoFocus={proposals.length === 0 && unmappedLocal.length === 0}
                  label="CHIUDI"
                  icon={<X size={15} color={theme.colors.text} weight="bold" />}
                  disabled={isApplying}
                  onSelect={onClose}
                />
                {proposals.length > 0 && (
                  <TVButton
                    variant="primary"
                    size="sm"
                    label={
                      isApplying
                        ? 'INVIO IN CORSO...'
                        : `INVIA A MAL (${selectedList.length})`
                    }
                    icon={
                      <CloudArrowUp
                        size={16}
                        color={theme.colors.textOnPrimary}
                        weight="bold"
                      />
                    }
                    disabled={isApplying || selectedList.length === 0}
                    onSelect={() => setIsConfirmApplyOpen(true)}
                  />
                )}
              </SpatialNavigationView>
            </SpatialNavigationView>
          </View>
        </View>
      </SpatialNavigationRoot>

      <TVConfirmModal
        visible={isConfirmApplyOpen}
        title="CONFERMA INVIO A MYANIMELIST"
        message={`Inviare ${selectedList.length} aggiornamenti selezionati su MyAnimeList?`}
        confirmLabel="INVIA"
        cancelLabel="ANNULLA"
        confirmVariant="primary"
        onConfirm={() => {
          setIsConfirmApplyOpen(false);
          onApply(selectedList);
        }}
        onCancel={() => setIsConfirmApplyOpen(false)}
      />

      <TVConfirmModal
        visible={Boolean(pendingRemove)}
        title="RIMUOVI DALLA CODA SYNC"
        message={
          pendingRemove
            ? pendingRemove.keepEpisodesUpTo && pendingRemove.keepEpisodesUpTo > 0
              ? `Rimuovere "${pendingRemove.title}" dalla coda di sync MAL eliminando il tracciamento locale oltre l'episodio ${pendingRemove.keepEpisodesUpTo} (già su MAL)? La serie non verrà ignorata.`
              : `Rimuovere "${pendingRemove.title}" dalla coda di sync MAL azzerando il tracciamento locale degli episodi visti? La serie non verrà ignorata.`
            : ''
        }
        confirmLabel="RIMUOVI"
        cancelLabel="ANNULLA"
        confirmVariant="danger"
        onConfirm={() => {
          if (pendingRemove) {
            onRemoveFromSync(pendingRemove);
          }
          setPendingRemove(null);
        }}
        onCancel={() => setPendingRemove(null)}
      />

      <TVConfirmModal
        visible={Boolean(pendingIgnore)}
        title="IGNORA SERIE NEL SYNC"
        message={
          pendingIgnore
            ? `Escludere "${pendingIgnore.title}" dalle proposte future di sincronizzazione MAL?`
            : ''
        }
        confirmLabel="IGNORA"
        cancelLabel="ANNULLA"
        confirmVariant="danger"
        onConfirm={() => {
          if (pendingIgnore) {
            onIgnoreAnime(pendingIgnore.animeIds, pendingIgnore.title);
          }
          setPendingIgnore(null);
        }}
        onCancel={() => setPendingIgnore(null)}
      />
    </Modal>
  );
};

export const MalSyncDiffModal: React.FC<MalSyncDiffModalProps> = ({
  visible,
  diff,
  isApplying,
  onApply,
  onIgnoreAnime,
  onRemoveFromSync,
  onOpenAnimeDetail,
  onClose,
}) => {
  if (!visible || !diff) return null;

  return (
    <MalSyncDiffContent
      diff={diff}
      isApplying={isApplying}
      onApply={onApply}
      onIgnoreAnime={onIgnoreAnime}
      onRemoveFromSync={onRemoveFromSync}
      onOpenAnimeDetail={onOpenAnimeDetail}
      onClose={onClose}
    />
  );
};
