import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import axios from 'axios';

import {
  compareSemver,
  isUpdateAvailable,
  validateManifest,
  calculateDownloadProgress,
  formatBytes,
  getManifestUrl,
  DEFAULT_MANIFEST_URL,
  UpdaterService,
  type UpdateManifest,
} from '../src/services/updater';
import { AppStorage, StorageKeys } from '../src/services/storage';

describe('Updater Service & OTA Release Logic', () => {
  beforeEach(() => {
    AppStorage.clearAll();
  });

  describe('Semver Comparison (compareSemver)', () => {
    it('should return 0 when versions are equal', () => {
      assert.strictEqual(compareSemver('1.0.0', '1.0.0'), 0);
      assert.strictEqual(compareSemver('v1.2.3', '1.2.3'), 0);
      assert.strictEqual(compareSemver('V2.0.0', 'v2.0.0'), 0);
    });

    it('should correctly compare major versions', () => {
      assert.strictEqual(compareSemver('2.0.0', '1.9.9'), 1);
      assert.strictEqual(compareSemver('1.0.0', '2.0.0'), -1);
    });

    it('should correctly compare minor versions', () => {
      assert.strictEqual(compareSemver('1.2.0', '1.1.9'), 1);
      assert.strictEqual(compareSemver('1.1.0', '1.2.0'), -1);
    });

    it('should correctly compare patch versions', () => {
      assert.strictEqual(compareSemver('1.0.1', '1.0.0'), 1);
      assert.strictEqual(compareSemver('1.0.0', '1.0.1'), -1);
    });

    it('should handle missing patch or minor version gracefully', () => {
      assert.strictEqual(compareSemver('1.0', '1.0.0'), 0);
      assert.strictEqual(compareSemver('1.1', '1.0.5'), 1);
      assert.strictEqual(compareSemver('1', '1.0.0'), 0);
    });

    it('should give regular release higher precedence than pre-release version', () => {
      // Semver spec: 1.0.0 has higher precedence than 1.0.0-beta.1
      assert.strictEqual(compareSemver('1.0.0', '1.0.0-beta.1'), 1);
      assert.strictEqual(compareSemver('1.0.0-beta.1', '1.0.0'), -1);
      assert.strictEqual(compareSemver('1.0.0-rc.2', '1.0.0-rc.1'), 1);
    });

    it('should numerically compare pre-release dot segments (e.g. rc.10 > rc.2)', () => {
      // Numerical precedence: 10 > 2
      assert.strictEqual(compareSemver('1.0.0-rc.10', '1.0.0-rc.2'), 1);
      assert.strictEqual(compareSemver('1.0.0-rc.2', '1.0.0-rc.10'), -1);
      assert.strictEqual(compareSemver('1.0.0-beta.1', '1.0.0-beta.2'), -1);
      assert.strictEqual(compareSemver('1.0.0-alpha.1.2', '1.0.0-alpha.1.1'), 1);
    });

    it('should ignore build metadata when determining version precedence', () => {
      assert.strictEqual(compareSemver('1.0.0+20130313144700', '1.0.0'), 0);
      assert.strictEqual(compareSemver('1.0.0+build.1', '1.0.0+build.2'), 0);
      assert.strictEqual(compareSemver('1.0.1+exp.sha.1', '1.0.0+exp.sha.2'), 1);
    });
  });

  describe('Update Availability Logic (isUpdateAvailable)', () => {
    const baseManifest: UpdateManifest = {
      version: '1.1.0',
      versionCode: 2,
      apkUrl: 'https://r2.kurotv.app/latest.apk',
      releaseNotes: 'Nuova versione con OTA Updater',
      sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      mandatory: false,
      publishedAt: '2026-10-23T12:00:00Z',
    };

    it('should return true when manifest has higher versionCode', () => {
      const isAvailable = isUpdateAvailable('1.0.0', 1, baseManifest);
      assert.strictEqual(isAvailable, true);
    });

    it('should return false when manifest has lower versionCode', () => {
      const isAvailable = isUpdateAvailable('2.0.0', 3, baseManifest);
      assert.strictEqual(isAvailable, false);
    });

    it('should fallback to semver if versionCode is equal', () => {
      const newerPatch = { ...baseManifest, version: '1.0.1', versionCode: 1 };
      assert.strictEqual(isUpdateAvailable('1.0.0', 1, newerPatch), true);

      const sameVersion = { ...baseManifest, version: '1.0.0', versionCode: 1 };
      assert.strictEqual(isUpdateAvailable('1.0.0', 1, sameVersion), false);
    });

    it('should fallback to semver if versionCodes are missing or zero', () => {
      const noCodeManifest = { ...baseManifest, versionCode: 0, version: '1.2.0' };
      assert.strictEqual(isUpdateAvailable('1.0.0', 0, noCodeManifest), true);
      assert.strictEqual(isUpdateAvailable('1.3.0', 0, noCodeManifest), false);
    });
  });

  describe('Manifest Validation (validateManifest)', () => {
    it('should validate and normalize a complete valid manifest', () => {
      const raw = {
        version: '1.0.1',
        versionCode: 2,
        apkUrl: 'https://r2.kurotv.app/kurotv.apk',
        releaseNotes: 'Fixed player controls',
        sha256: 'abcdef123456',
        mandatory: true,
        publishedAt: '2026-10-23T10:00:00Z',
      };

      const manifest = validateManifest(raw);
      assert.ok(manifest);
      assert.strictEqual(manifest.version, '1.0.1');
      assert.strictEqual(manifest.versionCode, 2);
      assert.strictEqual(manifest.apkUrl, 'https://r2.kurotv.app/kurotv.apk');
      assert.strictEqual(manifest.releaseNotes, 'Fixed player controls');
      assert.strictEqual(manifest.sha256, 'abcdef123456');
      assert.strictEqual(manifest.mandatory, true);
      assert.strictEqual(manifest.publishedAt, '2026-10-23T10:00:00Z');
    });

    it('should parse string versionCode into integer and floor floats', () => {
      const raw = {
        version: '1.0.1',
        versionCode: '5',
        apkUrl: 'https://r2.kurotv.app/kurotv.apk',
      };
      const manifest = validateManifest(raw);
      assert.ok(manifest);
      assert.strictEqual(manifest.versionCode, 5);
      assert.strictEqual(manifest.mandatory, false);
      assert.strictEqual(manifest.releaseNotes, '');

      const floatRaw = {
        version: '1.0.2',
        versionCode: 3.8,
        apkUrl: 'https://r2.kurotv.app/kurotv.apk',
      };
      const floatManifest = validateManifest(floatRaw);
      assert.ok(floatManifest);
      assert.strictEqual(floatManifest.versionCode, 3);
    });

    it('should trim and accept apkUrl with surrounding whitespace', () => {
      const raw = {
        version: '1.0.1',
        versionCode: 2,
        apkUrl: '   https://r2.kurotv.app/latest.apk   ',
      };
      const manifest = validateManifest(raw);
      assert.ok(manifest);
      assert.strictEqual(manifest.apkUrl, 'https://r2.kurotv.app/latest.apk');
    });

    it('should reject manifest without valid version string', () => {
      assert.strictEqual(validateManifest({ versionCode: 2, apkUrl: 'https://test.com/a.apk' }), null);
      assert.strictEqual(validateManifest({ version: '   ', versionCode: 2, apkUrl: 'https://test.com/a.apk' }), null);
    });

    it('should reject manifest without valid versionCode', () => {
      assert.strictEqual(validateManifest({ version: '1.0.0', versionCode: 0, apkUrl: 'https://test.com/a.apk' }), null);
      assert.strictEqual(validateManifest({ version: '1.0.0', versionCode: 'invalid', apkUrl: 'https://test.com/a.apk' }), null);
    });

    it('should reject manifest with invalid apkUrl', () => {
      assert.strictEqual(validateManifest({ version: '1.0.0', versionCode: 1, apkUrl: 'ftp://not-supported' }), null);
      assert.strictEqual(validateManifest({ version: '1.0.0', versionCode: 1 }), null);
    });

    it('should reject non-object payloads and arrays', () => {
      assert.strictEqual(validateManifest(null), null);
      assert.strictEqual(validateManifest([]), null);
      assert.strictEqual(validateManifest('string'), null);
      assert.strictEqual(validateManifest(123), null);
    });
  });

  describe('Download Calculation & Formatting', () => {
    it('should calculate accurate download percentage clamped to 100', () => {
      const p1 = calculateDownloadProgress(50, 100);
      assert.strictEqual(p1.percentage, 50);

      const p2 = calculateDownloadProgress(120, 100);
      assert.strictEqual(p2.percentage, 100);

      const p3 = calculateDownloadProgress(0, 100);
      assert.strictEqual(p3.percentage, 0);
    });

    it('should handle zero, negative or NaN expected bytes gracefully', () => {
      const p = calculateDownloadProgress(100, 0);
      assert.strictEqual(p.percentage, 0);
      assert.strictEqual(p.totalBytesWritten, 100);

      const pNan = calculateDownloadProgress(NaN as any, 100);
      assert.strictEqual(pNan.percentage, 0);
      assert.strictEqual(pNan.totalBytesWritten, 0);
    });

    it('should format bytes into human readable units and handle NaN safely', () => {
      assert.strictEqual(formatBytes(0), '0 B');
      assert.strictEqual(formatBytes(-10), '0 B');
      assert.strictEqual(formatBytes(NaN), '0 B');
      assert.strictEqual(formatBytes(Infinity), '0 B');
      assert.strictEqual(formatBytes(512), '512 B');
      assert.strictEqual(formatBytes(1024), '1 KB');
      assert.strictEqual(formatBytes(1048576 * 15.5), '15.5 MB');
      assert.strictEqual(formatBytes(1073741824 * 2.2), '2.2 GB');
    });
  });

  describe('Manifest URL Precedence', () => {
    it('should fallback to DEFAULT_MANIFEST_URL by default', () => {
      delete process.env.EXPO_PUBLIC_UPDATE_MANIFEST_URL;
      assert.strictEqual(getManifestUrl(), DEFAULT_MANIFEST_URL);
    });

    it('should prioritize stored URL in AppStorage', () => {
      AppStorage.setUpdateManifestUrl('https://custom-r2.test/manifest.json');
      process.env.EXPO_PUBLIC_UPDATE_MANIFEST_URL = 'https://env.test/manifest.json';

      assert.strictEqual(getManifestUrl(), 'https://custom-r2.test/manifest.json');
    });

    it('should prioritize env URL if storage is empty', () => {
      AppStorage.remove(StorageKeys.UPDATE_MANIFEST_URL);
      process.env.EXPO_PUBLIC_UPDATE_MANIFEST_URL = 'https://env.test/manifest.json';

      assert.strictEqual(getManifestUrl(), 'https://env.test/manifest.json');
      delete process.env.EXPO_PUBLIC_UPDATE_MANIFEST_URL;
    });
  });

  describe('UpdaterService Check Execution & Native Install', () => {
    it('should provide helper getters for current version and versionCode', () => {
      assert.strictEqual(UpdaterService.getCurrentVersion(), '1.0.0');
      assert.strictEqual(UpdaterService.getCurrentVersionCode(), 1);
    });

    it('should detect when update is available via mocked axios response', async () => {
      const originalGet = axios.get;
      (axios as any).get = async () => ({
        data: {
          version: '99.0.0',
          versionCode: 999,
          apkUrl: 'https://r2.kurotv.app/latest.apk',
          releaseNotes: 'Massive update',
          sha256: 'abcdef',
          mandatory: true,
          publishedAt: '2026-10-23T12:00:00Z',
        },
      });

      try {
        const result = await UpdaterService.checkForUpdates('https://dummy.test/manifest.json');
        assert.strictEqual(result.isUpdateAvailable, true);
        assert.ok(result.manifest);
        assert.strictEqual(result.manifest.version, '99.0.0');
        assert.strictEqual(result.manifest.mandatory, true);
      } finally {
        (axios as any).get = originalGet;
      }
    });

    it('should report no update if remote version is older', async () => {
      const originalGet = axios.get;
      (axios as any).get = async () => ({
        data: {
          version: '0.9.0',
          versionCode: 1,
          apkUrl: 'https://r2.kurotv.app/latest.apk',
        },
      });

      try {
        const result = await UpdaterService.checkForUpdates('https://dummy.test/manifest.json');
        assert.strictEqual(result.isUpdateAvailable, false);
      } finally {
        (axios as any).get = originalGet;
      }
    });

    it('should report error gracefully if request fails', async () => {
      const originalGet = axios.get;
      (axios as any).get = async () => {
        throw new Error('Network timeout');
      };

      try {
        const result = await UpdaterService.checkForUpdates('https://dummy.test/manifest.json');
        assert.strictEqual(result.isUpdateAvailable, false);
        assert.ok(result.error);
        assert.match(result.error, /Network timeout/);
      } finally {
        (axios as any).get = originalGet;
      }
    });

    it('should download APK using FileSystem and calculate progress', async () => {
      const manifest: UpdateManifest = {
        version: '2.0.0',
        versionCode: 10,
        apkUrl: 'https://r2.kurotv.app/latest.apk',
        releaseNotes: 'Notes',
        sha256: 'hash',
        mandatory: false,
        publishedAt: '2026-10-23T12:00:00Z',
      };

      let recordedProgress = 0;
      const fileUri = await UpdaterService.downloadApk(manifest, (p) => {
        recordedProgress = p.percentage;
      });

      assert.ok(fileUri);
      assert.ok(fileUri.endsWith('.apk'));
      assert.strictEqual(recordedProgress, 50); // 10MB / 20MB in mock
    });

    it('should launch native Android Package Installer for APK', async () => {
      const success = await UpdaterService.installApk('file:///mock-cache/kurotv-v2.0.0-10.apk');
      assert.strictEqual(success, true);

      const fail = await UpdaterService.installApk('');
      assert.strictEqual(fail, false);
    });

    it('should handle cancelDownload safely without errors', async () => {
      await assert.doesNotReject(async () => {
        await UpdaterService.cancelDownload();
      });
    });
  });
});
