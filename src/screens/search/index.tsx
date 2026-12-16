import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { View, Text, DeviceEventEmitter, Platform } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { SpatialNavigationScrollView, SpatialNavigationView, type SpatialNavigationNodeRef } from 'react-tv-space-navigation';
import { useQueryClient } from '@tanstack/react-query';
import { MagnifyingGlass, WarningCircle } from 'phosphor-react-native';
import { TVScreen, TVEmptyState, TVMouseScrollArea } from '@/components';
import { animeSearchQueryOptions, useAnimeSearch, AppStorage, stopNativeVoiceListening, HARDWARE_KEYBOARD_EVENT, type HardwareKeyboardEventPayload } from '@/services';
import { useDpadPrefetch } from '@/hooks';
import type { AnimeItem } from '@/types';
import type { SearchResult } from '@/services/scraper/parsers/search.parser';
import { computeLocalAutocompleteSuggestions, HARDWARE_NAVIGATION_KEYS, isHardwareNavigationKey, resolvePrintableHardwareKey, resolveSearchKeyboardPayload } from './helpers';
import { styles } from './search.styles';
import { useVoiceDictation } from './use-voice-dictation';
import {
  SearchVirtualKeyboard, SearchSuggestions, SearchResultsGrid, SearchResultsSkeleton,
  SearchHistoryChips, SearchVoiceOverlay, SearchVoiceAlternatives, SearchFocusGuard, useSearchFocusAnchor,
  type SearchHistoryConfirmModal, type PaginationFocusTarget,
} from './components';

export const SearchScreen: React.FC = () => {
  const router = useRouter();
  const isScreenFocused = useIsFocused();
  const queryClient = useQueryClient();
  const { voiceTrigger, externalQuery, externalTrigger } = useLocalSearchParams<{ voiceTrigger?: string; externalQuery?: string; externalTrigger?: string }>();
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const [query, setQuery] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [autoFocusFirstResult, setAutoFocusFirstResult] = useState(false);
  const [pendingPaginationFocus, setPendingPaginationFocus] = useState<PaginationFocusTarget>(null);
  const [historyConfirmModal, setHistoryConfirmModal] = useState<SearchHistoryConfirmModal>(null);
  const [lastPageData, setLastPageData] = useState<{ query: string; data: SearchResult } | null>(null);
  const [focusedAnime, setFocusedAnime] = useState<AnimeItem | null>(null);
  const [isResultsFocused, setIsResultsFocused] = useState(false);
  const [isSystemInputOpen, setIsSystemInputOpen] = useState(false);

  const isSearchActive = Boolean(activeSearchQuery);
  const isHistoryConfirmOpen = !isSearchActive && historyConfirmModal !== null;
  useDpadPrefetch(focusedAnime, 200);

  const anchorRef = useRef<(preferVoiceMic?: boolean) => void>(() => {});
  const isResultsAnchorRef = useRef(false);
  const searchBarFocusRef = useRef<SpatialNavigationNodeRef | null>(null);
  const focusSearchBarOnTyping = useCallback(() => {
    try { searchBarFocusRef.current?.focus(); } catch {}
  }, []);
  const handleExecuteSearch = useCallback((explicitQuery?: string) => {
    const target = (explicitQuery ?? query).trim();
    if (target.length === 0) return;
    if (isResultsAnchorRef.current) anchorRef.current(true);
    if (target.length >= 2) AppStorage.addSearchHistory(target);
    setHistoryConfirmModal(null); setAutoFocusFirstResult(false); setPendingPaginationFocus(null); setLastPageData(null); setPage(1); setActiveSearchQuery(target);
  }, [query]);

  const handleVoiceSuccess = useCallback((top: string) => { setQuery(top); handleExecuteSearch(top); }, [handleExecuteSearch]);
  const voice = useVoiceDictation({ voiceTrigger, externalQuery, externalTrigger, onVoiceSearchSuccess: handleVoiceSuccess });
  const { setVoiceAlternatives } = voice;
  const resetResultsFocus = useCallback(() => setIsResultsFocused(false), []);
  const { voiceMicRef, fallbackKeyRef, isResultsFocusedRef, isKeyboardFocusedRef, isVoiceMicFocusedRef, lastVoiceSourceRef, anchorKeyboardFocus } = useSearchFocusAnchor(voice.isVoiceAvailable, resetResultsFocus);
  useEffect(() => {
    anchorRef.current = anchorKeyboardFocus; isResultsAnchorRef.current = isResultsFocused;
  }, [anchorKeyboardFocus, isResultsFocused]);

  const handleChangeQuery = useCallback((nextQuery: string) => {
    setVoiceAlternatives([]); setQuery(nextQuery);
    if (nextQuery.trim().length === 0) { setActiveSearchQuery(''); setPage(1); }
  }, [setVoiceAlternatives]);

  const handleSelectAlternative = useCallback((alt: string) => {
    anchorKeyboardFocus(true); setQuery(alt);
    setVoiceAlternatives((prev) => prev.filter((item) => item.toLowerCase() !== alt.toLowerCase()));
    handleExecuteSearch(alt);
  }, [anchorKeyboardFocus, handleExecuteSearch, setVoiceAlternatives]);

  const searchFilter = useMemo(() => (page > 1 ? { query: activeSearchQuery, page } : activeSearchQuery), [activeSearchQuery, page]);
  const { data: searchResult, isLoading, isFetching, isError, refetch } = useAnimeSearch(
    searchFilter,
    { enabled: activeSearchQuery.length > 0 },
  );

  const handleKeyPress = useCallback((char: string) => {
    setVoiceAlternatives([]);
    setQuery((prev) => prev + char);
  }, [setVoiceAlternatives]);

  const handleBackspace = useCallback(() => {
    setVoiceAlternatives([]);
    setQuery((prev) => {
      const next = prev.slice(0, -1);
      if (next.trim().length === 0) { setActiveSearchQuery(''); setPage(1); }
      return next;
    });
  }, [setVoiceAlternatives]);

  const handleClear = useCallback(() => {
    if (isResultsFocusedRef.current) anchorKeyboardFocus(false);
    setQuery(''); setActiveSearchQuery(''); setPage(1);
    setAutoFocusFirstResult(false); setPendingPaginationFocus(null); setLastPageData(null);
    setVoiceAlternatives([]); setFocusedAnime(null); setHistoryConfirmModal(null);
  }, [anchorKeyboardFocus, isResultsFocusedRef, setVoiceAlternatives]);

  const hwStateRef = useRef({ execute: handleExecuteSearch, startVoice: voice.startVoiceDictation, retryVoice: voice.retryNativeDictation, overlayVisible: voice.isVoiceOverlayVisible, listeningState: voice.voiceListeningState, systemInputActive: false, historyConfirmOpen: isHistoryConfirmOpen, screenFocused: isScreenFocused });
  useEffect(() => {
    Object.assign(hwStateRef.current, { execute: handleExecuteSearch, startVoice: voice.startVoiceDictation, retryVoice: voice.retryNativeDictation, overlayVisible: voice.isVoiceOverlayVisible, listeningState: voice.voiceListeningState, historyConfirmOpen: isHistoryConfirmOpen, screenFocused: isScreenFocused });
  }, [handleExecuteSearch, voice.startVoiceDictation, voice.retryNativeDictation, voice.isVoiceOverlayVisible, voice.voiceListeningState, isHistoryConfirmOpen, isScreenFocused]);

  const handleSystemInputActiveChange = useCallback((active: boolean) => { hwStateRef.current.systemInputActive = active; setIsSystemInputOpen(active); }, []);

  const applyResolvedKey = useCallback((resolved: { action: 'backspace' | 'space' | 'char'; char?: string } | null, anchorBar = false) => {
    if (!resolved) return;
    if (anchorBar) focusSearchBarOnTyping();
    if (resolved.action === 'backspace') handleBackspace();
    else if (resolved.action === 'space') handleKeyPress(' ');
    else if (resolved.action === 'char' && resolved.char) handleKeyPress(resolved.char);
  }, [focusSearchBarOnTyping, handleBackspace, handleKeyPress]);

  // Hardware & Physical Keyboard + Remote shortcuts (Mic/Search, Play=Space, Rew=Backspace, FF=Search)
  useEffect(() => {
    const activeDownKeys = new Set<string>();
    const navigationKeys = HARDWARE_NAVIGATION_KEYS;
    if (Platform.OS === 'web') {
      const handleWebKeyDown = (e: KeyboardEvent) => {
        if (!hwStateRef.current.screenFocused || e.ctrlKey || e.metaKey || e.altKey || hwStateRef.current.overlayVisible || hwStateRef.current.systemInputActive || hwStateRef.current.historyConfirmOpen) return;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Tab', 'Escape'].includes(e.key)) return;
        if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault?.(); applyResolvedKey({ action: 'backspace' }, true); return; }
        const resolved = resolvePrintableHardwareKey('', e.key, e.code);
        if (resolved) { e.preventDefault?.(); applyResolvedKey(resolved, true); }
      };
      window.addEventListener('keydown', handleWebKeyDown);
      return () => window.removeEventListener('keydown', handleWebKeyDown);
    }

    const sub = DeviceEventEmitter.addListener('onHWKeyEvent', (event: any) => {
      if (!hwStateRef.current.screenFocused || !event?.eventType) return;
      const action = event.eventKeyAction !== undefined ? Number(event.eventKeyAction) : undefined;
      const eventType = String(event.eventType);
      if (action === 0) activeDownKeys.add(eventType);
      else if (action === 1 && activeDownKeys.has(eventType)) { activeDownKeys.delete(eventType); return; }

      if (eventType === 'voiceSearch') {
        lastVoiceSourceRef.current = 'remote';
        if (hwStateRef.current.overlayVisible) void (hwStateRef.current.listeningState === 'error' ? hwStateRef.current.retryVoice() : stopNativeVoiceListening());
        else void hwStateRef.current.startVoice();
        return;
      }
      if (hwStateRef.current.overlayVisible || hwStateRef.current.systemInputActive || hwStateRef.current.historyConfirmOpen) return;
      if (eventType === 'playPause') { handleKeyPress(' '); return; }
      if (eventType === 'rewind') { handleBackspace(); return; }
      if (eventType === 'fastForward') { hwStateRef.current.execute(); return; }
      if (isHardwareNavigationKey(eventType, event.key, navigationKeys)) return;
      applyResolvedKey(resolvePrintableHardwareKey(eventType, event.key, event.code));
    });

    const hwKeyboardSub = DeviceEventEmitter.addListener(HARDWARE_KEYBOARD_EVENT, (event: HardwareKeyboardEventPayload) => {
      if (!hwStateRef.current.screenFocused || hwStateRef.current.overlayVisible || hwStateRef.current.systemInputActive || hwStateRef.current.historyConfirmOpen || event?.isEditingText || event?.eventKeyAction !== 0) return;
      applyResolvedKey(resolveSearchKeyboardPayload(event), true);
    });

    return () => { sub.remove(); hwKeyboardSub.remove(); };
  }, [applyResolvedKey, handleBackspace, handleKeyPress, lastVoiceSourceRef]);

  const handleSelectAnime = useCallback((anime: AnimeItem) => {
    const historyTerm = activeSearchQuery.trim() || anime.title;
    if (historyTerm.length >= 2) AppStorage.addSearchHistory(historyTerm);
    router.push({ pathname: '/detail', params: { id: anime.id, slug: anime.id, title: anime.title } });
  }, [activeSearchQuery, router]);

  const effectiveResult =
    searchResult ??
    (isSearchActive && lastPageData?.query === activeSearchQuery ? lastPageData.data : undefined);

  const items = useMemo(() => effectiveResult?.items || [], [effectiveResult?.items]);
  const isInitialLoading = isLoading && items.length === 0;
  const currentPage = effectiveResult?.currentPage ?? page;
  const totalPages = effectiveResult?.totalPages ?? 1;
  const localCompletions = useMemo(() => (isSearchActive ? [] : computeLocalAutocompleteSuggestions(query, 8)), [isSearchActive, query]);

  useEffect(() => {
    if (!isSearchActive || isInitialLoading || currentPage >= totalPages) return;
    void queryClient.prefetchQuery(animeSearchQueryOptions({ query: activeSearchQuery, page: currentPage + 1 }));
  }, [activeSearchQuery, currentPage, isInitialLoading, isSearchActive, queryClient, totalPages]);

  const handleFocusKeyboard = useCallback(() => {
    isKeyboardFocusedRef.current = true; isResultsFocusedRef.current = false; setIsResultsFocused(false); setPendingPaginationFocus(null); setFocusedAnime(null);
  }, [isKeyboardFocusedRef, isResultsFocusedRef]);
  const handleBlurKeyboard = useCallback(() => { isKeyboardFocusedRef.current = false; }, [isKeyboardFocusedRef]);
  const handleVoiceMicFocusChange = useCallback((focused: boolean) => { isVoiceMicFocusedRef.current = focused; }, [isVoiceMicFocusedRef]);
  const handleFocusResultCard = useCallback(() => setPendingPaginationFocus(null), []);
  const handleFocusResultsPanel = useCallback(() => { isResultsFocusedRef.current = true; setIsResultsFocused(true); }, [isResultsFocusedRef]);
  const handleSelectPage = useCallback((nextPage: number, source: 'prev' | 'next') => {
    if (effectiveResult && isSearchActive) setLastPageData({ query: activeSearchQuery, data: effectiveResult });
    setAutoFocusFirstResult(false); setPendingPaginationFocus(source); setFocusedAnime(null); setPage(nextPage);
  }, [activeSearchQuery, effectiveResult, isSearchActive]);
  const handleRunSuggestion = useCallback((term: string) => {
    setHistoryConfirmModal(null); setPendingPaginationFocus(null); setVoiceAlternatives([]); setQuery(term); handleExecuteSearch(term);
  }, [handleExecuteSearch, setVoiceAlternatives]);

  const headerTitle = activeSearchQuery ? `Risultati per "${activeSearchQuery}"` : 'Esplora & Cerca';
  const backHandler = voice.isVoiceOverlayVisible ? voice.cancelVoiceOverlay : isHistoryConfirmOpen ? () => setHistoryConfirmModal(null) : undefined;
  const hasResultsFocusables = (isSearchActive && !isInitialLoading && (items.length > 0 || isError)) || (!isSearchActive && (localCompletions.length > 0 || AppStorage.getSearchHistory().length > 0)) || voice.voiceAlternatives.length > 0;
  const resultsStateKey = `${isSearchActive ? 's' : 'i'}-${isInitialLoading ? 'l' : 'r'}-${items.length > 0 ? 'y' : 'n'}-${voice.voiceAlternatives.length > 0 ? 'a' : 'na'}-p${page}`;

  return (
    <TVScreen withSidebar onBack={backHandler} isNavigationPaused={voice.isVoiceOverlayVisible || isHistoryConfirmOpen || isSystemInputOpen}>
      <SearchFocusGuard
        isScreenFocused={isScreenFocused !== false} isPaused={voice.isVoiceOverlayVisible || isHistoryConfirmOpen || isSystemInputOpen}
        isVoiceAvailable={voice.isVoiceAvailable} voiceSessionSeq={voice.voiceSessionSeq}
        isResultsFocused={isResultsFocused} hasResultsFocusables={hasResultsFocusables} resultsStateKey={resultsStateKey}
        voiceMicRef={voiceMicRef} fallbackKeyRef={fallbackKeyRef} isKeyboardFocusedRef={isKeyboardFocusedRef}
        isVoiceMicFocusedRef={isVoiceMicFocusedRef} lastVoiceSourceRef={lastVoiceSourceRef} onResetResultsFocus={handleFocusKeyboard}
      />
      <SpatialNavigationView direction="horizontal" style={styles.container}>
        <SpatialNavigationView direction="vertical" style={styles.keyboardColumn}>
          <View style={isResultsFocused ? styles.keyboardColumnDimmed : styles.keyboardColumnInner}>
            <SearchVirtualKeyboard
              query={query} isFetching={isFetching}
              isVoiceAvailable={voice.isVoiceAvailable} voiceLanguage={voice.voiceLanguage}
              voiceMicRef={voiceMicRef} fallbackKeyRef={fallbackKeyRef}
              searchBarFocusRef={searchBarFocusRef}
              onKeyPress={handleKeyPress} onChangeQuery={handleChangeQuery}
              onBackspace={handleBackspace} onClear={handleClear} onExecuteSearch={handleExecuteSearch}
              onStartVoice={() => { lastVoiceSourceRef.current = 'mic'; void voice.startVoiceDictation(); }} onToggleVoiceLanguage={voice.toggleVoiceLanguage}
              onSystemInputActiveChange={handleSystemInputActiveChange} onFocusKeyboard={handleFocusKeyboard}
              onBlurKeyboard={handleBlurKeyboard} onVoiceMicFocusChange={handleVoiceMicFocusChange}
            />
          </View>
        </SpatialNavigationView>

        <SpatialNavigationView direction="vertical" style={styles.resultsColumn}>
          <View style={styles.resultsHeader}>
            <View style={styles.resultsTitleRow}>
              <Text numberOfLines={1} style={styles.resultsTitle}>{headerTitle}</Text>
            </View>
            {isSearchActive && !isInitialLoading && !isError && (
              <Text style={styles.resultsSubtitle}>
                {totalPages > 1
                  ? `${items.length} anime in questa pagina • Pagina ${currentPage} di ${totalPages}`
                  : `${items.length} ${items.length === 1 ? 'anime trovato' : 'anime trovati'}`}
              </Text>
            )}
          </View>

          {voice.voiceNotice ? (
            <View style={styles.voiceNoticeBanner}>
              <WarningCircle size={15} color={theme.colors.warning} weight="bold" />
              <Text numberOfLines={1} style={styles.voiceNoticeText}>{voice.voiceNotice}</Text>
            </View>
          ) : null}

          {isSearchActive && !isInitialLoading && !isError && items.length > 0 && (
            <View style={styles.spotlightBar}>
              {focusedAnime ? (
                <>
                  <Text numberOfLines={2} style={styles.spotlightTitle}>{focusedAnime.title}</Text>
                  {(focusedAnime.genres?.length > 0 || focusedAnime.badge) ? (
                    <Text numberOfLines={1} style={styles.spotlightMeta}>
                      {focusedAnime.genres?.length > 0 ? focusedAnime.genres.slice(0, 3).join(' • ') : focusedAnime.badge}
                    </Text>
                  ) : null}
                </>
              ) : (
                <Text numberOfLines={1} style={styles.spotlightPlaceholder}>
                  Scorri i risultati per vedere il titolo completo
                </Text>
              )}
            </View>
          )}

          {isSearchActive && !isInitialLoading && items.length > 0 ? (
            <SpatialNavigationView direction="vertical" key={`search-results-view-${voice.voiceAlternatives.length > 0 ? 'alts' : 'noalts'}`} style={styles.resultsBody}>
              <SearchVoiceAlternatives alternatives={voice.voiceAlternatives} onSelectAlternative={handleSelectAlternative} onFocusResultsPanel={handleFocusResultsPanel} />
              <SearchResultsGrid
                items={items}
                currentPage={currentPage}
                totalPages={totalPages}
                isFetchingPage={isFetching && !searchResult}
                autoFocusFirstResult={autoFocusFirstResult}
                pendingPaginationFocus={pendingPaginationFocus}
                onSelectAnime={handleSelectAnime}
                onFocusAnime={setFocusedAnime}
                onFocusResultsPanel={handleFocusResultsPanel}
                onFocusResultCard={handleFocusResultCard}
                onSelectPage={handleSelectPage}
              />
            </SpatialNavigationView>
          ) : (
            <TVMouseScrollArea style={styles.resultsScrollView}>
              {(scrollRef) => (
            <SpatialNavigationScrollView ref={scrollRef as any} offsetFromStart={90} style={styles.resultsScrollView} contentContainerStyle={styles.resultsScrollContent}>
              <SpatialNavigationView
                direction="vertical"
                key={`search-scroll-content-${isSearchActive ? `results-p${page}` : `idle-${localCompletions.length > 0 ? 'auto' : 'noauto'}`}-${voice.voiceAlternatives.length > 0 ? 'alts' : 'noalts'}-${isInitialLoading ? 'loading' : isError && items.length === 0 ? 'error' : 'empty'}`}
              >
                <SearchVoiceAlternatives alternatives={voice.voiceAlternatives} onSelectAlternative={handleSelectAlternative} onFocusResultsPanel={handleFocusResultsPanel} />

                {!isSearchActive && (
                  <>
                    <SearchSuggestions query={query} completions={localCompletions} onSelectSuggestion={handleRunSuggestion} onFocusResultsPanel={handleFocusResultsPanel} />
                    <SearchHistoryChips
                      activeConfirmModal={isSearchActive ? null : historyConfirmModal}
                      onChangeConfirmModal={setHistoryConfirmModal}
                      onFocusResultsPanel={handleFocusResultsPanel}
                      onSelectHistory={handleRunSuggestion}
                    />
                  </>
                )}

                {isInitialLoading && <SearchResultsSkeleton rowsCount={2} />}

                {isSearchActive && !isInitialLoading && isError && items.length === 0 && (
                  <TVEmptyState
                    icon={<WarningCircle size={56} color={theme.colors.error} weight="duotone" />}
                    title="Errore durante la ricerca"
                    subtitle={`Impossibile completare la ricerca per "${activeSearchQuery}". Verifica la connessione o cambia mirror.`}
                    actionLabel="RIPROVA"
                    autoFocusAction={false}
                    onAction={() => void refetch()}
                  />
                )}

                {isSearchActive && !isInitialLoading && !isError && items.length === 0 && (
                  <TVEmptyState
                    icon={<MagnifyingGlass size={56} color={theme.colors.border} weight="duotone" />}
                    title="Nessun risultato trovato"
                    subtitle={`Non abbiamo trovato nessun anime corrispondente a "${activeSearchQuery}". Prova a verificare l'ortografia o cerca un altro titolo.`}
                    actionLabel="CANCELLA RICERCA"
                    autoFocusAction={false}
                    onAction={handleClear}
                  />
                )}
              </SpatialNavigationView>
            </SpatialNavigationScrollView>
              )}
            </TVMouseScrollArea>
          )}
        </SpatialNavigationView>
      </SpatialNavigationView>

      <SearchVoiceOverlay
        visible={voice.isVoiceOverlayVisible} listeningState={voice.voiceListeningState}
        language={voice.voiceLanguage} partialTranscript={voice.voicePartial}
        rmsLevel={voice.voiceRms} errorMessage={voice.voiceError}
        onStopAndSearch={voice.stopAndSearchVoice} onRetry={() => void voice.retryNativeDictation()}
        onSwitchLanguage={voice.switchOverlayLanguage} onCancel={voice.cancelVoiceOverlay}
      />
    </TVScreen>
  );
};
