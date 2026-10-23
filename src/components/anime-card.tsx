import React from 'react';
import { View, Text } from 'react-native';
import { Image } from 'expo-image';
import { StyleSheet } from 'react-native-unistyles';
import { TVFocusable } from './tv-focusable';
import { AnimeItem } from '@/types';

interface AnimeCardProps {
  item: AnimeItem;
  onSelect: (item: AnimeItem) => void;
}

export const AnimeCard: React.FC<AnimeCardProps> = ({ item, onSelect }) => {
  return (
    <TVFocusable onSelect={() => onSelect(item)} style={styles.cardContainer}>
      {({ isFocused }) => (
        <View style={styles.innerContainer}>
          <Image
            source={{ uri: item.thumbnail }}
            style={styles.image}
            contentFit="cover"
            transition={300}
          />
          <View style={[styles.textOverlay, isFocused && styles.textOverlayFocused]}>
            <Text numberOfLines={2} style={styles.title}>
              {item.title}
            </Text>
          </View>
        </View>
      )}
    </TVFocusable>
  );
};

const styles = StyleSheet.create((theme) => ({
  cardContainer: {
    width: 200,
    height: 300,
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
  textOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: theme.spacing.sm,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
  },
  textOverlayFocused: {
    backgroundColor: theme.colors.focusCard,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.typography.caption.fontSize,
    fontWeight: '600',
  },
}));
