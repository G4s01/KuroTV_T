import type { Episode, VideoServer } from '@/types';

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
  if (len > 90) return 12;
  if (len > 70) return 13;
  if (len > 55) return 15;
  if (len > 40) return 17;
  if (len > 28) return 19;
  return 22;
}

/**
 * Calculates responsive font size for anime main title in detail header.
 */
export function getDetailTitleFontSize(titleText: string): number {
  const len = titleText.length;
  if (len > 90) return 16;
  if (len > 70) return 19;
  if (len > 55) return 22;
  if (len > 40) return 26;
  if (len > 28) return 30;
  return 36;
}

