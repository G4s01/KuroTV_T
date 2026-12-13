import React from 'react';
import { Text, View } from 'react-native';
import { ArrowsDownUp, MagnifyingGlass, X } from 'phosphor-react-native';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { useUnistyles } from 'react-native-unistyles';
import { TVButton, TVFocusable } from '@/components';
import type { MalListStatusValue, MalSortOption } from '@/services';
import { SORT_LABELS, STATUS_TABS_META } from '../helpers';
import { malStyles } from '../mal.styles';

interface MalControlsBarProps {
  activeTab: MalListStatusValue;
  counts: Record<MalListStatusValue, number>;
  sortBy: MalSortOption;
  filterQuery: string;
  filteredCount: number;
  onSelectTab: (tab: MalListStatusValue) => void;
  onCycleSort: () => void;
  onOpenFilter: () => void;
  onClearFilter: () => void;
}

export const MalControlsBar: React.FC<MalControlsBarProps> = ({
  activeTab,
  counts,
  sortBy,
  filterQuery,
  filteredCount,
  onSelectTab,
  onCycleSort,
  onOpenFilter,
  onClearFilter,
}) => {
  const { theme } = useUnistyles();
  const hasFilter = filterQuery.trim().length > 0;

  return (
    <View>
      <SpatialNavigationView direction="horizontal" style={malStyles.controlsBar}>
        {STATUS_TABS_META.map((tab) => {
          const isActive = activeTab === tab.key;
          const count = counts[tab.key] ?? 0;

          return (
            <TVFocusable
              key={tab.key}
              autoFocus={tab.key === 'watching'}
              focusScale={1.03}
              style={malStyles.tabButtonOuter}
              focusedStyle={malStyles.noOuterBorderFocused}
              onSelect={() => onSelectTab(tab.key)}
              accessibilityLabel={`${tab.label}, ${count} titoli`}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    malStyles.tabButtonInner,
                    isActive && malStyles.tabButtonInnerActive,
                    isFocused && malStyles.tabButtonInnerFocused,
                  ]}
                >
                  <Text
                    style={[
                      malStyles.tabButtonText,
                      isActive && malStyles.tabButtonTextActive,
                      isFocused && malStyles.tabButtonTextFocused,
                    ]}
                  >
                    {tab.label}
                  </Text>
                  <View
                    style={[
                      malStyles.tabCountBadge,
                      isActive && malStyles.tabCountBadgeActive,
                    ]}
                  >
                    <Text
                      style={[
                        malStyles.tabCountText,
                        isActive && malStyles.tabCountTextActive,
                      ]}
                    >
                      {count}
                    </Text>
                  </View>
                </View>
              )}
            </TVFocusable>
          );
        })}

        <View style={malStyles.controlsSpacer} />

        <TVButton
          variant="secondary"
          size="sm"
          label={`ORDINE: ${SORT_LABELS[sortBy]}`}
          icon={<ArrowsDownUp size={15} color={theme.colors.text} weight="bold" />}
          onSelect={onCycleSort}
        />
        <TVButton
          variant={hasFilter ? 'primary' : 'secondary'}
          size="sm"
          label={hasFilter ? 'FILTRO ATTIVO' : 'FILTRA'}
          icon={
            <MagnifyingGlass
              size={15}
              color={hasFilter ? theme.colors.textOnPrimary : theme.colors.text}
              weight="bold"
            />
          }
          onSelect={onOpenFilter}
        />
        {hasFilter && (
          <TVButton
            variant="danger"
            size="sm"
            label="AZZERA"
            icon={<X size={15} color={theme.colors.error} weight="bold" />}
            onSelect={onClearFilter}
          />
        )}
      </SpatialNavigationView>

      {hasFilter && (
        <View style={malStyles.filterBannerRow}>
          <Text style={malStyles.filterBannerText}>
            FILTRO ATTIVO:{' '}
            <Text style={malStyles.filterBannerHighlight}>{filterQuery}</Text>
          </Text>
          <Text style={malStyles.filterBannerText}>
            {filteredCount} RISULTATI
          </Text>
        </View>
      )}
    </View>
  );
};
