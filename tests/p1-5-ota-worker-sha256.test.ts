import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

describe('P1.5 — Unified OTA Worker (/tv/*, /mobile/*, Root Alias) & Native Streaming SHA-256', () => {
  it('exposes streaming computeFileSha256 (64 KB MessageDigest) in KuroDeviceModule.kt and withTVOrientation.js', () => {
    const kotlinSource = readProjectFile('android/app/src/main/java/com/kurotv/app/KuroDeviceModule.kt');
    const pluginSource = readProjectFile('plugins/withTVOrientation.js');

    for (const source of [kotlinSource, pluginSource]) {
      assert.ok(source.includes('fun computeFileSha256('), 'Must define computeFileSha256 ReactMethod');
      assert.ok(source.includes('MessageDigest.getInstance("SHA-256")'), 'Must use java.security.MessageDigest SHA-256');
      assert.ok(source.includes('ByteArray(65536)'), 'Must stream file with 64 KB buffer to avoid Fire TV OOM');
      assert.ok(source.includes('content://'), 'Must support content:// URIs');
      assert.ok(source.includes('file://'), 'Must support file:// URIs');
      assert.ok(source.includes('Thread {'), 'Must compute digest off the bridge thread');
    }
  });

  it('uses /tv/manifest.json default, cache-buster, and native streaming SHA-256 without JS base64 OOM in updater-service.ts', () => {
    const updaterSource = readProjectFile('src/services/updater/updater-service.ts');

    assert.ok(
      updaterSource.includes("DEFAULT_MANIFEST_URL = 'https://kuro-tv.g4s01.workers.dev/tv/manifest.json'"),
      'DEFAULT_MANIFEST_URL must point to /tv/manifest.json'
    );
    assert.ok(updaterSource.includes('_t=${Date.now()}'), 'checkForUpdates must append _t cache-buster');
    assert.ok(updaterSource.includes('computeFileSha256'), 'verifyApkChecksum must call native computeFileSha256');
    assert.ok(!updaterSource.includes('readAsStringAsync'), 'Must NOT read APK into JS base64 string (OOM risk)');
    assert.ok(!updaterSource.includes('crypto.subtle'), 'Must NOT hash APK in JS WebCrypto');
  });

  it('configures kuro-tv worker with RELEASES_BUCKET/R2_BUCKET fallback, timingSafeEqual, and unified routes', () => {
    const workerSource = readProjectFile('workers/kuro-tv/src/index.ts');
    const wranglerSource = readProjectFile('workers/kuro-tv/wrangler.jsonc');

    assert.ok(wranglerSource.includes('"binding": "RELEASES_BUCKET"'), 'wrangler.jsonc must preserve RELEASES_BUCKET binding');
    assert.ok(workerSource.includes('env.RELEASES_BUCKET || env.R2_BUCKET'), 'Worker must support both RELEASES_BUCKET and R2_BUCKET');
    assert.ok(workerSource.includes('function timingSafeEqual('), 'Worker must preserve timingSafeEqual');
    assert.ok(workerSource.includes('SAFE_APK_REGEX'), 'Worker must preserve SAFE_APK_REGEX whitelist');
    assert.ok(workerSource.includes('Content-Range'), 'Worker must preserve RFC 7233 Content-Range header');
    assert.ok(workerSource.includes('Accept-Ranges'), 'Worker must preserve Accept-Ranges header');
    assert.ok(workerSource.includes("'/tv/manifest.json'"), 'Worker must expose /tv/manifest.json');
    assert.ok(workerSource.includes("'/mobile/manifest.json'"), 'Worker must expose /mobile/manifest.json');
    assert.ok(workerSource.includes("['tv/manifest.json', 'manifest.json']"), 'Worker must alias root /manifest.json to tv/ with root fallback');
  });

  it('updates build-release.sh, Gradle splits, and clean-r2-old-versions.mjs for split-only tv/ R2 prefix without universal APK', () => {
    const buildScript = readProjectFile('scripts/build-release.sh');
    const cleanScript = readProjectFile('scripts/clean-r2-old-versions.mjs');
    const pluginSource = readProjectFile('plugins/withTVOrientation.js');
    const gradleSource = readProjectFile('android/app/build.gradle');

    assert.ok(pluginSource.includes('universalApk = false'), 'withTVOrientation.js must disable universalApk');
    assert.ok(gradleSource.includes('universalApk = false'), 'android/app/build.gradle must disable universalApk');

    assert.ok(
      buildScript.includes('SUPPORTED_ABIS=("arm64-v8a" "armeabi-v7a" "x86_64")'),
      'build-release.sh must target split ABIs only (no universal APK)'
    );
    assert.ok(
      buildScript.includes('${OTA_WORKER_BASE}/tv/latest-${abi}.apk'),
      'Worker manifest must map split APKs to /tv/latest-<abi>.apk'
    );
    assert.ok(
      buildScript.includes('${OTA_WORKER_BASE}/tv/latest-${PRIMARY_ABI}.apk'),
      'Worker manifest apkUrl must point to /tv/latest-<PRIMARY_ABI>.apk'
    );
    assert.ok(
      buildScript.includes('upload_r2 "tv/latest-${abi}.apk"'),
      'build-release.sh must upload tv/latest-<abi>.apk to private R2 bucket'
    );
    assert.ok(
      buildScript.includes('upload_r2 "tv/manifest.json"'),
      'build-release.sh must upload tv/manifest.json to private R2 bucket'
    );

    for (const key of ['tv/latest-arm64-v8a.apk', 'tv/latest-armeabi-v7a.apk', 'tv/latest-x86_64.apk', 'tv/manifest.json']) {
      assert.ok(cleanScript.includes(`'${key}'`), `clean-r2-old-versions.mjs must protect ${key}`);
    }

    assert.ok(
      buildScript.includes('clean-r2-old-versions.mjs" --yes "${R2_PRIVATE_BUCKET_NAME}"'),
      'build-release.sh must scope clean-r2-old-versions.mjs to R2_PRIVATE_BUCKET_NAME'
    );
    assert.ok(
      !cleanScript.includes('kurotv-releases') && !cleanScript.includes('R2_BUCKET_NAME'),
      'clean-r2-old-versions.mjs must not scan legacy kurotv-releases bucket by default'
    );

    assert.ok(!cleanScript.includes("'tv/latest.apk'"), 'clean-r2-old-versions.mjs must not protect obsolete tv/latest.apk');
    assert.ok(cleanScript.includes("'mobile/manifest.json'"), 'clean-r2-old-versions.mjs must protect mobile/manifest.json');
    assert.ok(cleanScript.includes("'mobile/latest.apk'"), 'clean-r2-old-versions.mjs must protect mobile/latest.apk');
  });
});
