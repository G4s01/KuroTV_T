import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  animeQueryKeys,
  homeQueryOptions,
  latestEpisodesQueryOptions,
  animeDetailQueryOptions,
  animeSearchQueryOptions,
  episodeVideoQueryOptions,
  aniListMediaQueryOptions,
  prefetchAnimeDetail,
  prefetchEpisodeVideo,
} from '../src/services/queries/anime-queries';
import type { QueryClient } from '@tanstack/react-query';

describe('React Query Anime Queries', () => {
  it('should generate consistent and hierarchical query keys', () => {
    assert.deepStrictEqual(animeQueryKeys.home(), ['anime', 'home']);
    assert.deepStrictEqual(animeQueryKeys.latest(2), ['anime', 'latest', 2]);
    assert.deepStrictEqual(animeQueryKeys.detail('solo-leveling'), [
      'anime',
      'detail',
      'solo-leveling',
    ]);
    assert.deepStrictEqual(animeQueryKeys.search('Jujutsu'), [
      'anime',
      'search',
      'Jujutsu',
    ]);
    assert.deepStrictEqual(animeQueryKeys.video('data-123', '9'), [
      'anime',
      'video',
      'data-123',
      '9',
    ]);
    assert.deepStrictEqual(animeQueryKeys.anilist(151807, null), [
      'anime',
      'anilist',
      151807,
      null,
    ]);
    assert.deepStrictEqual(animeQueryKeys.anilist(null, 'Solo Leveling'), [
      'anime',
      'anilist',
      null,
      'Solo Leveling',
    ]);
  });

  it('should define appropriate staleTime and gcTime for TV navigation', () => {
    const homeOpts = homeQueryOptions();
    assert.strictEqual(homeOpts.staleTime, 10 * 60 * 1000); // 10 min
    assert.strictEqual(homeOpts.gcTime, 30 * 60 * 1000);
    assert.strictEqual(homeOpts.retry, 0);

    const latestOpts = latestEpisodesQueryOptions(1);
    assert.strictEqual(latestOpts.staleTime, 5 * 60 * 1000);

    const detailOpts = animeDetailQueryOptions('sl-1');
    assert.strictEqual(detailOpts.staleTime, 30 * 60 * 1000);
    assert.strictEqual(detailOpts.enabled, true);
    assert.strictEqual(detailOpts.retry, 2);
    assert.strictEqual(typeof detailOpts.retryDelay, 'function');

    const emptyDetailOpts = animeDetailQueryOptions('');
    assert.strictEqual(emptyDetailOpts.enabled, false);

    const videoOpts = episodeVideoQueryOptions({
      id: 'ep-1',
      number: 1,
      dataId: 'd-1',
    });
    assert.strictEqual(videoOpts.staleTime, 5 * 60 * 1000);
    assert.strictEqual(videoOpts.enabled, true);

    const noDataVideoOpts = episodeVideoQueryOptions({
      id: 'ep-1',
      number: 1,
    });
    assert.strictEqual(noDataVideoOpts.enabled, false);

    const anilistOpts = aniListMediaQueryOptions(12345, null);
    assert.strictEqual(anilistOpts.staleTime, 24 * 60 * 60 * 1000);
    assert.strictEqual(anilistOpts.enabled, true);

    const disabledAnilistOpts = aniListMediaQueryOptions(null, '');
    assert.strictEqual(disabledAnilistOpts.enabled, false);
  });

  it('should invoke prefetch on query client when valid IDs are supplied', async () => {
    let prefetchedKey: unknown = null;

    const mockQueryClient = {
      prefetchQuery: async (options: { queryKey: unknown }) => {
        prefetchedKey = options.queryKey;
      },
    } as unknown as QueryClient;

    await prefetchAnimeDetail(mockQueryClient, 'anime-xyz');
    assert.deepStrictEqual(prefetchedKey, ['anime', 'detail', 'anime-xyz']);

    await prefetchEpisodeVideo(mockQueryClient, {
      id: 'ep-1',
      number: 1,
      dataId: 'aw-ep-1',
    }, '9');
    assert.deepStrictEqual(prefetchedKey, ['anime', 'video', 'aw-ep-1', '9']);
  });
});

