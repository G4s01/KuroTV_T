import type { Episode, VideoServer } from '@/types';

export interface EpisodeBatch {
  label: string;
  startIndex: number;
  endIndex: number;
  episodes: Episode[];
}

/**
 * Splits an array of episodes into batches of `chunkSize` (default 25)
 * for TV remote navigation.
 */
export function chunkEpisodes(
  episodes: Episode[] | undefined | null,
  chunkSize = 25,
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
