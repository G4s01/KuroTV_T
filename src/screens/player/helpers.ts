import type { AniSkipResult, AniSkipType, DirectVideoSource } from '@/types';
import { ENDING_COINCIDE_END_THRESHOLD_SECONDS } from '@/services/aniskip';
import { hexToRgba, oledTheme, type ThemeColors } from '@/theme';

function parseQualityResolutionScore(quality: string): number {
  const normalized = quality.trim().toLowerCase();
  if (!normalized) return 0;
  if (normalized.includes('4k') || normalized.includes('uhd')) return 2160;
  const pMatch = normalized.match(/(\d{3,4})\s*p/);
  if (pMatch && pMatch[1]) {
    return parseInt(pMatch[1], 10) || 0;
  }
  const numMatch = normalized.match(/(\d{3,4})/);
  if (numMatch && numMatch[1]) {
    return parseInt(numMatch[1], 10) || 0;
  }
  return 0;
}

/**
 * Resolves the highest quality playable stream URL from a DirectVideoSource.
 * Preserves the master playlist when demuxed HLS audio (#EXT-X-MEDIA) is declared.
 */
export function resolveBestStreamUrl(
  videoSource: DirectVideoSource | null | undefined,
): string | null {
  if (!videoSource) return null;

  if (videoSource.hasDemuxedAudio === true) {
    return videoSource.url || null;
  }

  const validQualities = Array.isArray(videoSource.qualities)
    ? videoSource.qualities.filter(
        (q) => typeof q?.url === 'string' && /^https?:\/\//i.test(q.url.trim()),
      )
    : [];

  if (validQualities.length >= 2) {
    const sorted = [...validQualities].sort(
      (a, b) =>
        parseQualityResolutionScore(b.quality) - parseQualityResolutionScore(a.quality),
    );
    return sorted[0].url.trim();
  }

  return videoSource.url || null;
}

export function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  if (h > 0) {
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }
  return `${pad(m)}:${pad(s)}`;
}

export function getSkipLabel(
  _skipType?: AniSkipType | null,
  variant: 'skip' | 'next' = 'skip',
): string {
  return variant === 'next' ? 'PROSSIMO' : 'SALTA';
}

export function getAutoSkipToast(skipType?: AniSkipType | null): string {
  switch (skipType) {
    case 'op':
    case 'mixed-op':
      return 'Opening saltata';
    case 'ed':
    case 'mixed-ed':
      return 'Ending saltata';
    case 'recap':
      return 'Recap saltato';
    default:
      return 'Sigla saltata';
  }
}

export type ChapterType = 'op' | 'ed' | 'recap' | 'post-credits' | 'episode';

export interface TimelineChapter {
  id: string;
  type: ChapterType;
  label: string;
  startTime: number;
  endTime: number;
  playedColor: string;
  unplayedColor: string;
  flex: number;
}

export interface ChapterBadgeInfo {
  type: ChapterType;
  label: string;
  color: string;
  borderColor: string;
  bgColor: string;
}

export type ChapterThemePalette = Pick<
  ThemeColors,
  | 'chapterOpening'
  | 'chapterRecap'
  | 'chapterEnding'
  | 'chapterPostCredits'
  | 'textSecondary'
  | 'borderSubtle'
  | 'surfaceGlass'
>;

export function computeTimelineChapters(
  duration: number,
  aniSkipResults?: AniSkipResult[],
  primaryColor: string = oledTheme.colors.primary,
  unplayedEpisodeColor: string = oledTheme.colors.surfaceSubtle,
  chapterColors?: Pick<
    ThemeColors,
    'chapterOpening' | 'chapterRecap' | 'chapterEnding' | 'chapterPostCredits'
  >,
): TimelineChapter[] {
  if (
    typeof duration !== 'number' ||
    isNaN(duration) ||
    !isFinite(duration) ||
    duration <= 0 ||
    !Array.isArray(aniSkipResults) ||
    aniSkipResults.length === 0
  ) {
    return [];
  }

  const palette = chapterColors ?? oledTheme.colors;

  interface CleanInterval {
    startTime: number;
    endTime: number;
    type: ChapterType;
    label: string;
    playedColor: string;
    unplayedColor: string;
  }

  const rawIntervals: CleanInterval[] = [];

  for (const item of aniSkipResults) {
    if (!item || !item.interval) continue;
    const { startTime, endTime } = item.interval;
    if (
      typeof startTime !== 'number' ||
      typeof endTime !== 'number' ||
      isNaN(startTime) ||
      isNaN(endTime)
    ) {
      continue;
    }

    const clampedStart = Math.max(0, startTime);
    const clampedEnd = Math.min(duration, endTime);
    if (clampedEnd <= clampedStart || clampedStart >= duration) {
      continue;
    }

    let type: ChapterType;
    let label: string;
    let playedColor: string;
    let unplayedColor: string;

    if (item.skipType === 'op' || item.skipType === 'mixed-op') {
      type = 'op';
      label = '[SIGLA INIZIALE]';
      playedColor = palette.chapterOpening;
      unplayedColor = hexToRgba(palette.chapterOpening, 0.28);
    } else if (item.skipType === 'ed' || item.skipType === 'mixed-ed') {
      type = 'ed';
      label = '[SIGLA FINALE]';
      playedColor = palette.chapterEnding;
      unplayedColor = hexToRgba(palette.chapterEnding, 0.28);
    } else if (item.skipType === 'recap') {
      type = 'recap';
      label = '[RECAP]';
      playedColor = palette.chapterRecap;
      unplayedColor = hexToRgba(palette.chapterRecap, 0.28);
    } else {
      continue;
    }

    rawIntervals.push({
      startTime: clampedStart,
      endTime: clampedEnd,
      type,
      label,
      playedColor,
      unplayedColor,
    });
  }

  if (rawIntervals.length === 0) {
    return [];
  }

  rawIntervals.sort((a, b) => a.startTime - b.startTime);

  const sortedIntervals: CleanInterval[] = [];
  for (const cur of rawIntervals) {
    if (sortedIntervals.length === 0) {
      sortedIntervals.push(cur);
      continue;
    }
    const prev = sortedIntervals[sortedIntervals.length - 1];
    if (cur.type === prev.type && cur.startTime <= prev.endTime) {
      prev.endTime = Math.max(prev.endTime, cur.endTime);
      continue;
    }
    if (cur.startTime < prev.endTime) {
      cur.startTime = prev.endTime;
    }
    if (cur.endTime > cur.startTime) {
      sortedIntervals.push(cur);
    }
  }

  if (sortedIntervals.length === 0) {
    return [];
  }

  const lastInterval = sortedIntervals[sortedIntervals.length - 1];
  if (
    lastInterval.type === 'ed' &&
    duration - lastInterval.endTime <= ENDING_COINCIDE_END_THRESHOLD_SECONDS
  ) {
    lastInterval.endTime = duration;
  }

  const chapters: TimelineChapter[] = [];
  let cursor = 0;
  let segIndex = 0;

  for (const interval of sortedIntervals) {
    if (interval.startTime > cursor) {
      const len = interval.startTime - cursor;
      chapters.push({
        id: `chapter-${segIndex++}-episode`,
        type: 'episode',
        label: '[EPISODIO]',
        startTime: cursor,
        endTime: interval.startTime,
        playedColor: primaryColor,
        unplayedColor: unplayedEpisodeColor,
        flex: Math.max(0.1, len),
      });
    }

    const intLen = interval.endTime - interval.startTime;
    chapters.push({
      id: `chapter-${segIndex++}-${interval.type}`,
      type: interval.type,
      label: interval.label,
      startTime: interval.startTime,
      endTime: interval.endTime,
      playedColor: interval.playedColor,
      unplayedColor: interval.unplayedColor,
      flex: Math.max(0.1, intLen),
    });

    cursor = interval.endTime;
  }

  if (cursor < duration) {
    const isAfterEnding = sortedIntervals.some((i) => i.type === 'ed');
    const isPostCredits =
      isAfterEnding && duration - cursor > ENDING_COINCIDE_END_THRESHOLD_SECONDS;
    const tailLen = duration - cursor;

    chapters.push({
      id: `chapter-${segIndex++}-${isPostCredits ? 'post-credits' : 'episode'}`,
      type: isPostCredits ? 'post-credits' : 'episode',
      label: isPostCredits ? '[POST-CREDITS]' : '[EPISODIO]',
      startTime: cursor,
      endTime: duration,
      playedColor: isPostCredits ? palette.chapterPostCredits : primaryColor,
      unplayedColor: isPostCredits
        ? hexToRgba(palette.chapterPostCredits, 0.28)
        : unplayedEpisodeColor,
      flex: Math.max(0.1, tailLen),
    });
  }

  if (chapters.length <= 1) {
    return [];
  }

  return chapters;
}

export function findChapterAtTime(
  time: number,
  chapters: TimelineChapter[],
): TimelineChapter | null {
  if (
    typeof time !== 'number' ||
    isNaN(time) ||
    !Array.isArray(chapters) ||
    chapters.length === 0
  ) {
    return null;
  }
  for (const ch of chapters) {
    if (time >= ch.startTime && time < ch.endTime) {
      return ch;
    }
  }
  const last = chapters[chapters.length - 1];
  if (time >= last.endTime) return last;
  if (time <= chapters[0].startTime) return chapters[0];
  return null;
}

export function getAniSkipChapterBadge(
  targetTime: number,
  duration: number,
  aniSkipResults?: AniSkipResult[],
  themeColors: ChapterThemePalette = oledTheme.colors,
): ChapterBadgeInfo {
  if (
    typeof targetTime === 'number' &&
    !isNaN(targetTime) &&
    isFinite(targetTime) &&
    Array.isArray(aniSkipResults) &&
    aniSkipResults.length > 0
  ) {
    for (const skip of aniSkipResults) {
      if (
        skip &&
        skip.interval &&
        typeof skip.interval.startTime === 'number' &&
        typeof skip.interval.endTime === 'number'
      ) {
        let effEnd = skip.interval.endTime;
        if (
          (skip.skipType === 'ed' || skip.skipType === 'mixed-ed') &&
          duration > 0 &&
          duration - effEnd <= ENDING_COINCIDE_END_THRESHOLD_SECONDS
        ) {
          effEnd = duration;
        }
        if (targetTime >= skip.interval.startTime && targetTime <= effEnd) {
          if (skip.skipType === 'op' || skip.skipType === 'mixed-op') {
            return {
              type: 'op',
              label: '[SIGLA INIZIALE]',
              color: themeColors.chapterOpening,
              borderColor: hexToRgba(themeColors.chapterOpening, 0.45),
              bgColor: hexToRgba(themeColors.chapterOpening, 0.12),
            };
          }
          if (skip.skipType === 'ed' || skip.skipType === 'mixed-ed') {
            return {
              type: 'ed',
              label: '[SIGLA FINALE]',
              color: themeColors.chapterEnding,
              borderColor: hexToRgba(themeColors.chapterEnding, 0.45),
              bgColor: hexToRgba(themeColors.chapterEnding, 0.12),
            };
          }
          if (skip.skipType === 'recap') {
            return {
              type: 'recap',
              label: '[RECAP]',
              color: themeColors.chapterRecap,
              borderColor: hexToRgba(themeColors.chapterRecap, 0.45),
              bgColor: hexToRgba(themeColors.chapterRecap, 0.12),
            };
          }
        }
      }
    }

    const endingSkip = aniSkipResults.find(
      (s) => s && (s.skipType === 'ed' || s.skipType === 'mixed-ed'),
    );
    if (
      endingSkip &&
      endingSkip.interval &&
      typeof endingSkip.interval.endTime === 'number' &&
      targetTime > endingSkip.interval.endTime &&
      duration > 0 &&
      endingSkip.interval.endTime < duration - ENDING_COINCIDE_END_THRESHOLD_SECONDS
    ) {
      return {
        type: 'post-credits',
        label: '[POST-CREDITS]',
        color: themeColors.chapterPostCredits,
        borderColor: hexToRgba(themeColors.chapterPostCredits, 0.45),
        bgColor: hexToRgba(themeColors.chapterPostCredits, 0.12),
      };
    }
  }

  return {
    type: 'episode',
    label: '[EPISODIO]',
    color: themeColors.textSecondary,
    borderColor: themeColors.borderSubtle,
    bgColor: themeColors.surfaceGlass,
  };
}


