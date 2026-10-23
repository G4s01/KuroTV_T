import axios from 'axios';

export interface AppRelease {
  version: string;
  changelog: string;
  apkDownloadUrl: string;
  publishedAt: string;
}

const GITHUB_REPO = 'g4s/KuroTV';

export const UpdaterService = {
  async checkForUpdates(currentVersion = '1.0.0'): Promise<AppRelease | null> {
    try {
      const response = await axios.get(
        `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
        {
          headers: {
            Accept: 'application/vnd.github.v3+json',
          },
          timeout: 5000,
        }
      );

      const latestTag = response.data?.tag_name?.replace('v', '') || '';
      if (latestTag && latestTag !== currentVersion) {
        const apkAsset = response.data.assets?.find((asset: { name: string; browser_download_url: string }) =>
          asset.name.endsWith('.apk')
        );

        return {
          version: latestTag,
          changelog: response.data.body || '',
          apkDownloadUrl: apkAsset?.browser_download_url || '',
          publishedAt: response.data.published_at || '',
        };
      }
      return null;
    } catch (error) {
      console.warn('[UpdaterService] checkForUpdates error:', error);
      return null;
    }
  },
};

