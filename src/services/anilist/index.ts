import axios from 'axios';

const ANILIST_GRAPHQL_ENDPOINT = 'https://graphql.anilist.co';

export interface AniListUser {
  id: number;
  name: string;
  avatar?: {
    large?: string;
  };
}

export const AniListService = {
  async fetchUserProfile(token: string): Promise<AniListUser | null> {
    try {
      const query = `
        query {
          Viewer {
            id
            name
            avatar {
              large
            }
          }
        }
      `;

      const res = await axios.post(
        ANILIST_GRAPHQL_ENDPOINT,
        { query },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
        }
      );

      return res.data?.data?.Viewer ?? null;
    } catch (error) {
      console.warn('[AniListService] fetchUserProfile error:', error);
      return null;
    }
  },

  async updateProgress(token: string, mediaId: number, progress: number): Promise<boolean> {
    try {
      const mutation = `
        mutation ($mediaId: Int, $progress: Int) {
          SaveMediaListEntry (mediaId: $mediaId, progress: $progress, status: CURRENT) {
            id
            progress
            status
          }
        }
      `;

      await axios.post(
        ANILIST_GRAPHQL_ENDPOINT,
        { query: mutation, variables: { mediaId, progress } },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return true;
    } catch (error) {
      console.warn('[AniListService] updateProgress error:', error);
      return false;
    }
  },
};

