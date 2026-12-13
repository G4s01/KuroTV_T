import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import {
  MagnifyingGlass,
  TelevisionSimple,
  Trash,
  WarningCircle,
  X,
} from 'phosphor-react-native';
import {
  SpatialNavigationRoot,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { useUnistyles } from 'react-native-unistyles';
import { TVButton, TVConfirmModal, TVFocusable } from '@/components';
import {
  clearMalPrimaryMapping,
  getMappingByMalId,
  resolveMalToAnimeWorld,
  searchAnimeWorldCandidatesForMalPicker,
  type MalAnimeListEntry,
  type MalPickerCandidate,
} from '@/services';
import { malStyles } from '../mal.styles';
import { MalFilterModal } from './MalFilterModal';

interface MalMatchPickerModalProps {
  visible: boolean;
  entry: MalAnimeListEntry | null;
  isRemapMode?: boolean;
  initialCandidates?: MalPickerCandidate[];
  onSelectCandidate: (
    entry: MalAnimeListEntry,
    candidate: MalPickerCandidate
  ) => Promise<void> | void;
  onMappingCleared: (malId: number) => void;
  onClose: () => void;
}

interface MalMatchPickerContentProps {
  entry: MalAnimeListEntry;
  isRemapMode: boolean;
  initialCandidates?: MalPickerCandidate[];
  onSelectCandidate: (
    entry: MalAnimeListEntry,
    candidate: MalPickerCandidate
  ) => Promise<void> | void;
  onMappingCleared: (malId: number) => void;
  onClose: () => void;
}

const MalMatchPickerContent: React.FC<MalMatchPickerContentProps> = ({
  entry,
  isRemapMode,
  initialCandidates,
  onSelectCandidate,
  onMappingCleared,
  onClose,
}) => {
  const { theme } = useUnistyles();

  const hasInitial = Boolean(initialCandidates && initialCandidates.length > 0);
  const [searchQuery, setSearchQuery] = useState(entry.title);
  const [candidates, setCandidates] = useState<MalPickerCandidate[]>(
    () => (hasInitial && initialCandidates ? initialCandidates : [])
  );
  const [isSearching, setIsSearching] = useState(!hasInitial);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isConfirmResetOpen, setIsConfirmResetOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasSavedMapping = Boolean(getMappingByMalId(entry.malId));

  const runSearch = async (query: string) => {
    const clean = query.trim();
    if (!clean) {
      setCandidates([]);
      return;
    }

    setIsSearching(true);
    setErrorMessage(null);
    try {
      const results = await searchAnimeWorldCandidatesForMalPicker(clean);
      setCandidates(results);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Errore nella ricerca su AnimeWorld.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (hasInitial) return;
    let cancelled = false;

    void resolveMalToAnimeWorld(entry, { forcePicker: true })
      .then((result) => {
        if (cancelled) return;
        if (result.status === 'needs_picker') {
          setCandidates(result.candidates);
          return;
        }
        return searchAnimeWorldCandidatesForMalPicker(entry.title).then(
          (fallbackResults) => {
            if (!cancelled) {
              setCandidates(fallbackResults);
            }
          }
        );
      })
      .catch((error) => {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Errore nella ricerca su AnimeWorld.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [entry, hasInitial]);

  const modalActive = !isSearchModalOpen && !isConfirmResetOpen;

  const handleChooseCandidate = async (candidate: MalPickerCandidate) => {
    if (selectingId) return;
    setSelectingId(candidate.id);
    setErrorMessage(null);
    try {
      await onSelectCandidate(entry, candidate);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Impossibile completare associazione AnimeWorld.'
      );
      setSelectingId(null);
    }
  };

  const handleConfirmReset = () => {
    setIsConfirmResetOpen(false);
    clearMalPrimaryMapping(entry.malId);
    onMappingCleared(entry.malId);
    onClose();
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isSearchModalOpen && !isConfirmResetOpen) {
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
                    {isRemapMode
                      ? 'CAMBIA ASSOCIAZIONE ANIMEWORLD'
                      : 'SELEZIONA CORRISPONDENZA ANIMEWORLD'}
                  </Text>
                  <Text style={malStyles.modalSubtitle} numberOfLines={1}>
                    {`MAL: ${entry.title} (ID ${entry.malId})`}
                  </Text>
                </View>
              </View>

              <SpatialNavigationView
                direction="horizontal"
                style={malStyles.diffSummaryRow}
              >
                <TVButton
                  variant="primary"
                  size="sm"
                  autoFocus={candidates.length === 0}
                  label={`CERCA: "${searchQuery}"`}
                  icon={
                    <MagnifyingGlass
                      size={16}
                      color={theme.colors.textOnPrimary}
                      weight="bold"
                    />
                  }
                  onSelect={() => setIsSearchModalOpen(true)}
                />
                {isSearching && (
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                )}
              </SpatialNavigationView>

              {!!errorMessage && (
                <View style={[malStyles.statusBanner, malStyles.statusBannerError]}>
                  <WarningCircle
                    size={18}
                    color={theme.colors.error}
                    weight="bold"
                  />
                  <Text style={malStyles.statusBannerText}>{errorMessage}</Text>
                </View>
              )}

              <ScrollView
                style={malStyles.modalScroll}
                contentContainerStyle={malStyles.modalScrollContent}
                showsVerticalScrollIndicator={false}
              >
                {!isSearching && candidates.length === 0 ? (
                  <Text style={malStyles.modalSubtitle}>
                    NESSUNA CORRISPONDENZA TROVATA SU ANIMEWORLD. PROVA UNA RICERCA DIVERSA.
                  </Text>
                ) : (
                  <SpatialNavigationView
                    direction="vertical"
                    style={malStyles.optionGrid}
                  >
                    {candidates.map((candidate, idx) => {
                      const isBusy = selectingId === candidate.id;
                      const audioLabel =
                        candidate.audio === 'ita' ? 'DOPPIATO ITA' : 'SUB ITA';
                      const exactLabel = candidate.exactMalMatch
                        ? ' • MATCH MAL VERIFICATO'
                        : '';
                      const episodesMeta = candidate.totalEpisodes
                        ? ` • ${candidate.totalEpisodes} EP`
                        : '';
                      const stateMeta =
                        candidate.state || candidate.status
                          ? ` • ${candidate.state || candidate.status}`
                          : '';

                      return (
                        <TVFocusable
                          key={candidate.id}
                          autoFocus={idx === 0}
                          focusScale={1.02}
                          style={malStyles.candidateOuter}
                          focusedStyle={malStyles.noOuterBorderFocused}
                          onSelect={() => {
                            void handleChooseCandidate(candidate);
                          }}
                          accessibilityLabel={`${candidate.title} ${audioLabel}`}
                        >
                          {({ isFocused }) => (
                            <View
                              style={[
                                malStyles.candidateInner,
                                isFocused && malStyles.candidateInnerFocused,
                              ]}
                            >
                              {candidate.thumbnail ? (
                                <Image
                                  source={{ uri: candidate.thumbnail }}
                                  style={malStyles.candidateThumb}
                                  contentFit="cover"
                                />
                              ) : (
                                <View style={malStyles.candidateThumb}>
                                  <View style={malStyles.cardPosterFallback}>
                                    <TelevisionSimple
                                      size={22}
                                      color={theme.colors.textMuted}
                                      weight="bold"
                                    />
                                  </View>
                                </View>
                              )}

                              <View style={malStyles.candidateInfo}>
                                <Text
                                  style={malStyles.candidateTitle}
                                  numberOfLines={2}
                                >
                                  {candidate.title}
                                </Text>
                                <Text style={malStyles.candidateMeta} numberOfLines={1}>
                                  {`${audioLabel}${episodesMeta}${stateMeta}${exactLabel}`}
                                </Text>
                              </View>

                              {isBusy && (
                                <ActivityIndicator
                                  size="small"
                                  color={theme.colors.primary}
                                />
                              )}
                            </View>
                          )}
                        </TVFocusable>
                      );
                    })}
                  </SpatialNavigationView>
                )}
              </ScrollView>

              <SpatialNavigationView
                direction="horizontal"
                style={malStyles.modalFooterRow}
              >
                {(hasSavedMapping || isRemapMode) && (
                  <TVButton
                    variant="danger"
                    size="sm"
                    label="RESETTA LINK"
                    icon={<Trash size={15} color={theme.colors.error} weight="bold" />}
                    onSelect={() => setIsConfirmResetOpen(true)}
                  />
                )}
                <TVButton
                  variant="secondary"
                  size="sm"
                  label="CHIUDI"
                  icon={<X size={15} color={theme.colors.text} weight="bold" />}
                  onSelect={onClose}
                />
              </SpatialNavigationView>
            </SpatialNavigationView>
          </View>
        </View>
      </SpatialNavigationRoot>

      <MalFilterModal
        visible={isSearchModalOpen}
        title="CERCA SU ANIMEWORLD"
        subtitle={`CORRISPONDENZA PER "${entry.title}"`}
        initialQuery={searchQuery}
        placeholder="TITOLO ANIME..."
        applyLabel="CERCA"
        onApply={(nextQuery) => {
          setIsSearchModalOpen(false);
          if (nextQuery) {
            setSearchQuery(nextQuery);
            void runSearch(nextQuery);
          }
        }}
        onClose={() => setIsSearchModalOpen(false)}
      />

      <TVConfirmModal
        visible={isConfirmResetOpen}
        title="RESETTA ASSOCIAZIONE"
        message={`Rimuovere l'associazione AnimeWorld salvata per "${entry.title}"?`}
        confirmLabel="RESETTA"
        cancelLabel="ANNULLA"
        confirmVariant="danger"
        onConfirm={handleConfirmReset}
        onCancel={() => setIsConfirmResetOpen(false)}
      />
    </Modal>
  );
};

export const MalMatchPickerModal: React.FC<MalMatchPickerModalProps> = ({
  visible,
  entry,
  isRemapMode = false,
  initialCandidates,
  onSelectCandidate,
  onMappingCleared,
  onClose,
}) => {
  if (!visible || !entry) return null;

  return (
    <MalMatchPickerContent
      key={`${entry.malId}-${isRemapMode ? 'remap' : 'pick'}`}
      entry={entry}
      isRemapMode={isRemapMode}
      initialCandidates={initialCandidates}
      onSelectCandidate={onSelectCandidate}
      onMappingCleared={onMappingCleared}
      onClose={onClose}
    />
  );
};
