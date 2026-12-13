import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import axios from 'axios';
import { NativeModules, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

import {
  compareSemver,
  isUpdateAvailable,
  validateManifest,
  calculateDownloadProgress,
  formatBytes,
  getManifestUrl,
  getOtaToken,
  DEFAULT_MANIFEST_URL,
  UpdaterService,
  getDeviceSupportedAbis,
  selectApkForDevice,
  type UpdateManifest,
  type SelectedApk,
} from '../src/services/updater';
import { AppStorage, StorageKeys } from '../src/services/storage';

describe('Updater Service & OTA Release Logic', () => {
  beforeEach(() => {
    AppStorage.clearAll();
    delete (NativeModules as any).KuroDeviceModule;
  });

  afterEach(() => {
    delete (NativeModules as any).KuroDeviceModule;
    delete process.env.TEST_DEVICE_ABI;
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

    it('should validate and normalize apks map with structured objects and strings', () => {
      const raw = {
        version: '1.2.0',
        versionCode: 15,
        apkUrl: 'https://r2.kurotv.app/latest.apk',
        apks: {
          'arm64-v8a': {
            url: 'https://r2.kurotv.app/latest-arm64-v8a.apk',
            sha256: 'arm64sha',
            size: 25000000,
          },
          'armeabi-v7a': 'https://r2.kurotv.app/latest-armeabi-v7a.apk',
          universal: {
            url: 'https://r2.kurotv.app/latest.apk',
            sha256: 'universalsha',
            size: 50000000,
          },
          invalid: 'not-a-url',
        },
      };

      const manifest = validateManifest(raw);
      assert.ok(manifest);
      assert.ok(manifest.apks);
      assert.strictEqual(typeof manifest.apks['arm64-v8a'], 'object');
      assert.strictEqual((manifest.apks['arm64-v8a'] as any).url, 'https://r2.kurotv.app/latest-arm64-v8a.apk');
      assert.strictEqual((manifest.apks['arm64-v8a'] as any).sha256, 'arm64sha');
      assert.strictEqual((manifest.apks['arm64-v8a'] as any).size, 25000000);
      assert.strictEqual(manifest.apks['armeabi-v7a'], 'https://r2.kurotv.app/latest-armeabi-v7a.apk');
      assert.strictEqual(manifest.apks['invalid'], undefined);
    });

    it('should reject non-object payloads and arrays', () => {
      assert.strictEqual(validateManifest(null), null);
      assert.strictEqual(validateManifest([]), null);
      assert.strictEqual(validateManifest('string'), null);
      assert.strictEqual(validateManifest(123), null);
    });
  });

  describe('Device ABI Detection & Split APK Selection (selectApkForDevice)', () => {
    const multiAbiManifest: UpdateManifest = {
      version: '1.2.0',
      versionCode: 15,
      apkUrl: 'https://kuro-tv.workers.dev/latest.apk',
      sha256: 'sha-universal',
      releaseNotes: 'Split APKs',
      mandatory: false,
      publishedAt: '2026-10-30T12:00:00Z',
      apks: {
        'arm64-v8a': {
          url: 'https://kuro-tv.workers.dev/latest-arm64-v8a.apk',
          sha256: 'sha-arm64',
          size: 22000000,
        },
        'armeabi-v7a': {
          url: 'https://kuro-tv.workers.dev/latest-armeabi-v7a.apk',
          sha256: 'sha-armeabi',
          size: 20000000,
        },
        x86_64: {
          url: 'https://kuro-tv.workers.dev/latest-x86_64.apk',
          sha256: 'sha-x86_64',
          size: 24000000,
        },
        universal: {
          url: 'https://kuro-tv.workers.dev/latest.apk',
          sha256: 'sha-universal',
          size: 48000000,
        },
      },
    };

    it('should select arm64-v8a when supported by modern 64-bit ARM device', () => {
      const selected = selectApkForDevice(multiAbiManifest, ['arm64-v8a', 'armeabi-v7a', 'armeabi']);
      assert.strictEqual(selected.abi, 'arm64-v8a');
      assert.strictEqual(selected.url, 'https://kuro-tv.workers.dev/latest-arm64-v8a.apk');
      assert.strictEqual(selected.sha256, 'sha-arm64');
      assert.strictEqual(selected.size, 22000000);
    });

    it('should select armeabi-v7a on 32-bit TV devices (e.g. Fire TV Stick Lite)', () => {
      const selected = selectApkForDevice(multiAbiManifest, ['armeabi-v7a', 'armeabi']);
      assert.strictEqual(selected.abi, 'armeabi-v7a');
      assert.strictEqual(selected.url, 'https://kuro-tv.workers.dev/latest-armeabi-v7a.apk');
      assert.strictEqual(selected.sha256, 'sha-armeabi');
      assert.strictEqual(selected.size, 20000000);
    });

    it('should select x86_64 on PC Android TV emulators', () => {
      const selected = selectApkForDevice(multiAbiManifest, ['x86_64', 'arm64-v8a', 'armeabi-v7a']);
      assert.strictEqual(selected.abi, 'x86_64');
      assert.strictEqual(selected.url, 'https://kuro-tv.workers.dev/latest-x86_64.apk');
      assert.strictEqual(selected.sha256, 'sha-x86_64');
    });

    it('should fall back to universal in apks map when device has unsupported or unknown ABI', () => {
      const selected = selectApkForDevice(multiAbiManifest, ['mips64', 'mips']);
      assert.strictEqual(selected.abi, 'universal');
      assert.strictEqual(selected.url, 'https://kuro-tv.workers.dev/latest.apk');
      assert.strictEqual(selected.sha256, 'sha-universal');
    });

    it('should fall back to manifest.apkUrl when apks is undefined or empty', () => {
      const legacyManifest: UpdateManifest = {
        version: '1.0.0',
        versionCode: 1,
        apkUrl: 'https://r2.kurotv.app/latest.apk',
        sha256: 'legacy-sha',
        releaseNotes: 'Old',
        mandatory: false,
        publishedAt: '2026-10-20T00:00:00Z',
      };

      const selected = selectApkForDevice(legacyManifest, ['arm64-v8a']);
      assert.strictEqual(selected.abi, 'universal');
      assert.strictEqual(selected.url, 'https://r2.kurotv.app/latest.apk');
      assert.strictEqual(selected.sha256, 'legacy-sha');
    });

    it('should handle apks entries provided as direct string URLs', () => {
      const stringApksManifest: UpdateManifest = {
        version: '1.2.0',
        versionCode: 15,
        apkUrl: 'https://kuro-tv.workers.dev/latest.apk',
        sha256: 'sha-universal',
        releaseNotes: 'String URLs',
        mandatory: false,
        publishedAt: '2026-10-30T12:00:00Z',
        apks: {
          'arm64-v8a': 'https://kuro-tv.workers.dev/latest-arm64-v8a.apk',
        },
      };

      const selected = selectApkForDevice(stringApksManifest, ['arm64-v8a']);
      assert.strictEqual(selected.abi, 'arm64-v8a');
      assert.strictEqual(selected.url, 'https://kuro-tv.workers.dev/latest-arm64-v8a.apk');
    });

    it('should respect TEST_DEVICE_ABI environment variable in getDeviceSupportedAbis', () => {
      process.env.TEST_DEVICE_ABI = 'arm64-v8a,armeabi-v7a';
      try {
        const abis = getDeviceSupportedAbis();
        assert.deepStrictEqual(abis, ['arm64-v8a', 'armeabi-v7a']);
      } finally {
        delete process.env.TEST_DEVICE_ABI;
      }
    });

    it('should query KuroDeviceModule.supportedAbis when available in NativeModules', () => {
      (NativeModules as any).KuroDeviceModule = {
        supportedAbis: ['arm64-v8a', 'armeabi-v7a'],
      };
      try {
        const abis = getDeviceSupportedAbis();
        assert.deepStrictEqual(abis, ['arm64-v8a', 'armeabi-v7a']);
      } finally {
        delete (NativeModules as any).KuroDeviceModule;
      }
    });

    it('should query KuroDeviceModule.getConstants() when direct property is not on module object', () => {
      (NativeModules as any).KuroDeviceModule = {
        getConstants: () => ({ supportedAbis: ['x86_64', 'armeabi-v7a'] }),
      };
      try {
        const abis = getDeviceSupportedAbis();
        assert.deepStrictEqual(abis, ['x86_64', 'armeabi-v7a']);
      } finally {
        delete (NativeModules as any).KuroDeviceModule;
      }
    });

    it('should query Platform.constants when KuroDeviceModule is absent', () => {
      (Platform as any).constants = {
        supportedAbis: ['armeabi-v7a', 'armeabi'],
      };
      try {
        const abis = getDeviceSupportedAbis();
        assert.deepStrictEqual(abis, ['armeabi-v7a', 'armeabi']);
      } finally {
        delete (Platform as any).constants;
      }
    });

    it('should query Platform.constants.cpuArchitecture heuristic fallback', () => {
      (Platform as any).constants = {
        cpuArchitecture: 'arm64',
      };
      try {
        const abis = getDeviceSupportedAbis();
        assert.deepStrictEqual(abis, ['arm64-v8a', 'armeabi-v7a']);
      } finally {
        delete (Platform as any).constants;
      }
    });

    it('should resolve architecture aliases (e.g. aarch64 -> arm64-v8a, armv7 -> armeabi-v7a, x64 -> x86_64)', () => {
      const selectedArm64 = selectApkForDevice(multiAbiManifest, ['aarch64']);
      assert.strictEqual(selectedArm64.abi, 'arm64-v8a');
      assert.strictEqual(selectedArm64.url, 'https://kuro-tv.workers.dev/latest-arm64-v8a.apk');

      const selectedArmv7 = selectApkForDevice(multiAbiManifest, ['armv7l']);
      assert.strictEqual(selectedArmv7.abi, 'armeabi-v7a');
      assert.strictEqual(selectedArmv7.url, 'https://kuro-tv.workers.dev/latest-armeabi-v7a.apk');

      const selectedX64 = selectApkForDevice(multiAbiManifest, ['x64']);
      assert.strictEqual(selectedX64.abi, 'x86_64');
      assert.strictEqual(selectedX64.url, 'https://kuro-tv.workers.dev/latest-x86_64.apk');
    });

    it('should propagate manifest.sha256 to universal selectedApk when omitted in apks.universal', () => {
      const manifestWithoutUniversalHash: UpdateManifest = {
        version: '1.2.0',
        versionCode: 15,
        apkUrl: 'https://kuro-tv.workers.dev/latest.apk',
        sha256: 'master-universal-sha256',
        releaseNotes: 'Test',
        mandatory: false,
        publishedAt: '2026-10-30T12:00:00Z',
        apks: {
          universal: {
            url: 'https://kuro-tv.workers.dev/latest.apk',
            size: 45000000,
          },
        },
      };

      const selected = selectApkForDevice(manifestWithoutUniversalHash, ['unknown-abi']);
      assert.strictEqual(selected.abi, 'universal');
      assert.strictEqual(selected.sha256, 'master-universal-sha256');
    });

    it('should cleanly fallback to universal when supportedAbis is empty', () => {
      const selected = selectApkForDevice(multiAbiManifest, []);
      assert.strictEqual(selected.abi, 'universal');
      assert.strictEqual(selected.url, 'https://kuro-tv.workers.dev/latest.apk');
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
    it('should point DEFAULT_MANIFEST_URL to /tv/manifest.json on the unified worker', () => {
      assert.strictEqual(
        DEFAULT_MANIFEST_URL,
        'https://kuro-tv.g4s01.workers.dev/tv/manifest.json'
      );
    });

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

  describe('OTA Token & Protected Worker Authentication', () => {
    it('should return empty string when EXPO_PUBLIC_OTA_TOKEN is absent', () => {
      delete process.env.EXPO_PUBLIC_OTA_TOKEN;
      assert.strictEqual(getOtaToken(), '');
    });

    it('should return configured token when EXPO_PUBLIC_OTA_TOKEN is present', () => {
      process.env.EXPO_PUBLIC_OTA_TOKEN = 'secret-ota-token-123';
      assert.strictEqual(getOtaToken(), 'secret-ota-token-123');
      delete process.env.EXPO_PUBLIC_OTA_TOKEN;
    });

    it('should pass Authorization and X-OTA-Token headers and query param when checking for updates with token', async () => {
      process.env.EXPO_PUBLIC_OTA_TOKEN = 'secure-key-xyz';
      const originalGet = axios.get;
      let requestedUrl = '';
      let requestedHeaders: Record<string, string> = {};

      (axios as any).get = async (url: string, config: any) => {
        requestedUrl = url;
        requestedHeaders = config.headers;
        return {
          data: {
            version: '1.2.0',
            versionCode: 3,
            apkUrl: 'https://kuro-tv.workers.dev/latest.apk',
          },
        };
      };

      try {
        const result = await UpdaterService.checkForUpdates('https://kuro-tv.workers.dev/manifest.json');
        assert.ok(result.isUpdateAvailable);
        assert.ok(requestedUrl.includes('token=secure-key-xyz'));
        assert.ok(/[?&]_t=\d+/.test(requestedUrl), 'Manifest fetch URL must include _t cache-buster');
        assert.strictEqual(requestedHeaders['X-OTA-Token'], 'secure-key-xyz');
        assert.strictEqual(requestedHeaders['Authorization'], 'Bearer secure-key-xyz');
      } finally {
        (axios as any).get = originalGet;
        delete process.env.EXPO_PUBLIC_OTA_TOKEN;
      }
    });

    it('should append ?_t= cache-buster when checking manifest URL without existing query parameters', async () => {
      delete process.env.EXPO_PUBLIC_OTA_TOKEN;
      const originalGet = axios.get;
      let requestedUrl = '';

      (axios as any).get = async (url: string) => {
        requestedUrl = url;
        return {
          data: {
            version: '1.2.0',
            versionCode: 3,
            apkUrl: 'https://kuro-tv.g4s01.workers.dev/tv/latest.apk',
          },
        };
      };

      try {
        await UpdaterService.checkForUpdates('https://kuro-tv.g4s01.workers.dev/tv/manifest.json');
        assert.match(
          requestedUrl,
          /^https:\/\/kuro-tv\.g4s01\.workers\.dev\/tv\/manifest\.json\?_t=\d+$/
        );
      } finally {
        (axios as any).get = originalGet;
      }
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

    it('should download architecture split APK matching device supported ABI', async () => {
      process.env.TEST_DEVICE_ABI = 'arm64-v8a';
      try {
        const manifest: UpdateManifest = {
          version: '2.1.0',
          versionCode: 12,
          apkUrl: 'https://r2.kurotv.app/latest.apk',
          releaseNotes: 'Split APK download',
          sha256: 'universal-hash',
          mandatory: false,
          publishedAt: '2026-10-30T12:00:00Z',
          apks: {
            'arm64-v8a': {
              url: 'https://r2.kurotv.app/latest-arm64-v8a.apk',
              sha256: 'arm64-hash',
              size: 21000000,
            },
            universal: {
              url: 'https://r2.kurotv.app/latest.apk',
              sha256: 'universal-hash',
              size: 45000000,
            },
          },
        };

        const fileUri = await UpdaterService.downloadApk(manifest);
        assert.ok(fileUri);
        assert.ok(fileUri.includes('arm64-v8a'));
        assert.ok(fileUri.endsWith('kurotv-v2.1.0-12-arm64-v8a.apk'));
      } finally {
        delete process.env.TEST_DEVICE_ABI;
      }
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

  describe('Native Streaming SHA-256 Verification (verifyApkChecksum & downloadApk)', () => {
    it('should return true when expectedSha256 is empty or omitted', async () => {
      assert.strictEqual(await UpdaterService.verifyApkChecksum('file:///mock-cache/a.apk'), true);
      assert.strictEqual(await UpdaterService.verifyApkChecksum('file:///mock-cache/a.apk', '   '), true);
    });

    it('should verify matching SHA-256 via KuroDeviceModule.computeFileSha256 case-insensitively', async () => {
      let receivedUri = '';
      (NativeModules as any).KuroDeviceModule = {
        computeFileSha256: async (uri: string) => {
          receivedUri = uri;
          return 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
        },
      };

      const valid = await UpdaterService.verifyApkChecksum(
        'file:///mock-cache/kurotv.apk',
        'A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2C3D4E5F6A1B2'
      );
      assert.strictEqual(receivedUri, 'file:///mock-cache/kurotv.apk');
      assert.strictEqual(valid, true);
    });

    it('should return false when KuroDeviceModule.computeFileSha256 returns a mismatching hash or rejects', async () => {
      (NativeModules as any).KuroDeviceModule = {
        computeFileSha256: async () => 'deadbeef',
      };
      assert.strictEqual(
        await UpdaterService.verifyApkChecksum('file:///mock-cache/kurotv.apk', 'cafebabe'),
        false
      );

      (NativeModules as any).KuroDeviceModule = {
        computeFileSha256: async () => {
          throw new Error('I/O failure');
        },
      };
      assert.strictEqual(
        await UpdaterService.verifyApkChecksum('file:///mock-cache/kurotv.apk', 'cafebabe'),
        false
      );
    });

    it('should succeed downloadApk when native computeFileSha256 matches selected split APK hash', async () => {
      process.env.TEST_DEVICE_ABI = 'arm64-v8a';
      (NativeModules as any).KuroDeviceModule = {
        supportedAbis: ['arm64-v8a'],
        computeFileSha256: async () => 'arm64-expected-sha256',
      };

      const manifest: UpdateManifest = {
        version: '2.2.0',
        versionCode: 22,
        apkUrl: 'https://kuro-tv.g4s01.workers.dev/tv/latest.apk',
        releaseNotes: 'Verified release',
        sha256: 'universal-sha256',
        mandatory: false,
        publishedAt: '2026-12-01T08:00:00Z',
        apks: {
          'arm64-v8a': {
            url: 'https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk',
            sha256: 'arm64-expected-sha256',
            size: 20000000,
          },
        },
      };

      const fileUri = await UpdaterService.downloadApk(manifest);
      assert.strictEqual(fileUri, 'file:///mock-cache/kurotv-v2.2.0-22-arm64-v8a.apk');
    });

    it('should delete downloaded APK and throw when native computeFileSha256 fails verification', async () => {
      process.env.TEST_DEVICE_ABI = 'arm64-v8a';
      const deletedUris = (FileSystem as any).deletedUris as string[];
      deletedUris.length = 0;

      (NativeModules as any).KuroDeviceModule = {
        supportedAbis: ['arm64-v8a'],
        computeFileSha256: async () => 'corrupted-actual-sha256',
      };

      const manifest: UpdateManifest = {
        version: '2.2.0',
        versionCode: 22,
        apkUrl: 'https://kuro-tv.g4s01.workers.dev/tv/latest.apk',
        releaseNotes: 'Corrupted test',
        sha256: 'universal-sha256',
        mandatory: false,
        publishedAt: '2026-12-01T08:00:00Z',
        apks: {
          'arm64-v8a': {
            url: 'https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk',
            sha256: 'arm64-expected-sha256',
            size: 20000000,
          },
        },
      };

      await assert.rejects(
        () => UpdaterService.downloadApk(manifest),
        /Validazione checksum SHA-256 fallita/
      );
      assert.ok(
        deletedUris.includes('file:///mock-cache/kurotv-v2.2.0-22-arm64-v8a.apk'),
        'Corrupted APK must be deleted after failed SHA-256 verification'
      );
    });

    it('should not verify split ABI APK against universal manifest.sha256 when split entry omits sha256', async () => {
      process.env.TEST_DEVICE_ABI = 'arm64-v8a';
      let computeCalled = false;
      (NativeModules as any).KuroDeviceModule = {
        supportedAbis: ['arm64-v8a'],
        computeFileSha256: async () => {
          computeCalled = true;
          return 'split-actual-hash';
        },
      };

      const manifest: UpdateManifest = {
        version: '2.2.0',
        versionCode: 22,
        apkUrl: 'https://kuro-tv.g4s01.workers.dev/tv/latest.apk',
        releaseNotes: 'String split URL without per-ABI sha256',
        sha256: 'universal-only-sha256',
        mandatory: false,
        publishedAt: '2026-12-01T08:00:00Z',
        apks: {
          'arm64-v8a': 'https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk',
        },
      };

      const fileUri = await UpdaterService.downloadApk(manifest);
      assert.strictEqual(fileUri, 'file:///mock-cache/kurotv-v2.2.0-22-arm64-v8a.apk');
      assert.strictEqual(computeCalled, false);
    });
  });
});
