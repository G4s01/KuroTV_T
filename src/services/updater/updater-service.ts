import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

import { AppStorage } from '../storage';
import type {
  UpdateManifest,
  DownloadProgress,
  DownloadProgressCallback,
  UpdateCheckResult,
} from './types';

export const DEFAULT_MANIFEST_URL = 'https://r2.kurotv.app/manifest.json';

/**
 * Compare two pre-release segments according to SemVer 2.0.0 specification:
 * - Dot-separated identifiers
 * - Identifiers consisting only of digits are compared numerically
 * - Identifiers with letters are compared lexically
 * - Numeric identifiers have lower precedence than non-numeric
 */
function comparePreRelease(pre1: string, pre2: string): number {
  const parts1 = pre1.split('.');
  const parts2 = pre2.split('.');
  const len = Math.max(parts1.length, parts2.length);

  for (let i = 0; i < len; i++) {
    const p1 = parts1[i];
    const p2 = parts2[i];
    if (p1 === undefined) return -1; // shorter pre-release is lower precedence
    if (p2 === undefined) return 1;

    const num1 = parseInt(p1, 10);
    const num2 = parseInt(p2, 10);
    const isNum1 = !isNaN(num1) && String(num1) === p1;
    const isNum2 = !isNaN(num2) && String(num2) === p2;

    if (isNum1 && isNum2) {
      if (num1 > num2) return 1;
      if (num1 < num2) return -1;
    } else if (isNum1 && !isNum2) {
      return -1; // numeric has lower precedence than non-numeric
    } else if (!isNum1 && isNum2) {
      return 1;
    } else {
      if (p1 > p2) return 1;
      if (p1 < p2) return -1;
    }
  }

  return 0;
}

/**
 * Compare two semantic version strings (e.g. "1.0.0" and "1.1.0").
 * Strips build metadata (+...) and complies with SemVer 2.0.0.
 * Returns:
 *  1 if v1 > v2
 *  0 if v1 === v2
 * -1 if v1 < v2
 */
export function compareSemver(v1: string, v2: string): number {
  const cleanV1 = v1.trim().replace(/^[vV]/, '');
  const cleanV2 = v2.trim().replace(/^[vV]/, '');

  // Strip build metadata (+...) before comparing precedence
  const withoutMeta1 = cleanV1.split('+')[0] ?? '';
  const withoutMeta2 = cleanV2.split('+')[0] ?? '';

  const [main1, pre1] = withoutMeta1.split('-');
  const [main2, pre2] = withoutMeta2.split('-');

  const parts1 = (main1 || '').split('.').map((p) => parseInt(p, 10) || 0);
  const parts2 = (main2 || '').split('.').map((p) => parseInt(p, 10) || 0);

  const maxLength = Math.max(parts1.length, parts2.length, 3);
  for (let i = 0; i < maxLength; i++) {
    const p1 = parts1[i] ?? 0;
    const p2 = parts2[i] ?? 0;
    if (p1 > p2) return 1;
    if (p1 < p2) return -1;
  }

  // Pre-release versions have lower precedence than normal releases (Semver 2.0.0)
  if (!pre1 && pre2) return 1; // v1 has no pre-release (higher)
  if (pre1 && !pre2) return -1; // v1 has pre-release (lower)
  if (pre1 && pre2) {
    return comparePreRelease(pre1, pre2);
  }

  return 0;
}

/**
 * Determine if an update is available based on versionCode and semver.
 */
export function isUpdateAvailable(
  currentVersion: string,
  currentVersionCode: number,
  manifest: UpdateManifest
): boolean {
  if (manifest.versionCode > 0 && currentVersionCode > 0) {
    if (manifest.versionCode > currentVersionCode) return true;
    if (manifest.versionCode < currentVersionCode) return false;
    // Equal versionCode, fallback to semver check
    return compareSemver(manifest.version, currentVersion) > 0;
  }
  return compareSemver(manifest.version, currentVersion) > 0;
}

/**
 * Validate and sanitize update manifest payload.
 */
export function validateManifest(data: unknown): UpdateManifest | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return null;
  }

  const raw = data as Record<string, unknown>;

  if (typeof raw.version !== 'string' || !raw.version.trim()) {
    return null;
  }

  const rawCode =
    typeof raw.versionCode === 'number'
      ? raw.versionCode
      : parseInt(String(raw.versionCode || '0'), 10);

  const versionCode = Math.floor(rawCode);
  if (isNaN(versionCode) || versionCode < 1) {
    return null;
  }

  const apkUrl = typeof raw.apkUrl === 'string' ? raw.apkUrl.trim() : '';
  if (
    !apkUrl ||
    (!apkUrl.startsWith('http://') &&
      !apkUrl.startsWith('https://') &&
      !apkUrl.startsWith('file://'))
  ) {
    return null;
  }

  return {
    version: raw.version.trim(),
    versionCode,
    apkUrl,
    releaseNotes: typeof raw.releaseNotes === 'string' ? raw.releaseNotes.trim() : '',
    sha256: typeof raw.sha256 === 'string' ? raw.sha256.trim() : '',
    mandatory: Boolean(raw.mandatory),
    publishedAt:
      typeof raw.publishedAt === 'string' && raw.publishedAt.trim()
        ? raw.publishedAt.trim()
        : new Date().toISOString(),
  };
}

/**
 * Calculate download progress percentage clamped between 0 and 100.
 */
export function calculateDownloadProgress(
  totalBytesWritten: number,
  totalBytesExpectedToWrite: number
): DownloadProgress {
  const written = Math.max(0, isFinite(totalBytesWritten) ? totalBytesWritten : 0);
  const expected = Math.max(0, isFinite(totalBytesExpectedToWrite) ? totalBytesExpectedToWrite : 0);

  let percentage = 0;
  if (expected > 0) {
    percentage = Math.min(100, Math.max(0, Math.round((written / expected) * 100)));
  }

  return {
    totalBytesWritten: written,
    totalBytesExpectedToWrite: expected,
    percentage,
  };
}

/**
 * Format bytes into human-readable string (KB, MB, GB).
 */
export function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || !isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const idx = Math.min(i, sizes.length - 1);
  return `${parseFloat((bytes / Math.pow(k, idx)).toFixed(dm))} ${sizes[idx]}`;
}

/**
 * Get the current app semver string.
 */
export function getCurrentAppVersion(): string {
  return (
    Constants.expoConfig?.version ||
    Constants.nativeAppVersion ||
    '1.0.0'
  );
}

/**
 * Get the current app versionCode integer.
 */
export function getCurrentAppVersionCode(): number {
  return (
    Constants.expoConfig?.android?.versionCode ||
    (Constants.nativeBuildVersion ? parseInt(Constants.nativeBuildVersion, 10) : 1) ||
    1
  );
}

/**
 * Resolve the active update manifest URL with precedence:
 * 1. Stored in AppStorage (settings)
 * 2. EXPO_PUBLIC_UPDATE_MANIFEST_URL from environment
 * 3. Default fallback URL (https://r2.kurotv.app/manifest.json)
 */
export function getManifestUrl(): string {
  const storedUrl = AppStorage.getUpdateManifestUrl()?.trim();
  if (storedUrl && (storedUrl.startsWith('http://') || storedUrl.startsWith('https://'))) {
    return storedUrl;
  }

  const envUrl = process.env.EXPO_PUBLIC_UPDATE_MANIFEST_URL?.trim();
  if (envUrl && (envUrl.startsWith('http://') || envUrl.startsWith('https://'))) {
    return envUrl;
  }

  return DEFAULT_MANIFEST_URL;
}

class UpdaterServiceImpl {
  private activeDownloadResumable: FileSystem.DownloadResumable | null = null;

  getCurrentVersion(): string {
    return getCurrentAppVersion();
  }

  getCurrentVersionCode(): number {
    return getCurrentAppVersionCode();
  }

  /**
   * Check if a newer version is available.
   */
  async checkForUpdates(manifestUrlOverride?: string): Promise<UpdateCheckResult> {
    const currentVersion = getCurrentAppVersion();
    const currentVersionCode = getCurrentAppVersionCode();
    const url = manifestUrlOverride || getManifestUrl();

    try {
      const response = await axios.get(url, {
        timeout: 8000,
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
        },
      });

      const manifest = validateManifest(response.data);
      if (!manifest) {
        return {
          isUpdateAvailable: false,
          currentVersion,
          currentVersionCode,
          error: 'Manifest non valido o corrotto',
        };
      }

      const available = isUpdateAvailable(currentVersion, currentVersionCode, manifest);

      return {
        isUpdateAvailable: available,
        currentVersion,
        currentVersionCode,
        manifest,
      };
    } catch (error: any) {
      console.warn('[UpdaterService] Failed to check for updates:', error?.message || error);
      return {
        isUpdateAvailable: false,
        currentVersion,
        currentVersionCode,
        error: error?.message || 'Impossibile verificare gli aggiornamenti',
      };
    }
  }

  /**
   * Download the APK to local app cache and track progress.
   */
  async downloadApk(
    manifest: UpdateManifest,
    onProgress?: DownloadProgressCallback
  ): Promise<string> {
    const cacheDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
    if (!cacheDir) {
      throw new Error('Directory cache non disponibile per il download');
    }

    const cleanCacheDir = cacheDir.endsWith('/') ? cacheDir : `${cacheDir}/`;
    const filename = `kurotv-v${manifest.version}-${manifest.versionCode}.apk`;
    const targetUri = `${cleanCacheDir}${filename}`;

    try {
      // If a previous file exists, remove it first
      const fileInfo = await FileSystem.getInfoAsync(targetUri);
      if (fileInfo.exists) {
        await FileSystem.deleteAsync(targetUri, { idempotent: true });
      }
    } catch (err) {
      console.warn('[UpdaterService] Warning cleaning existing file:', err);
    }

    const downloadResumable = FileSystem.createDownloadResumable(
      manifest.apkUrl,
      targetUri,
      {},
      (downloadProgress) => {
        if (onProgress) {
          const progress = calculateDownloadProgress(
            downloadProgress.totalBytesWritten,
            downloadProgress.totalBytesExpectedToWrite
          );
          onProgress(progress);
        }
      }
    );

    this.activeDownloadResumable = downloadResumable;

    const result = await downloadResumable.downloadAsync();
    this.activeDownloadResumable = null;

    if (!result || !result.uri) {
      throw new Error('Download APK fallito');
    }

    return result.uri;
  }

  /**
   * Cancel active download if running.
   */
  async cancelDownload(): Promise<void> {
    if (this.activeDownloadResumable) {
      try {
        await this.activeDownloadResumable.pauseAsync();
      } catch (err) {
        console.warn('[UpdaterService] Error pausing download:', err);
      }
      this.activeDownloadResumable = null;
    }
  }

  /**
   * Launch native Android Package Installer for Leanback TV via ACTION_VIEW Intent.
   */
  async installApk(fileUri: string): Promise<boolean> {
    if (!fileUri) {
      return false;
    }

    if (Platform.OS !== 'android') {
      console.warn('[UpdaterService] Installazione APK supportata solo su piattaforma Android');
      return false;
    }

    try {
      let contentUri = fileUri;
      if (fileUri.startsWith('file://')) {
        contentUri = await FileSystem.getContentUriAsync(fileUri);
      }

      // Flags:
      // FLAG_GRANT_READ_URI_PERMISSION = 0x00000001 (1)
      // FLAG_ACTIVITY_NEW_TASK = 0x10000000 (268435456)
      const flags = 268435456 | 1;

      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: contentUri,
        type: 'application/vnd.android.package-archive',
        flags,
      });

      return true;
    } catch (error) {
      console.error('[UpdaterService] Errore avvio installazione nativa:', error);
      return false;
    }
  }
}

export const UpdaterService = new UpdaterServiceImpl();
