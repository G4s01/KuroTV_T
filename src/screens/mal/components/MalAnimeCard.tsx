import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Image } from 'expo-image';
import {
  CaretRight,
  CheckCircle,
  Link,
  Star,
  TelevisionSimple,
} from 'phosphor-react-native';
import { useUnistyles } from 'react-native-unistyles';
import { TVFocusable } from '@/components';
import type {
  MalAnimeListEntry,
  MalIdMappingByAnimeId,
  MalIdMappingByMalId,
} from '@/services';
import { getMalCardSyncHint, getMalEntryPosterUrl } from '../helpers';
import { malStyles } from '../mal.styles';

interface MalAnimeCardProps {
  entry: MalAnimeListEntry;
  mappingByMalId?: MalIdMappingByMalId | null;
  primaryMapping?: MalIdMappingByAnimeId | null;
  localCompletedCount: number;
  isResolving: boolean;
  onFocus?: () => void;
  onPress: (entry: MalAnimeListEntry) => void;
  onLongPress: (entry: MalAnimeListEntry) => void;
}

export const MalAnimeCard: React.FC<MalAnimeCardProps> = React.memo(({
  entry,
  mappingByMalId,
  primaryMapping,
  localCompletedCount,
  isResolving,
  onFocus,
  onPress,
  onLongPress,
}) => {
  const { theme } = useUnistyles();
  const hint = getMalCardSyncHint(
    entry,
    mappingByMalId,
    primaryMapping,
    localCompletedCount
  );
  const posterUrl = getMalEntryPosterUrl(entry);

  const hintBadgeStyle =
    hint.tone === 'linked'
      ? malStyles.hintBadgeLinked
      : hint.tone === 'ahead'
        ? malStyles.hintBadgeAhead
        : hint.tone === 'behind'
          ? malStyles.hintBadgeBehind
          : malStyles.hintBadgeUnlinked;

  const hintTextStyle =
    hint.tone === 'linked'
      ? malStyles.hintTextLinked
      : hint.tone === 'ahead'
        ? malStyles.hintTextAhead
        : hint.tone === 'behind'
          ? malStyles.hintTextBehind
          : malStyles.hintTextUnlinked;

  const hintIconColor =
    hint.tone === 'linked'
      ? theme.colors.success
      : hint.tone === 'ahead'
        ? theme.colors.primary
        : hint.tone === 'behind'
          ? theme.colors.warning
          : theme.colors.textMuted;

  const episodesLabel =
    entry.numEpisodes && entry.numEpisodes > 0
      ? `${entry.watchedEpisodes}/${entry.numEpisodes} EP`
      : `${entry.watchedEpisodes} EP`;

  return (
    <View style={malStyles.listRowWrapper}>
      <TVFocusable
        focusScale={1.02}
        style={malStyles.rowCardOuter}
        focusedStyle={malStyles.noOuterBorderFocused}
        onFocus={onFocus}
        onSelect={() => onPress(entry)}
        onLongSelect={() => onLongPress(entry)}
        accessibilityLabel={`${entry.title}, ${episodesLabel}`}
      >
        {({ isFocused }) => (
          <View
            style={[
              malStyles.cardInner,
              isFocused && malStyles.cardInnerFocused,
            ]}
          >
            <View style={malStyles.cardPosterWrap}>
              {posterUrl ? (
                <Image
                  source={{ uri: posterUrl }}
                  style={malStyles.cardPoster}
                  contentFit="cover"
                  transition={150}
                />
              ) : (
                <View style={malStyles.cardPosterFallback}>
                  <TelevisionSimple
                    size={26}
                    color={theme.colors.textMuted}
                    weight="bold"
                  />
                </View>
              )}
              {isResolving && (
                <View style={malStyles.cardResolvingOverlay}>
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                </View>
              )}
            </View>

            <View style={malStyles.cardBody}>
              <Text
                style={[
                  malStyles.cardTitle,
                  isFocused && malStyles.cardTitleFocused,
                ]}
                numberOfLines={2}
              >
                {entry.title}
              </Text>

              <View style={malStyles.cardMetaRow}>
                <View style={malStyles.cardChip}>
                  <Text style={malStyles.cardChipText}>{episodesLabel}</Text>
                </View>

                {entry.score > 0 && (
                  <View style={malStyles.cardChip}>
                    <Star size={11} color={theme.colors.warning} weight="fill" />
                    <Text style={malStyles.cardScoreText}>{entry.score}/10</Text>
                  </View>
                )}

                {!!entry.mediaType && (
                  <View style={malStyles.cardChip}>
                    <Text style={malStyles.cardChipText}>
                      {entry.mediaType.toUpperCase()}
                    </Text>
                  </View>
                )}

                <View style={[malStyles.hintBadge, hintBadgeStyle]}>
                  {hint.tone === 'linked' ? (
                    <CheckCircle size={12} color={hintIconColor} weight="bold" />
                  ) : (
                    <Link size={12} color={hintIconColor} weight="bold" />
                  )}
                  <Text style={hintTextStyle} numberOfLines={1}>
                    {hint.label}
                  </Text>
                </View>
              </View>
            </View>

            <View style={malStyles.cardRightAction}>
              <Text
                style={[
                  malStyles.cardActionHint,
                  isFocused && malStyles.cardActionHintFocused,
                ]}
              >
                {isFocused ? 'OK APRI • TIENI REMAP' : 'OK APRI'}
              </Text>
              <CaretRight
                size={18}
                color={isFocused ? theme.colors.focusRing : theme.colors.textMuted}
                weight="bold"
              />
            </View>
          </View>
        )}
      </TVFocusable>
    </View>
  );
});

MalAnimeCard.displayName = 'MalAnimeCard';
