import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  chunkEpisodes,
  getPreferredServerId,
  getBatchIndexForEpisode,
  getEpisodeBatchIndex,
  getSafeBatchIndex,
  getBatchRangeLabel,
  sliceProgressiveEpisodes,
} from '../src/screens/detail/helpers';
import type { Episode, VideoServer } from '../src/types';


describe('Detail Screen Helpers', () => {
  describe('chunkEpisodes (Episode Batching)', () => {
    it('should return an empty array for empty, undefined, or null episode lists', () => {
      assert.deepStrictEqual(chunkEpisodes([]), []);
      assert.deepStrictEqual(chunkEpisodes(undefined), []);
      assert.deepStrictEqual(chunkEpisodes(null), []);
    });

    it('should create a single batch when episodes count is less than chunk size', () => {
      const episodes: Episode[] = Array.from({ length: 12 }, (_, i) => ({
        id: `ep-${i + 1}`,
        number: i + 1,
        title: `Episodio ${i + 1}`,
      }));

      const batches = chunkEpisodes(episodes, 25);
      assert.strictEqual(batches.length, 1);
      assert.strictEqual(batches[0].label, '1 - 12');
      assert.strictEqual(batches[0].startIndex, 0);
      assert.strictEqual(batches[0].endIndex, 11);
      assert.strictEqual(batches[0].episodes.length, 12);
    });

    it('should split long series (e.g. 64 episodes) into batches of 25 correctly', () => {
      const episodes: Episode[] = Array.from({ length: 64 }, (_, i) => ({
        id: `ep-${i + 1}`,
        number: i + 1,
        title: `Episodio ${i + 1}`,
      }));

      const batches = chunkEpisodes(episodes, 25);
      assert.strictEqual(batches.length, 3);

      assert.strictEqual(batches[0].label, '1 - 25');
      assert.strictEqual(batches[0].episodes.length, 25);
      assert.strictEqual(batches[0].episodes[0].number, 1);
      assert.strictEqual(batches[0].episodes[24].number, 25);

      assert.strictEqual(batches[1].label, '26 - 50');
      assert.strictEqual(batches[1].episodes.length, 25);
      assert.strictEqual(batches[1].episodes[0].number, 26);
      assert.strictEqual(batches[1].episodes[24].number, 50);

      assert.strictEqual(batches[2].label, '51 - 64');
      assert.strictEqual(batches[2].episodes.length, 14);
      assert.strictEqual(batches[2].episodes[0].number, 51);
      assert.strictEqual(batches[2].episodes[13].number, 64);
    });

    it('should default to batches of 20 when chunkSize is omitted', () => {
      const episodes: Episode[] = Array.from({ length: 45 }, (_, i) => ({
        id: `ep-${i + 1}`,
        number: i + 1,
        title: `Episodio ${i + 1}`,
      }));

      const batches = chunkEpisodes(episodes);
      assert.strictEqual(batches.length, 3);
      assert.strictEqual(batches[0].label, '1 - 20');
      assert.strictEqual(batches[0].episodes.length, 20);
      assert.strictEqual(batches[1].label, '21 - 40');
      assert.strictEqual(batches[1].episodes.length, 20);
      assert.strictEqual(batches[2].label, '41 - 45');
      assert.strictEqual(batches[2].episodes.length, 5);
    });

    it('should handle single-episode series or movies gracefully', () => {
      const singleEpisode: Episode[] = [
        {
          id: 'movie-1',
          number: 1,
          title: 'Il Film',
        },
      ];

      const batches = chunkEpisodes(singleEpisode, 25);
      assert.strictEqual(batches.length, 1);
      assert.strictEqual(batches[0].label, 'Episodio 1');
      assert.strictEqual(batches[0].episodes.length, 1);
    });

    it('should guard against negative or zero chunk size', () => {
      const episodes: Episode[] = [
        { id: 'ep-1', number: 1 },
        { id: 'ep-2', number: 2 },
      ];

      const batches = chunkEpisodes(episodes, 0);
      assert.strictEqual(batches.length, 2);
      assert.strictEqual(batches[0].label, 'Episodio 1');
      assert.strictEqual(batches[1].label, 'Episodio 2');
    });

    it('should floor fractional chunk sizes correctly', () => {
      const episodes: Episode[] = Array.from({ length: 25 }, (_, i) => ({
        id: `ep-${i + 1}`,
        number: i + 1,
      }));

      const batches = chunkEpisodes(episodes, 10.9);
      assert.strictEqual(batches.length, 3);
      assert.strictEqual(batches[0].episodes.length, 10);
      assert.strictEqual(batches[1].episodes.length, 10);
      assert.strictEqual(batches[2].episodes.length, 5);
    });

    it('should fallback to 1-based index if episode numbers are undefined', () => {
      const episodes: Episode[] = [
        { id: 'ep-a', number: undefined as any },
        { id: 'ep-b', number: undefined as any },
      ];

      const batches = chunkEpisodes(episodes, 25);
      assert.strictEqual(batches.length, 1);
      assert.strictEqual(batches[0].label, '1 - 2');
    });
  });

  describe('getPreferredServerId (Server Prioritization)', () => {
    it('should return default Server 9 when server list is empty or undefined', () => {
      assert.strictEqual(getPreferredServerId([]), '9');
      assert.strictEqual(getPreferredServerId(undefined), '9');
      assert.strictEqual(getPreferredServerId(null), '9');
    });

    it('should prioritize Server 9 when present regardless of position', () => {
      const servers: VideoServer[] = [
        { id: '8', name: 'Streamtape' },
        { id: '4', name: 'YouTube' },
        { id: '9', name: 'AnimeWorld Server' },
      ];

      assert.strictEqual(getPreferredServerId(servers), '9');
    });

    it('should fallback to Server 8 when Server 9 is unavailable', () => {
      const servers: VideoServer[] = [
        { id: '4', name: 'YouTube' },
        { id: '8', name: 'Streamtape' },
        { id: '2', name: 'DoodStream' },
      ];

      assert.strictEqual(getPreferredServerId(servers), '8');
    });

    it('should fallback down the priority chain to Server 25, 4, then 2', () => {
      const servers1: VideoServer[] = [
        { id: '4', name: 'YouTube' },
        { id: '25', name: 'Server 25' },
      ];
      assert.strictEqual(getPreferredServerId(servers1), '25');

      const servers2: VideoServer[] = [
        { id: '99', name: 'Unknown' },
        { id: '4', name: 'YouTube' },
      ];
      assert.strictEqual(getPreferredServerId(servers2), '4');

      const servers3: VideoServer[] = [
        { id: '99', name: 'Unknown' },
        { id: '2', name: 'DoodStream' },
      ];
      assert.strictEqual(getPreferredServerId(servers3), '2');
    });

    it('should fallback to first server in list if no priority server matches', () => {
      const servers: VideoServer[] = [
        { id: '99', name: 'Custom Mirror' },
        { id: '100', name: 'Another Mirror' },
      ];

      assert.strictEqual(getPreferredServerId(servers), '99');
    });
  });

  describe('getBatchIndexForEpisode', () => {
    const episodes: Episode[] = Array.from({ length: 65 }, (_, i) => ({
      id: `ep-${i + 1}`,
      number: i + 1,
      title: `Episodio ${i + 1}`,
    }));
    const batches = chunkEpisodes(episodes, 20); // 4 batches: 1-20, 21-40, 41-60, 61-65

    it('should return 0 when batches are empty or episode is undefined/null/0', () => {
      assert.strictEqual(getBatchIndexForEpisode([], 10), 0);
      assert.strictEqual(getBatchIndexForEpisode(batches, undefined), 0);
      assert.strictEqual(getBatchIndexForEpisode(batches, 0), 0);
      assert.strictEqual(getBatchIndexForEpisode(batches, -5), 0);
    });

    it('should resolve correct batch index for episodes across boundaries', () => {
      assert.strictEqual(getBatchIndexForEpisode(batches, 1), 0);
      assert.strictEqual(getBatchIndexForEpisode(batches, 20), 0);
      assert.strictEqual(getBatchIndexForEpisode(batches, 21), 1);
      assert.strictEqual(getBatchIndexForEpisode(batches, 40), 1);
      assert.strictEqual(getBatchIndexForEpisode(batches, 41), 2);
      assert.strictEqual(getBatchIndexForEpisode(batches, 60), 2);
      assert.strictEqual(getBatchIndexForEpisode(batches, 61), 3);
      assert.strictEqual(getBatchIndexForEpisode(batches, 65), 3);
    });

    it('should return 0 for out-of-range high episode numbers', () => {
      assert.strictEqual(getBatchIndexForEpisode(batches, 500), 0);
    });

    it('should support Episode 0 resolution for series starting at episode 0', () => {
      const episodesWithZero: Episode[] = Array.from({ length: 25 }, (_, i) => ({
        id: `ep-${i}`,
        number: i,
        title: `Episodio ${i}`,
      }));
      const zeroBatches = chunkEpisodes(episodesWithZero, 20); // batch 0: 0-19, batch 1: 20-24
      assert.strictEqual(getBatchIndexForEpisode(zeroBatches, 0), 0);
      assert.strictEqual(getBatchIndexForEpisode(zeroBatches, 19), 0);
      assert.strictEqual(getBatchIndexForEpisode(zeroBatches, 20), 1);
    });
  });

  describe('getEpisodeBatchIndex (Non-1-Based & Non-Contiguous Series)', () => {
    it('should return 0 for empty or null episodes or invalid numbers', () => {
      assert.strictEqual(getEpisodeBatchIndex([], 10), 0);
      assert.strictEqual(getEpisodeBatchIndex(undefined, 10), 0);
      assert.strictEqual(getEpisodeBatchIndex([{ id: '1', number: 1 }], undefined), 0);
      assert.strictEqual(getEpisodeBatchIndex([{ id: '1', number: 1 }], -1), 0);
    });

    it('should resolve batch index accurately for series starting at high episode numbers (e.g. Wano 892-1080)', () => {
      const wanoEpisodes: Episode[] = Array.from({ length: 188 }, (_, i) => ({
        id: `ep-${892 + i}`,
        number: 892 + i,
        title: `Episodio ${892 + i}`,
      }));

      // Episode 892 is at array index 0 -> batch 0 (NOT batch 44!)
      assert.strictEqual(getEpisodeBatchIndex(wanoEpisodes, 892, 20), 0);
      // Episode 911 is at array index 19 -> batch 0
      assert.strictEqual(getEpisodeBatchIndex(wanoEpisodes, 911, 20), 0);
      // Episode 912 is at array index 20 -> batch 1
      assert.strictEqual(getEpisodeBatchIndex(wanoEpisodes, 912, 20), 1);
      // Episode 931 is at array index 39 -> batch 1
      assert.strictEqual(getEpisodeBatchIndex(wanoEpisodes, 931, 20), 1);
      // Episode 1079 is at array index 187 -> batch 9
      assert.strictEqual(getEpisodeBatchIndex(wanoEpisodes, 1079, 20), 9);
    });

    it('should resolve Episode 0 correctly', () => {
      const episodes: Episode[] = [{ id: '0', number: 0 }, { id: '1', number: 1 }];
      assert.strictEqual(getEpisodeBatchIndex(episodes, 0, 20), 0);
    });

    it('should fallback cleanly when episode is not found in array', () => {
      const episodes: Episode[] = [{ id: '1', number: 1 }, { id: '2', number: 2 }];
      // Episode 50 not in array -> fallback computes Math.floor((50 - 1) / 20) = 2
      assert.strictEqual(getEpisodeBatchIndex(episodes, 50, 20), 2);
    });
  });

  describe('getSafeBatchIndex', () => {
    it('should return 0 when totalItems is 0 or negative', () => {
      assert.strictEqual(getSafeBatchIndex(5, 0), 0);
      assert.strictEqual(getSafeBatchIndex(5, -10), 0);
    });

    it('should clamp negative batch index to 0', () => {
      assert.strictEqual(getSafeBatchIndex(-3, 100), 0);
    });

    it('should clamp high batch index to totalBatches - 1', () => {
      // 50 items with chunkSize 20 -> 3 batches (0, 1, 2)
      assert.strictEqual(getSafeBatchIndex(10, 50, 20), 2);
      assert.strictEqual(getSafeBatchIndex(2, 50, 20), 2);
      assert.strictEqual(getSafeBatchIndex(1, 50, 20), 1);
    });
  });

  describe('getBatchRangeLabel', () => {
    it('should return empty string for empty episode lists', () => {
      assert.strictEqual(getBatchRangeLabel([], 0), '');
      assert.strictEqual(getBatchRangeLabel(undefined, 0), '');
    });

    it('should format standard episode range', () => {
      const episodes: Episode[] = Array.from({ length: 45 }, (_, i) => ({
        id: `ep-${i + 1}`,
        number: i + 1,
      }));
      assert.strictEqual(getBatchRangeLabel(episodes, 0, 20), 'Ep. 1-20');
      assert.strictEqual(getBatchRangeLabel(episodes, 1, 20), 'Ep. 21-40');
      assert.strictEqual(getBatchRangeLabel(episodes, 2, 20), 'Ep. 41-45');
    });

    it('should format non-1-based series using actual episode numbers', () => {
      const wanoEpisodes: Episode[] = Array.from({ length: 45 }, (_, i) => ({
        id: `ep-${892 + i}`,
        number: 892 + i,
      }));
      assert.strictEqual(getBatchRangeLabel(wanoEpisodes, 0, 20), 'Ep. 892-911');
      assert.strictEqual(getBatchRangeLabel(wanoEpisodes, 1, 20), 'Ep. 912-931');
      assert.strictEqual(getBatchRangeLabel(wanoEpisodes, 2, 20), 'Ep. 932-936');
    });

    it('should format single episode batch gracefully', () => {
      const single: Episode[] = [{ id: '1', number: 1 }];
      assert.strictEqual(getBatchRangeLabel(single, 0, 20), 'Ep. 1');
    });
  });

  describe('sliceProgressiveEpisodes', () => {

    const episodes: Episode[] = Array.from({ length: 100 }, (_, i) => ({
      id: `ep-${i + 1}`,
      number: i + 1,
      title: `Episodio ${i + 1}`,
    }));

    it('should return empty array for empty inputs', () => {
      assert.deepStrictEqual(sliceProgressiveEpisodes([], 0, 1), []);
      assert.deepStrictEqual(sliceProgressiveEpisodes(undefined as any, 0, 1), []);
    });

    it('should slice single batch of 20 when loadedBatchesCount is 1', () => {
      const slice0 = sliceProgressiveEpisodes(episodes, 0, 1, 20);
      assert.strictEqual(slice0.length, 20);
      assert.strictEqual(slice0[0].number, 1);
      assert.strictEqual(slice0[19].number, 20);

      const slice1 = sliceProgressiveEpisodes(episodes, 1, 1, 20);
      assert.strictEqual(slice1.length, 20);
      assert.strictEqual(slice1[0].number, 21);
      assert.strictEqual(slice1[19].number, 40);
    });

    it('should expand progressively when loadedBatchesCount increases (e.g. 2, 3 batches)', () => {
      const slice2Batches = sliceProgressiveEpisodes(episodes, 0, 2, 20);
      assert.strictEqual(slice2Batches.length, 40);
      assert.strictEqual(slice2Batches[0].number, 1);
      assert.strictEqual(slice2Batches[39].number, 40);

      const slice3BatchesFromBatch1 = sliceProgressiveEpisodes(episodes, 1, 3, 20);
      assert.strictEqual(slice3BatchesFromBatch1.length, 60);
      assert.strictEqual(slice3BatchesFromBatch1[0].number, 21);
      assert.strictEqual(slice3BatchesFromBatch1[59].number, 80);
    });

    it('should clamp cleanly at the end of the anime list without crashing', () => {
      const sliceNearEnd = sliceProgressiveEpisodes(episodes, 4, 3, 20); // starts at 80, asks for 60 -> only 20 left
      assert.strictEqual(sliceNearEnd.length, 20);
      assert.strictEqual(sliceNearEnd[0].number, 81);
      assert.strictEqual(sliceNearEnd[19].number, 100);
    });
  });
});

