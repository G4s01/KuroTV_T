export const cacheDirectory = 'file:///mock-cache/';
export const documentDirectory = 'file:///mock-docs/';

export function createDownloadResumable(url, fileUri, options, callback) {
  return {
    downloadAsync: async () => {
      if (callback) {
        callback({
          totalBytesWritten: 1024 * 1024 * 10,
          totalBytesExpectedToWrite: 1024 * 1024 * 20,
        });
      }
      return { uri: fileUri, status: 200 };
    },
    pauseAsync: async () => {},
    resumeAsync: async () => {},
  };
}

export async function getInfoAsync(uri) {
  return { exists: true, size: 1024 * 1024 * 20, isDirectory: false, uri };
}

export const deletedUris = [];

export async function deleteAsync(uri, options) {
  deletedUris.push(uri);
  return;
}

export async function getContentUriAsync(uri) {
  return `content://com.kurotv.app.provider/${uri.replace(/^file:\/\//, '')}`;
}

export default {
  cacheDirectory,
  documentDirectory,
  deletedUris,
  createDownloadResumable,
  getInfoAsync,
  deleteAsync,
  getContentUriAsync,
};
