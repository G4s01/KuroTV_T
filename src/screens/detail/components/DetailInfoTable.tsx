import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import {
  Info,
  SpeakerHigh,
  Pulse,
  CalendarBlank,
  Clock,
  Buildings,
  FilmStrip,
  Star,
  Tag,
} from 'phosphor-react-native';
import { formatDetailEpisodesCount } from '../helpers';
import { styles } from '../detail.styles';

export interface DetailInfoTableProps {
  audio?: string | null;
  status: string;
  releaseDate?: string | null;
  year?: number | string | null;
  duration?: string | null;
  studio?: string | null;
  studios?: string[] | null;
  episodesCount: number;
  totalEpisodes?: number | string | null;
  rating?: string | null;
  score?: string | null;
  genres: string[];
  nextEpisode?: string | null;
}

const STATUS_LABELS: Record<string, string> = {
  FINISHED: 'FINITO',
  RELEASING: 'IN CORSO',
  NOT_YET_RELEASED: 'IN ARRIVO',
  CANCELLED: 'CANCELLATO',
  HIATUS: 'IN PAUSA',
};

function formatStatusText(rawStatus: string | undefined | null): string {
  const normalized = (rawStatus || '').trim().toUpperCase();
  if (!normalized) return 'IN CORSO';
  return STATUS_LABELS[normalized] || normalized;
}

function formatRatingText(rating?: string | null, score?: string | null): string {
  const raw = (rating || score || '').trim();
  if (!raw) return 'N/D';
  const upper = raw.toUpperCase();
  if (upper.includes('/')) return upper;
  return `${upper} / 10`;
}

/**
 * Renders the 2-column technical specifications card ("DETTAGLI & SCHEDA TECNICA")
 * adapted from the mobile detail view for TV Leanback readability.
 */
export const DetailInfoTable: React.FC<DetailInfoTableProps> = React.memo(({
  audio,
  status,
  releaseDate,
  year,
  duration,
  studio,
  studios,
  episodesCount,
  totalEpisodes,
  rating,
  score,
  genres,
  nextEpisode,
}) => {
  const { theme, rt } = useUnistyles();
  void rt.themeName;

  const audioText = audio?.trim() ? audio.trim().toUpperCase() : 'GIAPPONESE';
  const statusText = formatStatusText(status);
  const releaseText = releaseDate?.trim()
    ? releaseDate.trim().toUpperCase()
    : year
      ? String(year)
      : 'N/D';
  const durationText = duration?.trim() ? duration.trim().toUpperCase() : '24 MIN';
  const studioText =
    studios && studios.length > 0
      ? studios.join(', ')
      : studio?.trim()
        ? studio.trim()
        : 'N/D';
  const episodesText = useMemo(
    () => formatDetailEpisodesCount(episodesCount, totalEpisodes),
    [episodesCount, totalEpisodes],
  );
  const ratingText = formatRatingText(rating, score);
  const genreText = genres.length > 0 ? genres.join(', ') : 'N/D';

  return (
    <View style={styles.infoTableSection}>
      <View style={styles.infoSectionHeadingRow}>
        <Info size={15} color={theme.colors.primary} weight="bold" />
        <Text style={styles.infoSectionHeading}>DETTAGLI & SCHEDA TECNICA</Text>
      </View>

      <View style={styles.infoTableCard}>
        {/* Riga 1: Audio & Stato */}
        <View style={styles.infoTableRow}>
          <View style={styles.infoTableCell}>
            <View style={styles.infoCellHeader}>
              <SpeakerHigh size={12} color={theme.colors.primary} weight="bold" />
              <Text style={styles.infoCellLabel}>AUDIO</Text>
            </View>
            <Text style={styles.infoCellValue} numberOfLines={1}>
              {audioText}
            </Text>
          </View>

          <View style={styles.infoTableCellDivider} />

          <View style={styles.infoTableCell}>
            <View style={styles.infoCellHeader}>
              <Pulse size={12} color={theme.colors.primary} weight="bold" />
              <Text style={styles.infoCellLabel}>STATO</Text>
            </View>
            <Text style={styles.infoCellValue} numberOfLines={1}>
              {statusText}
            </Text>
          </View>
        </View>

        {/* Riga 2: Uscita & Durata */}
        <View style={styles.infoTableRow}>
          <View style={styles.infoTableCell}>
            <View style={styles.infoCellHeader}>
              <CalendarBlank size={12} color={theme.colors.primary} weight="bold" />
              <Text style={styles.infoCellLabel}>USCITA</Text>
            </View>
            <Text style={styles.infoCellValue} numberOfLines={1}>
              {releaseText}
            </Text>
          </View>

          <View style={styles.infoTableCellDivider} />

          <View style={styles.infoTableCell}>
            <View style={styles.infoCellHeader}>
              <Clock size={12} color={theme.colors.primary} weight="bold" />
              <Text style={styles.infoCellLabel}>DURATA</Text>
            </View>
            <Text style={styles.infoCellValue} numberOfLines={1}>
              {durationText}
            </Text>
          </View>
        </View>

        {/* Riga 3: Studio & Episodi */}
        <View style={styles.infoTableRow}>
          <View style={styles.infoTableCell}>
            <View style={styles.infoCellHeader}>
              <Buildings size={12} color={theme.colors.primary} weight="bold" />
              <Text style={styles.infoCellLabel}>STUDIO</Text>
            </View>
            <Text style={styles.infoCellValue} numberOfLines={2}>
              {studioText}
            </Text>
          </View>

          <View style={styles.infoTableCellDivider} />

          <View style={styles.infoTableCell}>
            <View style={styles.infoCellHeader}>
              <FilmStrip size={12} color={theme.colors.primary} weight="bold" />
              <Text style={styles.infoCellLabel}>EPISODI</Text>
            </View>
            <Text style={styles.infoCellValue} numberOfLines={1}>
              {episodesText}
            </Text>
          </View>
        </View>

        {/* Riga 4: Voto & Genere */}
        <View style={nextEpisode ? styles.infoTableRow : styles.infoTableRowLast}>
          <View style={styles.infoTableCell}>
            <View style={styles.infoCellHeader}>
              <Star size={12} color={theme.colors.warning} weight="fill" />
              <Text style={styles.infoCellLabel}>VOTO</Text>
            </View>
            <Text style={styles.infoCellValue} numberOfLines={1}>
              {ratingText}
            </Text>
          </View>

          <View style={styles.infoTableCellDivider} />

          <View style={styles.infoTableCell}>
            <View style={styles.infoCellHeader}>
              <Tag size={12} color={theme.colors.primary} weight="bold" />
              <Text style={styles.infoCellLabel}>GENERE</Text>
            </View>
            <Text style={styles.infoCellValue} numberOfLines={2}>
              {genreText}
            </Text>
          </View>
        </View>

        {/* Riga 5 opzionale: Prossima uscita */}
        {nextEpisode ? (
          <View style={styles.infoTableRowLast}>
            <View style={styles.infoTableCell}>
              <View style={styles.infoCellHeader}>
                <CalendarBlank size={12} color={theme.colors.primary} weight="bold" />
                <Text style={styles.infoCellLabel}>PROSSIMA USCITA</Text>
              </View>
              <Text style={styles.infoCellValuePrimary} numberOfLines={1}>
                {nextEpisode.toUpperCase()}
              </Text>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
});

DetailInfoTable.displayName = 'DetailInfoTable';
