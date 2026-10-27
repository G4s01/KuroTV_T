import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import axios from 'axios';
import { KitsuService } from '../src/services/kitsu';
import { AppStorage } from '../src/services/storage';

describe('Kitsu Edge API Service & Metadata Caching', () => {
  beforeEach(() => {
    AppStorage.clearCache();
  });

  describe('findKitsuAnimeId', () => {
    it('should find Kitsu anime ID via MyAnimeList external ID mapping and cache in MMKV', async () => {
      const originalGet = axios.get;
      let requestedUrl = '';

      try {
        axios.get = (async (url: string) => {
          requestedUrl = url;
          return {
            data: {
              data: [
                {
                  id: '412',
                  type: 'mappings',
                  relationships: {
                    item: {
                      data: {
                        id: '3936',
                        type: 'anime',
                      },
                    },
                  },
                },
              ],
            },
          };
        }) as unknown as typeof axios.get;

        const kitsuId = await KitsuService.findKitsuAnimeId({
          malId: 5114,
          anilistId: 5114,
          title: 'Fullmetal Alchemist: Brotherhood',
        });

        assert.strictEqual(kitsuId, '3936');
        assert.ok(requestedUrl.includes('filter[externalSite]=myanimelist/anime'));
        assert.ok(requestedUrl.includes('filter[externalId]=5114'));

        // Verify it was cached in MMKV
        assert.strictEqual(AppStorage.getKitsuAnimeId('mal:5114'), '3936');

        // Second lookup should use cache without invoking axios.get
        axios.get = (() => {
          throw new Error('Network should not be called when cached in MMKV');
        }) as unknown as typeof axios.get;

        const cachedId = await KitsuService.findKitsuAnimeId({ malId: 5114 });
        assert.strictEqual(cachedId, '3936');
      } finally {
        axios.get = originalGet;
      }
    });

    it('should fallback to AniList external ID mapping when MAL ID is absent or fails', async () => {
      const originalGet = axios.get;
      const requestedUrls: string[] = [];

      try {
        axios.get = (async (url: string) => {
          requestedUrls.push(url);
          if (url.includes('externalSite]=myanimelist/anime')) {
            return { data: { data: [] } };
          }
          if (url.includes('externalSite]=anilist/anime')) {
            return {
              data: {
                data: [
                  {
                    id: '255056',
                    type: 'mappings',
                    relationships: {
                      item: {
                        data: {
                          id: '3936',
                          type: 'anime',
                        },
                      },
                    },
                  },
                ],
              },
            };
          }
          return { data: { data: [] } };
        }) as unknown as typeof axios.get;

        const kitsuId = await KitsuService.findKitsuAnimeId({
          malId: 999999,
          anilistId: 5114,
          title: 'Fullmetal Alchemist',
        });

        assert.strictEqual(kitsuId, '3936');
        assert.strictEqual(requestedUrls.length, 2);
        assert.ok(requestedUrls[0].includes('externalSite]=myanimelist/anime'));
        assert.ok(requestedUrls[1].includes('externalSite]=anilist/anime'));
        assert.strictEqual(AppStorage.getKitsuAnimeId('anilist:5114'), '3936');
      } finally {
        axios.get = originalGet;
      }
    });

    it('should fallback to sanitized text search on Kitsu catalog when mappings are absent', async () => {
      const originalGet = axios.get;
      let searchedQuery = '';

      try {
        axios.get = (async (url: string) => {
          searchedQuery = url;
          return {
            data: {
              data: [
                {
                  id: '3936',
                  type: 'anime',
                },
              ],
            },
          };
        }) as unknown as typeof axios.get;

        const kitsuId = await KitsuService.findKitsuAnimeId({
          title: 'Fullmetal Alchemist Brotherhood (ITA)',
        });

        assert.strictEqual(kitsuId, '3936');
        assert.ok(searchedQuery.includes('/anime?filter[text]='));
        // Verify audio tag (ITA) was stripped
        assert.ok(!searchedQuery.includes('ITA'));
        assert.ok(searchedQuery.includes('Fullmetal'));
      } finally {
        axios.get = originalGet;
      }
    });
  });

  describe('fetchEpisodesBatch', () => {
    it('should fetch, parse and map episode metadata correctly', async () => {
      const originalGet = axios.get;
      let requestedUrl = '';

      try {
        axios.get = (async (url: string) => {
          requestedUrl = url;
          return {
            data: {
              data: [
                {
                  id: '66063',
                  type: 'episodes',
                  attributes: {
                    number: 1,
                    canonicalTitle: 'Fullmetal Alchemist',
                    synopsis: 'After escaping from Central Prison...<br>Source: TV',
                    description: 'After escaping from Central Prison...<br>Source: TV',
                    airdate: '2009-04-05',
                    length: 24,
                    thumbnail: {
                      original: 'https://media.kitsu.app/episodes/thumbnails/66063/original.jpg',
                      medium: 'https://media.kitsu.app/episodes/thumbnails/66063/medium.jpg',
                    },
                  },
                },
                {
                  id: '66064',
                  type: 'episodes',
                  attributes: {
                    number: 2,
                    canonicalTitle: 'The First Day',
                    synopsis: 'Edward and Alphonse recall their past.',
                    airdate: '2009-04-12',
                    length: 24,
                    thumbnail: {
                      original: 'https://media.kitsu.app/episodes/thumbnails/66064/original.jpg',
                    },
                  },
                },
              ],
            },
          };
        }) as unknown as typeof axios.get;

        const episodes = await KitsuService.fetchEpisodesBatch('3936', [1, 2]);

        assert.ok(requestedUrl.includes('/anime/3936/episodes?filter[number]=1,2'));
        assert.ok(requestedUrl.includes('page[limit]=20'));

        assert.ok(episodes[1]);
        assert.strictEqual(episodes[1].episodeNumber, 1);
        assert.strictEqual(episodes[1].title, 'Fullmetal Alchemist');
        assert.strictEqual(episodes[1].airdate, '2009-04-05');
        assert.strictEqual(episodes[1].length, 24);
        assert.strictEqual(
          episodes[1].thumbnail,
          'https://media.kitsu.app/episodes/thumbnails/66063/original.jpg',
        );
        assert.ok(!episodes[1].synopsis?.includes('<br>'));

        assert.ok(episodes[2]);
        assert.strictEqual(episodes[2].episodeNumber, 2);
        assert.strictEqual(episodes[2].title, 'The First Day');

        // Verify stored in MMKV
        const stored = AppStorage.getKitsuEpisodes('3936');
        assert.ok(stored[1]);
        assert.ok(stored[2]);

        // Subsequent lookup should be served 100% from MMKV
        axios.get = (() => {
          throw new Error('Should not make network request for cached episodes');
        }) as unknown as typeof axios.get;

        const cachedBatch = await KitsuService.fetchEpisodesBatch('3936', [1, 2]);
        assert.strictEqual(cachedBatch[1].title, 'Fullmetal Alchemist');
        assert.strictEqual(cachedBatch[2].title, 'The First Day');
      } finally {
        axios.get = originalGet;
      }
    });

    it('should split requests into chunks of max 20 episodes to obey Kitsu API limits', async () => {
      const originalGet = axios.get;
      const requestedNumbers: string[] = [];

      try {
        axios.get = (async (url: string) => {
          const match = url.match(/filter\[number\]=([^&]+)/);
          if (match) {
            requestedNumbers.push(match[1]);
          }
          return { data: { data: [] } };
        }) as unknown as typeof axios.get;

        // Request 25 episodes (1 to 25)
        const numbers = Array.from({ length: 25 }, (_, i) => i + 1);
        await KitsuService.fetchEpisodesBatch('3936', numbers);

        // Should have made 2 requests: first 20, then remaining 5
        assert.strictEqual(requestedNumbers.length, 2);
        const chunk1 = requestedNumbers[0].split(',');
        const chunk2 = requestedNumbers[1].split(',');

        assert.strictEqual(chunk1.length, 20);
        assert.strictEqual(chunk2.length, 5);
        assert.strictEqual(chunk1[0], '1');
        assert.strictEqual(chunk1[19], '20');
        assert.strictEqual(chunk2[0], '21');
        assert.strictEqual(chunk2[4], '25');
      } finally {
        axios.get = originalGet;
      }
    });

    it('should handle network errors gracefully without crashing and return cached data', async () => {
      const originalGet = axios.get;
      try {
        axios.get = (async () => {
          throw new Error('Network timeout or 500 error');
        }) as unknown as typeof axios.get;

        const result = await KitsuService.fetchEpisodesBatch('3936', [1, 2]);
        assert.deepStrictEqual(result, {});
      } finally {
        axios.get = originalGet;
      }
    });

    it('should support Episode 0 (>= 0) for prologues and specials', async () => {
      const originalGet = axios.get;
      let requestedUrl = '';

      try {
        axios.get = (async (url: string) => {
          requestedUrl = url;
          return {
            data: {
              data: [
                {
                  id: '1000',
                  type: 'episodes',
                  attributes: {
                    number: 0,
                    canonicalTitle: 'Prologue Episode',
                    synopsis: 'Before the journey began.',
                  },
                },
              ],
            },
          };
        }) as unknown as typeof axios.get;

        const result = await KitsuService.fetchEpisodesBatch('3936', [0, 1]);
        assert.ok(requestedUrl.includes('filter[number]=0,1'));
        assert.ok(result[0]);
        assert.strictEqual(result[0].episodeNumber, 0);
        assert.strictEqual(result[0].title, 'Prologue Episode');
      } finally {
        axios.get = originalGet;
      }
    });

    it('should negatively cache requested episodes missing from Kitsu to prevent repeated network spam', async () => {
      const originalGet = axios.get;
      let networkCalls = 0;

      try {
        axios.get = (async () => {
          networkCalls++;
          // Kitsu returns episode 1, but does NOT return episode 2
          return {
            data: {
              data: [
                {
                  id: '101',
                  type: 'episodes',
                  attributes: {
                    number: 1,
                    canonicalTitle: 'Episode 1',
                  },
                },
              ],
            },
          };
        }) as unknown as typeof axios.get;

        // First call requests [1, 2]
        const first = await KitsuService.fetchEpisodesBatch('9999', [1, 2]);
        assert.strictEqual(networkCalls, 1);
        assert.ok(first[1]);
        assert.strictEqual(first[1].title, 'Episode 1');
        assert.ok(first[2]);
        assert.strictEqual(first[2].episodeNumber, 2);
        assert.strictEqual(first[2].title, undefined);

        // Second call for [1, 2] must hit MMKV cache with 0 additional network calls
        const second = await KitsuService.fetchEpisodesBatch('9999', [1, 2]);
        assert.strictEqual(networkCalls, 1, 'Should NOT make a network call for missing episode 2');
        assert.strictEqual(second[1].title, 'Episode 1');
      } finally {
        axios.get = originalGet;
      }
    });

    it('should hit cache for titles with differing letter casing', async () => {
      const originalGet = axios.get;
      let networkCalls = 0;

      try {
        axios.get = (async () => {
          networkCalls++;
          return {
            data: {
              data: [{ id: '777', type: 'anime' }],
            },
          };
        }) as unknown as typeof axios.get;

        const id1 = await KitsuService.findKitsuAnimeId({ title: 'Bleach: Thousand-Year Blood War' });
        assert.strictEqual(id1, '777');
        assert.strictEqual(networkCalls, 1);

        // Same title in lowercase should hit MMKV cache
        const id2 = await KitsuService.findKitsuAnimeId({ title: 'bleach: thousand-year blood war' });
        assert.strictEqual(id2, '777');
        assert.strictEqual(networkCalls, 1, 'Case-insensitive title lookup should hit cache');
      } finally {
        axios.get = originalGet;
      }
    });
  });
});
