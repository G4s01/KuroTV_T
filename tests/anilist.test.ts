import { describe, it } from 'node:test';
import assert from 'node:assert';
import axios from 'axios';
import { AniListService } from '../src/services/anilist';

const MOCK_ANILIST_MEDIA = {
  id: 151807,
  idMal: 52299,
  title: {
    romaji: 'Ore dake Level Up na Ken',
    english: 'Solo Leveling',
    native: '나 혼자만 레벨업',
    userPreferred: 'Solo Leveling',
  },
  bannerImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/151807-backdrop.jpg',
  coverImage: {
    extraLarge: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx151807.jpg',
    large: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx151807.jpg',
    medium: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/small/bx151807.jpg',
  },
  description: 'In a world where hunters must battle deadly monsters...<br><br><i>Source: Crunchyroll</i>',
  genres: ['Action', 'Adventure', 'Fantasy'],
  averageScore: 84,
  meanScore: 83,
  studios: {
    nodes: [{ name: 'A-1 Pictures' }],
  },
  episodes: 12,
  status: 'FINISHED',
  season: 'WINTER',
  seasonYear: 2024,
  format: 'TV',
  duration: 24,
};

describe('AniList GraphQL Service', () => {
  it('should fetch media by ID with banner, cover, clean description, and studios', async () => {
    const originalPost = axios.post;
    try {
      axios.post = (async () => {
        return {
          data: {
            data: {
              Media: MOCK_ANILIST_MEDIA,
            },
          },
        };
      }) as unknown as typeof axios.post;

      const media = await AniListService.fetchMediaById(151807);

      assert.ok(media);
      assert.strictEqual(media.id, 151807);
      assert.strictEqual(media.idMal, 52299);
      assert.strictEqual(media.title.english, 'Solo Leveling');
      assert.strictEqual(
        media.bannerImage,
        'https://s4.anilist.co/file/anilistcdn/media/anime/banner/151807-backdrop.jpg'
      );
      assert.strictEqual(
        media.coverImage.extraLarge,
        'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx151807.jpg'
      );
      assert.ok(!media.description?.includes('<br>'));
      assert.ok(!media.description?.includes('<i>'));
      assert.deepStrictEqual(media.genres, ['Action', 'Adventure', 'Fantasy']);
      assert.deepStrictEqual(media.studios, ['A-1 Pictures']);
      assert.strictEqual(media.averageScore, 84);
      assert.strictEqual(media.format, 'TV');
    } finally {
      axios.post = originalPost;
    }
  });

  it('should search media by sanitized title', async () => {
    const originalPost = axios.post;
    let capturedSearchQuery = '';

    try {
      axios.post = (async (_url: string, payload: { variables?: { search?: string } }) => {
        capturedSearchQuery = payload?.variables?.search || '';
        return {
          data: {
            data: {
              Media: MOCK_ANILIST_MEDIA,
            },
          },
        };
      }) as unknown as typeof axios.post;

      const media = await AniListService.fetchMediaByTitle('Solo Leveling (ITA)');

      assert.ok(media);
      assert.strictEqual(capturedSearchQuery, 'Solo Leveling');
    } finally {
      axios.post = originalPost;
    }
  });

  it('should use fallback strategy: try ID first, then title if ID is absent or fails', async () => {
    const originalPost = axios.post;
    let callCount = 0;

    try {
      axios.post = (async (_url: string, payload: { variables?: { id?: number; search?: string } }) => {
        callCount++;
        // If ID lookup fails, return null
        if (payload?.variables?.id === 999999) {
          return { data: { data: { Media: null } } };
        }
        // If search lookup succeeds
        if (payload?.variables?.search) {
          return {
            data: {
              data: {
                Media: MOCK_ANILIST_MEDIA,
              },
            },
          };
        }
        return { data: { data: { Media: null } } };
      }) as unknown as typeof axios.post;

      const media = await AniListService.fetchMediaWithFallback(
        999999,
        'Solo Leveling (SUB ITA)'
      );

      assert.ok(media);
      assert.strictEqual(media.id, 151807);
      // Both ID and fallback title search were executed
      assert.strictEqual(callCount, 2);
    } finally {
      axios.post = originalPost;
    }
  });

  it('should prioritize main studios from edges and fallback gracefully', async () => {
    const originalPost = axios.post;
    try {
      axios.post = (async () => {
        return {
          data: {
            data: {
              Media: {
                ...MOCK_ANILIST_MEDIA,
                studios: {
                  edges: [
                    { isMain: false, node: { name: 'Production I.G' } },
                    { isMain: true, node: { name: 'WIT Studio' } },
                  ],
                },
              },
            },
          },
        };
      }) as unknown as typeof axios.post;

      const media = await AniListService.fetchMediaById(151807);
      assert.ok(media);
      // Main studio is prioritized
      assert.deepStrictEqual(media.studios, ['WIT Studio']);
    } finally {
      axios.post = originalPost;
    }
  });
});
