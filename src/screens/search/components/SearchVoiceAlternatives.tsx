import React from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import {
  SpatialNavigationScrollView,
  SpatialNavigationView,
} from 'react-tv-space-navigation';
import { Microphone } from 'phosphor-react-native';
import { TVFocusable, TVMouseScrollArea } from '@/components';
import { styles } from '../search.styles';

export interface SearchVoiceAlternativesProps {
  alternatives: string[];
  onSelectAlternative: (alt: string) => void;
  onFocusResultsPanel?: () => void;
}

export const SearchVoiceAlternatives: React.FC<SearchVoiceAlternativesProps> = ({
  alternatives,
  onSelectAlternative,
  onFocusResultsPanel,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  if (alternatives.length === 0) return null;

  return (
    <View style={styles.voiceAlternativesSection}>
      <Text style={styles.voiceAlternativesLabel}>FORSE INTENDEVI:</Text>
      <TVMouseScrollArea horizontal showHoverArrows style={styles.voiceAlternativesScroll}>
        {(scrollRef) => (
      <SpatialNavigationScrollView ref={scrollRef as any} horizontal style={styles.voiceAlternativesScroll}>
        <SpatialNavigationView direction="horizontal" style={styles.voiceAlternativesRow}>
          {alternatives.map((alt) => (
            <TVFocusable
              key={`alt-${alt}`}
              onFocus={onFocusResultsPanel}
              onSelect={() => onSelectAlternative(alt)}
              style={styles.voiceAlternativeFocusable}
              focusedStyle={styles.noOuterBorderFocused}
            >
              {({ isFocused }) => (
                <View
                  style={[
                    styles.voiceAlternativeInner,
                    isFocused && styles.voiceAlternativeInnerFocused,
                  ]}
                >
                  <Microphone
                    size={13}
                    color={isFocused ? theme.colors.focusRing : theme.colors.primary}
                    weight="fill"
                  />
                  <Text numberOfLines={1} style={styles.voiceAlternativeText}>
                    {alt}
                  </Text>
                </View>
              )}
            </TVFocusable>
          ))}
        </SpatialNavigationView>
      </SpatialNavigationScrollView>
        )}
      </TVMouseScrollArea>
    </View>
  );
};
