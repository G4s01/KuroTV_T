import React from 'react';
import { View, Text } from 'react-native';
import { SpatialNavigationView } from 'react-tv-space-navigation';
import { CaretLeft, CaretRight } from 'phosphor-react-native';
import { useUnistyles } from 'react-native-unistyles';
import { TVButton } from '@/components';
import { shouldShowUpcomingPagination } from '../helpers';
import { upcomingStyles as styles } from '../upcoming.styles';

export interface UpcomingPaginationBarProps {
  currentPage: number;
  totalPages: number;
  hasNextPage: boolean;
  onSelectPage: (nextPage: number) => void;
}

export const UpcomingPaginationBar: React.FC<UpcomingPaginationBarProps> = ({
  currentPage,
  totalPages,
  hasNextPage,
  onSelectPage,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  if (!shouldShowUpcomingPagination(currentPage, totalPages, hasNextPage)) {
    return null;
  }

  const canGoPrev = currentPage > 1;
  const canGoNext = hasNextPage || currentPage < totalPages;
  const safeTotalPages = Math.max(totalPages, currentPage);

  return (
    <SpatialNavigationView
      key={`upcoming-pagination-${canGoPrev ? 'p' : 'np'}-${canGoNext ? 'n' : 'nn'}`}
      direction="horizontal"
      style={styles.paginationBar}
    >
      {canGoPrev && (
        <TVButton
          label="PAGINA PRECEDENTE"
          variant="secondary"
          style={styles.paginationButton}
          icon={<CaretLeft size={16} weight="bold" color={theme.colors.text} />}
          onSelect={() => onSelectPage(Math.max(1, currentPage - 1))}
        />
      )}

      <View style={styles.pageIndicatorPill}>
        <Text style={styles.pageIndicatorText}>
          PAGINA {currentPage} DI {safeTotalPages}
        </Text>
      </View>

      {canGoNext && (
        <TVButton
          label="PAGINA SUCCESSIVA"
          variant="primary"
          style={styles.paginationButton}
          iconPosition="right"
          icon={<CaretRight size={16} weight="bold" color={theme.colors.text} />}
          onSelect={() => onSelectPage(currentPage + 1)}
        />
      )}
    </SpatialNavigationView>
  );
};
