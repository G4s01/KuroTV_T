import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, WarningCircle } from 'phosphor-react-native';
import { useUnistyles } from 'react-native-unistyles';
import { MalIcon, TVEmptyState, TVScreen } from '@/components';
import {
  AppStorage,
  MalAuthService,
  MalClient,
  MalSyncService,
  addMalDataListener,
  addMalIgnoredAnimeIds,
  addMalSettingsListener,
  getLocalCompletedEpisodesForAnime,
  getMalIdMapStore,
  getMalLastSyncTime,
  getMalListCache,
  getMappingByMalId,
  resolveMalToAnimeWorld,
  setManualAnimeMalMapping,
  type MalAnimeListEntry,
  type MalDiffResult,
  type MalIdMappingByAnimeId,
  type MalIdMappingByMalId,
  type MalListStatusValue,
  type MalPickerCandidate,
  type MalSortOption,
  type MalSyncProposal,
  type MalUnmappedLocalSeries,
} from '@/services';
import {
  MalAnimeGrid,
  MalAppBar,
  MalControlsBar,
  MalFilterModal,
  MalMatchPickerModal,
  MalSyncDiffModal,
  type MalPaginationFocusTarget,
  type MalRemoveFromSyncTarget,
} from './components';
import {
  SORT_CYCLE,
  filterMalEntries,
  sortMalEntries,
} from './helpers';
import { malStyles } from './mal.styles';

interface BannerState {
  tone: 'success' | 'warning' | 'error';
  text: string;
}

export function MalScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { theme } = useUnistyles();

  const [authStatus, setAuthStatus] = useState(() => MalAuthService.getStatus());
  const [activeTab, setActiveTab] = useState<MalListStatusValue>('watching');
  const [sortBy, setSortBy] = useState<MalSortOption>('recent');
  const [filterQuery, setFilterQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pendingPaginationFocus, setPendingPaginationFocus] =
    useState<MalPaginationFocusTarget>(null);

  const [pendingCount, setPendingCount] = useState(() =>
    MalSyncService.getPendingUpdatesCount()
  );
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(() =>
    getMalLastSyncTime()
  );
  const [storageRevision, setStorageRevision] = useState(0);

  const [resolvingMalId, setResolvingMalId] = useState<number | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isApplyingSync, setIsApplyingSync] = useState(false);
  const [banner, setBanner] = useState<BannerState | null>(null);

  // Modal States
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [pickerState, setPickerState] = useState<{
    entry: MalAnimeListEntry;
    remap: boolean;
    initialCandidates?: MalPickerCandidate[];
  } | null>(null);
  const [syncDiff, setSyncDiff] = useState<MalDiffResult | null>(null);
  const [isDiffModalOpen, setIsDiffModalOpen] = useState(false);

  const bannerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showBanner = useCallback((next: BannerState) => {
    setBanner(next);
    if (bannerTimeoutRef.current) {
      clearTimeout(bannerTimeoutRef.current);
    }
    bannerTimeoutRef.current = setTimeout(() => {
      setBanner(null);
    }, 5000);
  }, []);

  useEffect(() => {
    return () => {
      if (bannerTimeoutRef.current) {
        clearTimeout(bannerTimeoutRef.current);
      }
    };
  }, []);

  // Subscribe to MAL auth, cached data, settings, and global storage resets
  useEffect(() => {
    const syncMetadata = () => {
      setAuthStatus(MalAuthService.getStatus());
      setPendingCount(MalSyncService.getPendingUpdatesCount());
      setLastSyncAt(getMalLastSyncTime());
      setStorageRevision((r) => r + 1);
    };

    const unsubAuth = MalAuthService.addAuthListener(syncMetadata);
    const unsubData = addMalDataListener(syncMetadata);
    const unsubSettings = addMalSettingsListener(syncMetadata);
    const unsubStorage = AppStorage.addStorageListener(syncMetadata);

    return () => {
      unsubAuth();
      unsubData();
      unsubSettings();
      unsubStorage();
    };
  }, []);

  const listQueryKey = useMemo(
    () => ['mal', 'lists', authStatus.profileScopeId] as const,
    [authStatus.profileScopeId]
  );

  const listQuery = useQuery({
    queryKey: listQueryKey,
    enabled: authStatus.isConnected,
    queryFn: () => MalClient.fetchAllTrackedLists(),
    staleTime: 60_000,
    gcTime: 1000 * 60 * 30,
  });

  useFocusEffect(
    useCallback(() => {
      const nextAuth = MalAuthService.getStatus();
      setAuthStatus(nextAuth);
      setPendingCount(MalSyncService.getPendingUpdatesCount());
      setLastSyncAt(getMalLastSyncTime());
      setStorageRevision((r) => r + 1);

      if (nextAuth.isConnected) {
        void queryClient.invalidateQueries({
          queryKey: ['mal', 'lists', nextAuth.profileScopeId],
        });
      }
    }, [queryClient])
  );

  const cachedFallback = useMemo(
    () => (authStatus.isConnected ? getMalListCache() : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authStatus.isConnected, storageRevision]
  );

  const listCache = listQuery.data ?? cachedFallback;

  const counts = useMemo<Record<MalListStatusValue, number>>(
    () => ({
      watching: listCache?.watching.length ?? 0,
      plan_to_watch: listCache?.plan_to_watch.length ?? 0,
      completed: listCache?.completed.length ?? 0,
    }),
    [listCache]
  );

  const activeRawEntries = useMemo(() => {
    if (!listCache) return [];
    return listCache[activeTab] ?? [];
  }, [listCache, activeTab]);

  const displayedEntries = useMemo(() => {
    const filtered = filterMalEntries(activeRawEntries, filterQuery);
    return sortMalEntries(filtered, sortBy);
  }, [activeRawEntries, filterQuery, sortBy]);

  // Compute local AnimeWorld mappings & watched episode counts per MAL entry
  const { mappingsByMalId, primaryMappingsByMalId, localCompletedByMalId } =
    useMemo(() => {
      const mappings: Record<number, MalIdMappingByMalId | undefined> = {};
      const primaryMappings: Record<number, MalIdMappingByAnimeId | undefined> = {};
      const completedCounts: Record<number, number> = {};
      const store = getMalIdMapStore();

      for (const entry of displayedEntries) {
        const mapEntry = getMappingByMalId(entry.malId);
        if (mapEntry) {
          mappings[entry.malId] = mapEntry;
          primaryMappings[entry.malId] = store.byAnimeId[mapEntry.primaryAnimeId];
          const ids =
            mapEntry.candidateAnimeIds.length > 0
              ? mapEntry.candidateAnimeIds
              : [mapEntry.primaryAnimeId];
          completedCounts[entry.malId] = ids.reduce(
            (maxEp, aid) => Math.max(maxEp, getLocalCompletedEpisodesForAnime(aid)),
            0
          );
        }
      }

      return {
        mappingsByMalId: mappings,
        primaryMappingsByMalId: primaryMappings,
        localCompletedByMalId: completedCounts,
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [displayedEntries, storageRevision]);

  const handleBack = useCallback(() => {
    if (isFilterModalOpen) {
      setIsFilterModalOpen(false);
      return;
    }
    if (pickerState) {
      setPickerState(null);
      return;
    }
    if (isDiffModalOpen) {
      setIsDiffModalOpen(false);
      return;
    }
    if (filterQuery.trim().length > 0) {
      setFilterQuery('');
      setPendingPaginationFocus(null);
      setCurrentPage(1);
      return;
    }
    router.replace('/');
  }, [
    isFilterModalOpen,
    pickerState,
    isDiffModalOpen,
    filterQuery,
    router,
  ]);

  const handleRefresh = useCallback(async () => {
    if (!authStatus.isConnected) return;
    try {
      await listQuery.refetch();
      setLastSyncAt(getMalLastSyncTime());
      showBanner({
        tone: 'success',
        text: 'LISTE MYANIMELIST AGGIORNATE.',
      });
    } catch (error) {
      showBanner({
        tone: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'IMPOSSIBILE AGGIORNARE LE LISTE MAL.',
      });
    }
  }, [authStatus.isConnected, listQuery, showBanner]);

  const handleSyncPress = useCallback(async () => {
    if (isSyncing || !authStatus.isConnected) return;
    setIsSyncing(true);
    setBanner(null);

    try {
      const flushResult = await MalSyncService.flushPendingUpdates();
      setPendingCount(flushResult.remaining);

      const freshLists = await MalClient.fetchAllTrackedLists();
      queryClient.setQueryData(listQueryKey, freshLists);

      const diff = await MalSyncService.computeAppToMalDiff({
        resolveMissingMappings: true,
        malLists: freshLists,
      });
      setLastSyncAt(getMalLastSyncTime());
      setStorageRevision((r) => r + 1);

      if (diff.proposals.length === 0 && diff.unmapped.length === 0) {
        showBanner({
          tone: 'success',
          text:
            flushResult.flushed > 0
              ? `CODA INVIATA (${flushResult.flushed}). TUTTO ALLINEATO.`
              : 'TUTTO GIA ALLINEATO TRA KUROTV E MYANIMELIST.',
        });
      } else {
        setSyncDiff(diff);
        setIsDiffModalOpen(true);
      }
    } catch (error) {
      showBanner({
        tone: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'ERRORE DURANTE LA SINCRONIZZAZIONE CON MYANIMELIST.',
      });
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, authStatus.isConnected, queryClient, listQueryKey, showBanner]);

  const handleApplyProposals = useCallback(
    async (selectedProposals: MalSyncProposal[]) => {
      if (isApplyingSync || selectedProposals.length === 0) return;
      setIsApplyingSync(true);

      try {
        const result = await MalSyncService.applyAppToMalProposals(
          selectedProposals
        );
        await queryClient.invalidateQueries({ queryKey: listQueryKey });
        setLastSyncAt(getMalLastSyncTime());
        setPendingCount(MalSyncService.getPendingUpdatesCount());
        setStorageRevision((r) => r + 1);
        setIsDiffModalOpen(false);
        setSyncDiff(null);

        showBanner({
          tone: result.failed > 0 ? 'warning' : 'success',
          text:
            result.failed > 0
              ? `INVIATI ${result.succeeded} • FALLITI ${result.failed}.`
              : `SINCRONIZZATI ${result.succeeded} ANIME SU MYANIMELIST.`,
        });
      } catch (error) {
        showBanner({
          tone: 'error',
          text:
            error instanceof Error
              ? error.message
              : 'ERRORE DURANTE INVIO AGGIORNAMENTI A MYANIMELIST.',
        });
      } finally {
        setIsApplyingSync(false);
      }
    },
    [isApplyingSync, queryClient, listQueryKey, showBanner]
  );

  const handleRemoveFromSync = useCallback(
    (target: MalRemoveFromSyncTarget) => {
      MalSyncService.removeFromSyncQueue({
        animeIds: target.animeIds,
        malId: target.malId,
        keepEpisodesUpTo: target.keepEpisodesUpTo,
      });
      const removedAnimeSet = new Set(target.animeIds);
      setSyncDiff((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          proposals: prev.proposals.filter((p) => {
            if (typeof target.malId === 'number' && target.malId > 0 && p.malId === target.malId) {
              return false;
            }
            return !p.animeIds.some((id) => removedAnimeSet.has(id));
          }),
          unmapped: prev.unmapped.filter((u) => !removedAnimeSet.has(u.animeId)),
        };
      });
      setPendingCount(MalSyncService.getPendingUpdatesCount());
      setStorageRevision((r) => r + 1);
      showBanner({
        tone: 'success',
        text: `"${target.title}" RIMOSSO DALLA CODA SYNC.`,
      });
    },
    [showBanner]
  );

  const handleIgnoreAnime = useCallback(
    (animeIds: string[], title: string) => {
      addMalIgnoredAnimeIds(animeIds);
      const ignoredSet = new Set(animeIds);
      setSyncDiff((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          proposals: prev.proposals.filter(
            (p) => !p.animeIds.some((id) => ignoredSet.has(id))
          ),
          unmapped: prev.unmapped.filter(
            (u) => !ignoredSet.has(u.animeId)
          ),
        };
      });
      setStorageRevision((r) => r + 1);
      showBanner({
        tone: 'warning',
        text: `"${title}" ESCLUSO DALLE PROPOSTE DI SYNC.`,
      });
    },
    [showBanner]
  );

  const openAnimeDetail = useCallback(
    (animeId: string, title: string) => {
      router.push({
        pathname: '/detail',
        params: {
          id: animeId,
          slug: animeId,
          title,
        },
      });
    },
    [router]
  );

  const handlePressEntry = useCallback(
    async (entry: MalAnimeListEntry) => {
      if (resolvingMalId !== null) return;
      setResolvingMalId(entry.malId);

      try {
        const resolved = await resolveMalToAnimeWorld(entry);
        if (resolved.status === 'resolved') {
          setStorageRevision((r) => r + 1);
          openAnimeDetail(resolved.animeId, entry.title);
          return;
        }
        if (resolved.status === 'needs_picker') {
          setPickerState({
            entry,
            remap: false,
            initialCandidates: resolved.candidates,
          });
          return;
        }
        setPickerState({ entry, remap: false });
      } catch {
        setPickerState({ entry, remap: false });
      } finally {
        setResolvingMalId(null);
      }
    },
    [resolvingMalId, openAnimeDetail]
  );

  const handleLongPressEntry = useCallback((entry: MalAnimeListEntry) => {
    setPickerState({ entry, remap: true });
  }, []);

  const handleSelectCandidate = useCallback(
    async (entry: MalAnimeListEntry, candidate: MalPickerCandidate) => {
      setManualAnimeMalMapping({
        malId: entry.malId,
        animeId: candidate.id,
        title: candidate.title,
        totalEpisodes:
          candidate.totalEpisodes ??
          (entry.numEpisodes > 0 ? entry.numEpisodes : undefined),
        status: candidate.status,
        state: candidate.state,
        audio: candidate.audio,
      });
      setPickerState(null);
      setStorageRevision((r) => r + 1);
      openAnimeDetail(candidate.id, candidate.title || entry.title);
    },
    [openAnimeDetail]
  );

  const handleMappingCleared = useCallback(
    (malId: number) => {
      setStorageRevision((r) => r + 1);
      showBanner({
        tone: 'warning',
        text: `ASSOCIAZIONE ANIMEWORLD RIMOSSA (MAL ID ${malId}).`,
      });
    },
    [showBanner]
  );

  const handleSelectTab = useCallback((tab: MalListStatusValue) => {
    setActiveTab(tab);
    setPendingPaginationFocus(null);
    setCurrentPage(1);
  }, []);

  const handleCycleSort = useCallback(() => {
    setSortBy((prev) => {
      const idx = SORT_CYCLE.indexOf(prev);
      return SORT_CYCLE[(idx + 1) % SORT_CYCLE.length];
    });
    setPendingPaginationFocus(null);
    setCurrentPage(1);
  }, []);

  const handleSelectPage = useCallback(
    (nextPage: number, source: 'prev' | 'next') => {
      setPendingPaginationFocus(source);
      setCurrentPage(nextPage);
    },
    []
  );

  const clearPaginationFocus = useCallback(() => {
    setPendingPaginationFocus(null);
  }, []);

  const handleOpenSettings = useCallback(() => {
    router.push('/settings/mal' as any);
  }, [router]);

  return (
    <TVScreen withSidebar onBack={handleBack} style={malStyles.root}>
      {!authStatus.isConnected ? (
        <View style={malStyles.centerEmptyContainer}>
          <TVEmptyState
            icon={<MalIcon size={56} />}
            title="MYANIMELIST NON CONNESSO"
            subtitle="Collega il tuo account KuroSync con MyAnimeList dallo smartphone per sincronizzare automaticamente episodi visti e liste su TV."
            actionLabel="APRI IMPOSTAZIONI MAL"
            onAction={handleOpenSettings}
          />
        </View>
      ) : (
        <>
          <View style={malStyles.headerSection}>
            <MalAppBar
              username={authStatus.username}
              profileName={authStatus.kuroSyncProfileName}
              lastSyncAt={lastSyncAt}
              pendingCount={pendingCount}
              isRefreshing={listQuery.isFetching}
              isSyncing={isSyncing}
              onSyncPress={() => {
                void handleSyncPress();
              }}
              onRefreshPress={() => {
                void handleRefresh();
              }}
              onSettingsPress={handleOpenSettings}
            />

            {!!banner && (
              <View
                style={[
                  malStyles.statusBanner,
                  banner.tone === 'error'
                    ? malStyles.statusBannerError
                    : banner.tone === 'warning'
                      ? malStyles.statusBannerWarning
                      : malStyles.statusBannerSuccess,
                ]}
              >
                {banner.tone === 'error' ? (
                  <WarningCircle
                    size={18}
                    color={theme.colors.error}
                    weight="bold"
                  />
                ) : banner.tone === 'warning' ? (
                  <WarningCircle
                    size={18}
                    color={theme.colors.warning}
                    weight="bold"
                  />
                ) : (
                  <CheckCircle
                    size={18}
                    color={theme.colors.success}
                    weight="bold"
                  />
                )}
                <Text style={malStyles.statusBannerText} numberOfLines={2}>
                  {banner.text}
                </Text>
              </View>
            )}

            {listQuery.isError && !listCache && (
              <View style={[malStyles.statusBanner, malStyles.statusBannerError]}>
                <WarningCircle size={18} color={theme.colors.error} weight="bold" />
                <Text style={malStyles.statusBannerText} numberOfLines={2}>
                  {listQuery.error instanceof Error
                    ? listQuery.error.message
                    : 'ERRORE NEL CARICAMENTO DELLE LISTE MYANIMELIST.'}
                </Text>
              </View>
            )}

            <MalControlsBar
              activeTab={activeTab}
              counts={counts}
              sortBy={sortBy}
              filterQuery={filterQuery}
              filteredCount={displayedEntries.length}
              onSelectTab={handleSelectTab}
              onCycleSort={handleCycleSort}
              onOpenFilter={() => setIsFilterModalOpen(true)}
              onClearFilter={() => {
                setFilterQuery('');
                setPendingPaginationFocus(null);
                setCurrentPage(1);
              }}
            />
          </View>

          <MalAnimeGrid
            entries={displayedEntries}
            activeTab={activeTab}
            sortBy={sortBy}
            filterQuery={filterQuery}
            isLoading={listQuery.isLoading || listQuery.isFetching}
            resolvingMalId={resolvingMalId}
            mappingsByMalId={mappingsByMalId}
            primaryMappingsByMalId={primaryMappingsByMalId}
            localCompletedByMalId={localCompletedByMalId}
            currentPage={currentPage}
            pendingPaginationFocus={pendingPaginationFocus}
            onPageChange={handleSelectPage}
            onFocusEntryCard={clearPaginationFocus}
            onPressEntry={(entry) => {
              void handlePressEntry(entry);
            }}
            onLongPressEntry={handleLongPressEntry}
            onClearFilter={() => {
              setFilterQuery('');
              setPendingPaginationFocus(null);
              setCurrentPage(1);
            }}
          />
        </>
      )}

      <MalFilterModal
        visible={isFilterModalOpen}
        title="FILTRA LISTA MYANIMELIST"
        subtitle="FILTRA I TITOLI NELLA SEZIONE CORRENTE"
        initialQuery={filterQuery}
        placeholder="CERCA TITOLO IN LISTA..."
        applyLabel="APPLICA FILTRO"
        onApply={(nextQuery) => {
          setFilterQuery(nextQuery);
          setPendingPaginationFocus(null);
          setCurrentPage(1);
          setIsFilterModalOpen(false);
        }}
        onClose={() => setIsFilterModalOpen(false)}
      />

      <MalMatchPickerModal
        visible={Boolean(pickerState)}
        entry={pickerState?.entry ?? null}
        isRemapMode={pickerState?.remap ?? false}
        initialCandidates={pickerState?.initialCandidates}
        onSelectCandidate={handleSelectCandidate}
        onMappingCleared={handleMappingCleared}
        onClose={() => setPickerState(null)}
      />

      <MalSyncDiffModal
        visible={isDiffModalOpen}
        diff={syncDiff}
        isApplying={isApplyingSync}
        onApply={(selected) => {
          void handleApplyProposals(selected);
        }}
        onIgnoreAnime={handleIgnoreAnime}
        onRemoveFromSync={handleRemoveFromSync}
        onOpenAnimeDetail={(series: MalUnmappedLocalSeries) => {
          setIsDiffModalOpen(false);
          openAnimeDetail(series.animeId, series.title);
        }}
        onClose={() => setIsDiffModalOpen(false)}
      />
    </TVScreen>
  );
}
