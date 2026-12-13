import React, { useEffect, useRef, useState } from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { ClockCounterClockwise, MagnifyingGlass, Trash } from 'phosphor-react-native';
import { TVFocusable, TVConfirmModal } from '@/components';
import { AppStorage, type SearchHistoryItem } from '@/services';
import { styles } from '../search.styles';

export type SearchHistoryConfirmModal =
  | { type: 'single'; query: string }
  | { type: 'clearAll' }
  | null;

export interface SearchHistoryChipsProps {
  onSelectHistory: (query: string) => void;
  onFocusResultsPanel?: () => void;
  activeConfirmModal?: SearchHistoryConfirmModal;
  onChangeConfirmModal?: (modal: SearchHistoryConfirmModal) => void;
}

const MAX_RECENT_SEARCHES = 30;

export const SearchHistoryChips: React.FC<SearchHistoryChipsProps> = ({
  onSelectHistory,
  onFocusResultsPanel,
  activeConfirmModal,
  onChangeConfirmModal,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const [history, setHistory] = useState<SearchHistoryItem[]>(() =>
    AppStorage.getSearchHistory(),
  );
  const [internalConfirmModal, setInternalConfirmModal] =
    useState<SearchHistoryConfirmModal>(null);

  const currentConfirmModal =
    activeConfirmModal !== undefined ? activeConfirmModal : internalConfirmModal;
  const setConfirmModal = (next: SearchHistoryConfirmModal) => {
    if (onChangeConfirmModal) {
      onChangeConfirmModal(next);
    } else {
      setInternalConfirmModal(next);
    }
  };

  const onChangeConfirmModalRef = useRef(onChangeConfirmModal);
  useEffect(() => {
    onChangeConfirmModalRef.current = onChangeConfirmModal;
  }, [onChangeConfirmModal]);

  const itemToDelete =
    currentConfirmModal?.type === 'single' ? currentConfirmModal.query : null;
  const confirmClearAll = currentConfirmModal?.type === 'clearAll';

  useEffect(() => {
    const syncHistory = () => {
      const next = AppStorage.getSearchHistory();
      setHistory(next);
      if (next.length === 0) {
        setInternalConfirmModal(null);
        onChangeConfirmModalRef.current?.(null);
      }
    };
    const unsubStorage = AppStorage.addStorageListener(syncHistory);
    const unsubMutation = AppStorage.addMutationListener(syncHistory);
    return () => {
      unsubStorage();
      unsubMutation();
    };
  }, []);

  const handleConfirmDeleteSingle = () => {
    if (itemToDelete) {
      AppStorage.removeSearchHistoryItem(itemToDelete);
      setHistory(AppStorage.getSearchHistory());
      setConfirmModal(null);
    }
  };

  const handleConfirmClearAll = () => {
    AppStorage.clearSearchHistory();
    setHistory(AppStorage.getSearchHistory());
    setConfirmModal(null);
  };

  const recentEntries = history.slice(0, MAX_RECENT_SEARCHES);

  return (
    <View style={styles.historyContainer}>
      <SpatialNavigationView direction="horizontal" style={styles.historyHeaderRow}>
        <View style={styles.historyHeaderTextGroup}>
          <Text style={styles.historyTitle}>RICERCHE RECENTI</Text>
          {recentEntries.length > 0 && (
            <Text style={styles.historyHint}>
              Tieni premuto OK su una voce per rimuoverla
            </Text>
          )}
        </View>

        {recentEntries.length > 0 && (
          <TVFocusable
            onFocus={onFocusResultsPanel}
            onSelect={() => setConfirmModal({ type: 'clearAll' })}
            style={styles.historyClearFocusable}
            focusedStyle={styles.noOuterBorderFocused}
          >
            {({ isFocused }) => (
              <View
                style={[
                  styles.historyClearInner,
                  isFocused && styles.historyClearInnerFocused,
                ]}
              >
                <Trash
                  size={15}
                  color={isFocused ? theme.colors.text : theme.colors.error}
                  weight="bold"
                />
                <Text
                  style={[
                    styles.historyClearText,
                    isFocused && styles.historyChipTextFocused,
                  ]}
                >
                  PULISCI
                </Text>
              </View>
            )}
          </TVFocusable>
        )}
      </SpatialNavigationView>

      {recentEntries.length > 0 ? (
        <SpatialNavigationView
          direction="vertical"
          key={`history-list-${recentEntries.length > 0 ? 'items' : 'empty'}`}
          style={styles.historyList}
        >
          {recentEntries.map((entry) => (
            <View key={entry.query} style={styles.historyRowWrapper}>
              <TVFocusable
                focusScale={1.02}
                onFocus={onFocusResultsPanel}
                onSelect={() => onSelectHistory(entry.query)}
                onLongSelect={() => setConfirmModal({ type: 'single', query: entry.query })}
                style={styles.historyRowFocusable}
                focusedStyle={styles.noOuterBorderFocused}
              >
                {({ isFocused }) => (
                  <View
                    style={[
                      styles.historyRowInner,
                      isFocused && styles.historyRowInnerFocused,
                    ]}
                  >
                    <View style={styles.historyRowLeft}>
                      <ClockCounterClockwise
                        size={16}
                        color={isFocused ? theme.colors.primary : theme.colors.textSecondary}
                        weight="bold"
                      />
                      <Text
                        style={[
                          styles.historyRowText,
                          isFocused && styles.historyRowTextFocused,
                        ]}
                        numberOfLines={1}
                      >
                        {entry.query}
                      </Text>
                    </View>

                    <View style={styles.historyRowRight}>
                      {isFocused && (
                        <Text style={styles.historyRowActionText}>CERCA</Text>
                      )}
                      <MagnifyingGlass
                        size={15}
                        color={isFocused ? theme.colors.focusRing : theme.colors.textMuted}
                        weight="bold"
                      />
                    </View>
                  </View>
                )}
              </TVFocusable>
            </View>
          ))}
        </SpatialNavigationView>
      ) : (
        <View style={styles.historyEmptyState}>
          <ClockCounterClockwise
            size={34}
            color={theme.colors.textMuted}
            weight="duotone"
          />
          <Text style={styles.historyEmptyTitle}>NESSUNA RICERCA RECENTE</Text>
          <Text style={styles.historyEmptySubtitle}>
            Usa la tastiera o la dettatura vocale per cercare un anime
          </Text>
        </View>
      )}

      {itemToDelete && (
        <TVConfirmModal
          visible={Boolean(itemToDelete)}
          title="Rimuovi ricerca"
          message={`Vuoi rimuovere "${itemToDelete}" dalla cronologia ricerche?`}
          confirmLabel="Rimuovi"
          confirmVariant="danger"
          onConfirm={handleConfirmDeleteSingle}
          onCancel={() => setConfirmModal(null)}
        />
      )}

      {confirmClearAll && (
        <TVConfirmModal
          visible={confirmClearAll}
          title="Pulisci cronologia ricerche"
          message="Vuoi rimuovere tutte le ricerche salvate su questo profilo?"
          confirmLabel="Pulisci"
          confirmVariant="danger"
          onConfirm={handleConfirmClearAll}
          onCancel={() => setConfirmModal(null)}
        />
      )}
    </View>
  );
};
