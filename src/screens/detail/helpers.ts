import { Linking, Platform } from 'react-native';
import * as IntentLauncher from 'expo-intent-launcher';
import type { AniListMedia, AnimeDetail, Episode, VideoServer } from '@/types';
import type { WatchProgressItem } from '@/services/storage';
import type { MalAnimeListEntry, MalListStatusValue } from '@/services/mal/types';

const TRACKED_MAL_STATUSES: ReadonlySet<string> = new Set<MalListStatusValue>([
  'watching',
  'plan_to_watch',
  'completed',
]);

/**
 * Returns true if the given MAL status belongs to the tracked lists
 * monitored by KuroTV (`watching`, `plan_to_watch`, `completed`).
 */
export function isTrackedMalStatus(
  status?: string | null,
): status is MalListStatusValue {
  return typeof status === 'string' && TRACKED_MAL_STATUSES.has(status);
}

/**
 * Formats the MyAnimeList status card label for a tracked entry,
 * or returns null when the entry is absent or not in a tracked list.
 */
export function formatMalStatusCardLabel(
  entry: MalAnimeListEntry | null | undefined,
): string | null {
  if (!entry || !isTrackedMalStatus(entry.status)) return null;
  const totalStr = entry.numEpisodes > 0 ? `/${entry.numEpisodes}` : '/?';
  if (entry.status === 'plan_to_watch') {
    return 'MAL: DA GUARDARE';
  }
  if (entry.status === 'completed') {
    return entry.score > 0
      ? `MAL: COMPLETATO • ★ ${entry.score}`
      : 'MAL: COMPLETATO';
  }
  return `MAL: IN CORSO • EP. ${entry.watchedEpisodes}${totalStr}`;
}

export interface EpisodeBatch {
  label: string;
  startIndex: number;
  endIndex: number;
  episodes: Episode[];
}

/**
 * Splits an array of episodes into batches of `chunkSize` (default 20)
 * for TV remote navigation.
 */
export function chunkEpisodes(
  episodes: Episode[] | undefined | null,
  chunkSize = 20,
): EpisodeBatch[] {
  if (!episodes || episodes.length === 0) {
    return [];
  }

  const safeChunkSize = Math.max(1, Math.floor(chunkSize));
  const batches: EpisodeBatch[] = [];

  for (let i = 0; i < episodes.length; i += safeChunkSize) {
    const chunk = episodes.slice(i, i + safeChunkSize);
    const startNum = chunk[0]?.number ?? i + 1;
    const endNum = chunk[chunk.length - 1]?.number ?? i + chunk.length;

    batches.push({
      label: startNum === endNum ? `Episodio ${startNum}` : `${startNum} - ${endNum}`,
      startIndex: i,
      endIndex: i + chunk.length - 1,
      episodes: chunk,
    });
  }

  return batches;
}

/**
 * Returns the preferred server ID from available servers.
 * Prioritizes Server 9 (AnimeWorld internal server), then Server 8 (Streamtape),
 * then the first server in the list.
 */
export function getPreferredServerId(
  servers: VideoServer[] | undefined | null,
  defaultPreferred = '9',
): string {
  if (!servers || servers.length === 0) {
    return defaultPreferred;
  }

  // Check if preferred default exists
  if (servers.some((s) => s.id === defaultPreferred)) {
    return defaultPreferred;
  }

  // Fallback priority: Server 8, then Server 4, then first server
  const fallbackPriority = ['8', '25', '4', '2'];
  for (const fallbackId of fallbackPriority) {
    if (servers.some((s) => s.id === fallbackId)) {
      return fallbackId;
    }
  }

  return servers[0].id;
}

/**
 * Computes the 0-based batch index corresponding to a given episode number.
 * Supports episode 0 and non-contiguous episode numbering.
 */
export function getBatchIndexForEpisode(
  batches: EpisodeBatch[],
  episodeNumber: number | undefined | null,
): number {
  if (
    !batches ||
    batches.length === 0 ||
    episodeNumber === undefined ||
    episodeNumber === null ||
    episodeNumber < 0
  ) {
    return 0;
  }
  const found = batches.findIndex(
    (b) =>
      b.episodes.length > 0 &&
      episodeNumber >= (b.episodes[0]?.number ?? 0) &&
      episodeNumber <= (b.episodes[b.episodes.length - 1]?.number ?? 20),
  );
  return found >= 0 ? found : 0;
}

/**
 * Computes the 0-based batch index for an episode by finding its index in the episodes list.
 * Safely handles any episode numbering (e.g. series starting at episode 892, episode 0, or gaps).
 */
export function getEpisodeBatchIndex(
  episodes: Episode[] | undefined | null,
  episodeNumber: number | undefined | null,
  chunkSize = 20,
): number {
  if (
    !episodes ||
    episodes.length === 0 ||
    episodeNumber === undefined ||
    episodeNumber === null ||
    episodeNumber < 0
  ) {
    return 0;
  }
  const epIndex = episodes.findIndex((e) => e.number === episodeNumber);
  if (epIndex >= 0) {
    return Math.floor(epIndex / Math.max(1, chunkSize));
  }
  return Math.max(0, Math.floor(Math.max(0, episodeNumber - 1) / Math.max(1, chunkSize)));
}

/**
 * Clamps a batch index to stay strictly within valid batch boundaries [0, totalBatches - 1].
 */
export function getSafeBatchIndex(
  batchIndex: number,
  totalItems: number,
  chunkSize = 20,
): number {
  if (totalItems <= 0) return 0;
  const totalBatches = Math.max(1, Math.ceil(totalItems / Math.max(1, chunkSize)));
  return Math.min(Math.max(0, batchIndex), totalBatches - 1);
}

/**
 * Returns a human-readable episode range label (e.g. "Ep. 892-911") based on the actual
 * episodes in that batch.
 */
export function getBatchRangeLabel(
  episodes: Episode[] | undefined | null,
  batchIndex: number,
  chunkSize = 20,
): string {
  if (!episodes || episodes.length === 0) return '';
  const safeIndex = getSafeBatchIndex(batchIndex, episodes.length, chunkSize);
  const start = safeIndex * chunkSize;
  const slice = episodes.slice(start, start + chunkSize);
  if (slice.length === 0) return '';
  const startNum = slice[0]?.number;
  const endNum = slice[slice.length - 1]?.number;
  if (startNum === undefined) return `Ep. ${start + 1}-${start + slice.length}`;
  if (startNum === endNum) return `Ep. ${startNum}`;
  return `Ep. ${startNum}-${endNum}`;
}

/**
 * Computes the slice of episodes to display when progressively loading batches.
 */
export function sliceProgressiveEpisodes(
  allEpisodes: Episode[],
  activeBatchIndex: number,
  loadedBatchesCount: number,
  chunkSize = 20,
): Episode[] {
  if (!allEpisodes || allEpisodes.length === 0) return [];
  const start = Math.max(0, activeBatchIndex * chunkSize);
  const count = Math.max(1, loadedBatchesCount) * chunkSize;
  return allEpisodes.slice(start, start + count);
}

/**
 * Calculates responsive font size for episode titles to prevent clipping.
 */
export function getEpisodeTitleFontSize(titleText: string): number {
  const len = titleText.length;
  if (len > 90) return 10;
  if (len > 70) return 11;
  if (len > 55) return 13;
  if (len > 40) return 14;
  if (len > 28) return 16;
  return 18;
}

/**
 * Calculates responsive font size for anime main title in detail header.
 */
export function getDetailTitleFontSize(titleText: string): number {
  const len = titleText.length;
  if (len > 90) return 13;
  if (len > 70) return 15;
  if (len > 55) return 17;
  if (len > 40) return 19;
  if (len > 28) return 22;
  return 26;
}

export interface TrailerLaunchResult {
  ok: boolean;
  reason?: 'invalid' | 'unsupported';
}

export interface TrailerLaunchDeps {
  linking?: Pick<typeof Linking, 'canOpenURL' | 'openURL'>;
  intentLauncher?: {
    startActivityAsync: (activityAction: string, params?: Record<string, unknown>) => Promise<unknown>;
  };
  platformOs?: string;
}

const ANDROID_ACTION_VIEW = 'android.intent.action.VIEW';
const ANDROID_FLAG_ACTIVITY_NEW_TASK = 0x10000000;

/**
 * Opens an external trailer URL in YouTube or an installed Android TV browser.
 * Falls back cleanly on Android TV via IntentLauncher and reports unsupported devices
 * without throwing or displaying blocking native dialogs.
 */
export async function openTrailerExternal(
  rawUrl: string | undefined | null,
  deps?: TrailerLaunchDeps,
): Promise<TrailerLaunchResult> {
  const url = (rawUrl || '').trim();
  if (!/^https?:\/\//i.test(url)) {
    return { ok: false, reason: 'invalid' };
  }

  const linking = deps?.linking ?? Linking;
  const intentLauncher = deps?.intentLauncher ?? IntentLauncher;
  const platformOs = deps?.platformOs ?? Platform.OS;

  try {
    const canOpen = await linking.canOpenURL(url);
    if (canOpen) {
      await linking.openURL(url);
      return { ok: true };
    }
  } catch {
    // Fall through to Android intent fallback below.
  }

  if (platformOs === 'android') {
    try {
      await intentLauncher.startActivityAsync(
        ANDROID_ACTION_VIEW,
        {
          data: url,
          flags: ANDROID_FLAG_ACTIVITY_NEW_TASK,
        },
      );
      return { ok: true };
    } catch {
      // No external app/browser registered for HTTP(S) intents on this TV.
    }
  }

  return { ok: false, reason: 'unsupported' };
}

/**
 * Builds a fallback YouTube search URL when the anime page has no direct trailer URL.
 */
export function buildYouTubeTrailerSearchUrl(title: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title.trim()} trailer official`)}`;
}

/**
 * Resolves external MyAnimeList and AniList URLs using scraped links, IDs, or title search fallback.
 */
export function resolveExternalAnimeLinks(params: {
  title: string;
  detail?: Pick<AnimeDetail, 'malId' | 'myanimelistLink' | 'anilistId' | 'anilistLink'> | null;
  aniListMedia?: Pick<AniListMedia, 'id' | 'idMal'> | null;
}): { malUrl: string; anilistUrl: string } {
  const safeTitle = (params.title || '').trim();
  const resolvedMalId = params.detail?.malId || params.aniListMedia?.idMal || undefined;
  const resolvedAniListId = params.detail?.anilistId || params.aniListMedia?.id || undefined;

  const malUrl =
    params.detail?.myanimelistLink?.trim() ||
    (resolvedMalId
      ? `https://myanimelist.net/anime/${resolvedMalId}`
      : `https://myanimelist.net/anime.php?q=${encodeURIComponent(safeTitle)}`);

  const anilistUrl =
    params.detail?.anilistLink?.trim() ||
    (resolvedAniListId
      ? `https://anilist.co/anime/${resolvedAniListId}`
      : `https://anilist.co/search/anime?search=${encodeURIComponent(safeTitle)}`);

  return { malUrl, anilistUrl };
}

/**
 * Derives normalized hero display metadata from AnimeWorld detail and AniList enrichment.
 */
export function deriveDetailHeroMetadata(
  detail: AnimeDetail,
  aniListData: AniListMedia | null | undefined,
  initialTitle: string,
) {
  const title = detail.title || initialTitle;
  const backdropUrl = aniListData?.bannerImage || detail.banner || detail.thumbnail;
  const posterUrl =
    aniListData?.coverImage?.large || aniListData?.coverImage?.extraLarge || detail.thumbnail;
  const score = aniListData?.averageScore
    ? `${(aniListData.averageScore / 10).toFixed(1)}`
    : detail.rating || detail.score
      ? `${detail.rating || detail.score}`
      : null;
  const studios =
    detail.studios && detail.studios.length > 0 ? detail.studios : aniListData?.studios || null;
  const genres = detail.genres && detail.genres.length > 0 ? detail.genres : aniListData?.genres || [];

  return {
    title,
    romajiTitle: aniListData?.title?.romaji,
    backdropUrl,
    posterUrl,
    score,
    studio: detail.studio || aniListData?.studios?.[0] || null,
    studios,
    year: detail.releaseYear || aniListData?.seasonYear,
    status: detail.status || aniListData?.status || 'In corso',
    duration: detail.duration || (aniListData?.duration ? `${aniListData.duration} min` : undefined),
    synopsis:
      detail.synopsis ||
      aniListData?.description?.replace(/<[^>]+>/g, '') ||
      'Nessuna sinossi disponibile.',
    genres,
    servers: detail.servers || ([] as VideoServer[]),
    externalLinks: resolveExternalAnimeLinks({ title, detail, aniListMedia: aniListData }),
  };
}

export interface DetailPlayTarget {
  episode: Episode | undefined;
  hasStartedWatching: boolean;
}

/**
 * Resolves the target episode for the primary Play/Resume button on the Detail screen.
 * Resumes an in-progress episode or advances to the next unwatched episode after completion.
 */
export function resolveDetailPlayTarget(
  episodes: Episode[],
  progressMap: Map<number, number>,
  latestProgress?: WatchProgressItem,
): DetailPlayTarget {
  if (!episodes || episodes.length === 0) {
    return { episode: undefined, hasStartedWatching: false };
  }

  if (latestProgress) {
    const matchedIdx = episodes.findIndex(
      (ep) =>
        (latestProgress.episodeId && ep.id === latestProgress.episodeId) ||
        ep.number === latestProgress.episodeNumber,
    );
    if (matchedIdx !== -1) {
      const pct = Math.max(latestProgress.percentage || 0, progressMap.get(episodes[matchedIdx].number) || 0);
      const isCompleted = Boolean(latestProgress.isCompleted || pct >= 90);
      if (!isCompleted) {
        return {
          episode: episodes[matchedIdx],
          hasStartedWatching: Boolean((latestProgress.currentTime || 0) > 0 || pct > 0),
        };
      }
      const nextUnwatched = episodes.slice(matchedIdx + 1).find((ep) => {
        const epPct = progressMap.get(ep.number) ?? 0;
        return epPct < 90;
      });
      if (nextUnwatched) {
        const nextPct = progressMap.get(nextUnwatched.number) ?? 0;
        return {
          episode: nextUnwatched,
          hasStartedWatching: nextPct > 0 || progressMap.size > 0,
        };
      }
      return {
        episode: episodes[matchedIdx],
        hasStartedWatching: true,
      };
    }
  }

  return {
    episode: episodes[0],
    hasStartedWatching: (progressMap.get(episodes[0].number) ?? 0) > 0,
  };
}

/**
 * Formats the episodes count string for the technical info table (e.g. "7 / 12", "12", or "7 / ?").
 */
export function formatDetailEpisodesCount(
  episodesCount: number,
  totalEpisodes?: number | string | null,
): string {
  if (totalEpisodes !== undefined && totalEpisodes !== null) {
    const totalStr = String(totalEpisodes).trim();
    if (totalStr.includes('/')) {
      return totalStr;
    }
    if (totalStr.includes('?')) {
      return episodesCount > 0 ? `${episodesCount} / ${totalStr}` : totalStr;
    }
    const totalNum = Number(totalStr);
    if (!Number.isNaN(totalNum) && totalNum > 0) {
      if (episodesCount > 0 && episodesCount < totalNum) {
        return `${episodesCount} / ${totalNum}`;
      }
      return String(totalNum);
    }
    if (totalStr) {
      return totalStr;
    }
  }
  return episodesCount > 0 ? String(episodesCount) : 'N/D';
}

export const BACKDROP_GRADIENT_LOCATIONS: [number, number, number] = [0, 0.4, 0.95];

export interface DetailBackdropThemeColors {
  background: string;
  scrimStart: string;
  scrimMid: string;
  scrimEnd: string;
}

/**
 * Returns memo-friendly vertical and horizontal gradient stop colors for the detail backdrop.
 */
export function getDetailBackdropColors(
  colors: DetailBackdropThemeColors,
): { vertical: [string, string, string]; horizontal: [string, string, string] } {
  return {
    vertical: [colors.scrimStart, colors.scrimMid, colors.background],
    horizontal: [colors.scrimEnd, colors.scrimMid, colors.scrimStart],
  };
}

