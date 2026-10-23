import React from 'react';
import { View, Text } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native-unistyles';
import { TVFocusable } from './tv-focusable';
import { AnimeItem } from '@/types';

interface AnimeCardProps {
  item: AnimeItem;
  onSelect: (item: AnimeItem) => void;
  autoFocus?: boolean;
}

export const AnimeCard: React.FC<AnimeCardProps> = ({ item, onSelect, autoFocus }) => {
  return (
    <TVFocusable
      onSelect={() => onSelect(item)}
      autoFocus={autoFocus}
      style={styles.cardContainer}
    >
      {({ isFocused }) => (
        <View style={styles.innerContainer}>
          <Image
            source={{ uri: item.thumbnail }}
            style={styles.image}
            contentFit="cover"
            transition={300}
          />
          <LinearGradient
            colors={
              isFocused
                ? ['transparent', 'rgba(0, 0, 0, 0.4)', 'rgba(0, 0, 0, 0.95)']
                : ['transparent', 'rgba(0, 0, 0, 0.2)', 'rgba(0, 0, 0, 0.85)']
            }
            locations={[0.4, 0.7, 1.0]}
            style={styles.gradientOverlay}
          >
            <Text numberOfLines={2} style={[styles.title, isFocused && styles.titleFocused]}>
              {item.title}
            </Text>
            {item.genres && item.genres.length > 0 && (
              <Text numberOfLines={1} style={styles.genreText}>
                {item.genres.join(' • ')}
              </Text>
            )}
          </LinearGradient>
        </View>
      )}
    </TVFocusable>
  );
};

const styles = StyleSheet.create((theme) => ({
  cardContainer: {
    width: 220,
    height: 330,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
  },
  innerContainer: {
    flex: 1,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    backgroundColor: theme.colors.card,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  gradientOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '55%',
    justifyContent: 'flex-end',
    padding: theme.spacing.md,
  },
  title: {
    color: '#FFFFFF',
    fontSize: theme.typography.body.fontSize,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  titleFocused: {
    color: '#FFFFFF',
  },
  genreText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: theme.typography.caption.fontSize,
    marginTop: theme.spacing.xs,
  },
}));
