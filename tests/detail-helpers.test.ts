import { describe, it } from 'node:test';
import assert from 'node:assert';
import { chunkEpisodes, getPreferredServerId } from '../src/screens/detail/helpers';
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
});

