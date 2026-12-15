import { describe, it } from 'node:test';
import assert from 'node:assert';
import worker from '../workers/kuro-tv/src/index';

describe('kuro-tv Cloudflare Worker (OTA Delivery)', () => {
  const mockManifest = {
    version: '1.2.0',
    versionCode: 4,
    apkUrl: 'https://r2.kurotv.app/latest.apk',
    apks: {
      'arm64-v8a': {
        url: 'https://kuro-tv.workers.dev/latest-arm64-v8a.apk',
        sha256: 'sha-arm64',
        size: 21000000,
      },
      universal: {
        url: 'https://kuro-tv.workers.dev/latest.apk',
        sha256: 'sha-universal',
        size: 45000000,
      },
      'armeabi-v7a': 'https://kuro-tv.workers.dev/latest-armeabi-v7a.apk',
    },
    releaseNotes: 'Changelog',
    sha256: 'abc123sha256',
    mandatory: false,
    publishedAt: '2026-10-29T10:00:00.000Z',
  };

  const createMockBucket = (hasManifest = true, hasApk = true) => {
    return {
      async get(key: string, options?: any) {
        if (key === 'manifest.json') {
          if (!hasManifest) return null;
          return {
            async text() {
              return JSON.stringify(mockManifest);
            },
            httpEtag: '"manifest-etag-123"',
          };
        }
        if (!key.includes('/') && key.endsWith('.apk')) {
          if (!hasApk) return null;
          const content = key === 'latest.apk' ? 'APK_BINARY_CONTENT' : `APK_CONTENT_${key}`;
          const size = content.length;
          const rangeHeader = options?.range instanceof Headers ? options.range.get('range') : null;
          let rangeObj: any = undefined;
          if (rangeHeader === 'bytes=0-9') {
            rangeObj = { offset: 0, length: 10 };
          } else if (rangeHeader === 'bytes=10-') {
            rangeObj = { offset: 10 }; // open-ended: length undefined
          } else if (options?.range) {
            rangeObj = { offset: 0, length: 10 };
          }
          return {
            size,
            httpEtag: '"apk-etag-456"',
            body: content,
            range: rangeObj,
            writeHttpMetadata(headers: Headers) {
              headers.set('content-type', 'application/vnd.android.package-archive');
            },
          };
        }
        return null;
      },
    } as any;
  };

  it('should return 200 OK on /health without requiring authentication', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    const req = new Request('https://kuro-tv.workers.dev/health');
    const res = await worker.fetch(req, env, {} as any);

    assert.strictEqual(res.status, 200);
    const body = (await res.json()) as any;
    assert.strictEqual(body.status, 'ok');
    assert.strictEqual(body.service, 'kuro-tv');
    assert.strictEqual(body.authConfigured, true);
  });

  it('should reject unauthenticated requests to /manifest.json with 401 when token is configured', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    const req = new Request('https://kuro-tv.workers.dev/manifest.json');
    const res = await worker.fetch(req, env, {} as any);

    assert.strictEqual(res.status, 401);
    const body = (await res.json()) as any;
    assert.strictEqual(body.error, 'Unauthorized');
  });

  it('should accept X-OTA-Token header and return manifest with dynamic apkUrl containing token', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    const req = new Request('https://kuro-tv.workers.dev/manifest.json', {
      headers: {
        'X-OTA-Token': 'super-secret-token',
      },
    });
    const res = await worker.fetch(req, env, {} as any);

    assert.strictEqual(res.status, 200);
    const body = (await res.json()) as any;
    assert.strictEqual(body.version, '1.2.0');
    assert.strictEqual(body.apkUrl, 'https://kuro-tv.workers.dev/latest.apk?token=super-secret-token');
  });

  it('should accept Bearer token in Authorization header', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    const req = new Request('https://kuro-tv.workers.dev/manifest.json', {
      headers: {
        Authorization: 'Bearer super-secret-token',
      },
    });
    const res = await worker.fetch(req, env, {} as any);

    assert.strictEqual(res.status, 200);
    const body = (await res.json()) as any;
    assert.strictEqual(body.version, '1.2.0');
  });

  it('should accept ?token= query parameter', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    const req = new Request('https://kuro-tv.workers.dev/manifest.json?token=super-secret-token');
    const res = await worker.fetch(req, env, {} as any);

    assert.strictEqual(res.status, 200);
    const body = (await res.json()) as any;
    assert.strictEqual(body.version, '1.2.0');
    assert.strictEqual(body.apkUrl, 'https://kuro-tv.workers.dev/latest.apk?token=super-secret-token');
  });

  it('should dynamically inject authentication token into all URLs inside manifest.apks (objects and strings)', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    const req = new Request('https://kuro-tv.workers.dev/manifest.json', {
      headers: {
        'X-OTA-Token': 'super-secret-token',
      },
    });
    const res = await worker.fetch(req, env, {} as any);

    assert.strictEqual(res.status, 200);
    const body = (await res.json()) as any;
    assert.ok(body.apks);
    assert.strictEqual(body.apks['arm64-v8a'].url, 'https://kuro-tv.workers.dev/latest-arm64-v8a.apk?token=super-secret-token');
    assert.strictEqual(body.apks.universal.url, 'https://kuro-tv.workers.dev/latest.apk?token=super-secret-token');
    assert.strictEqual(body.apks['armeabi-v7a'], 'https://kuro-tv.workers.dev/latest-armeabi-v7a.apk?token=super-secret-token');
  });

  it('should stream APK on /latest.apk with valid token and proper headers', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    const req = new Request('https://kuro-tv.workers.dev/latest.apk?token=super-secret-token');
    const res = await worker.fetch(req, env, {} as any);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get('Content-Type'), 'application/vnd.android.package-archive');
    assert.strictEqual(res.headers.get('Accept-Ranges'), 'bytes');
    assert.strictEqual(await res.text(), 'APK_BINARY_CONTENT');
  });

  it('should support HTTP Range requests for resumed downloads returning 206 Partial Content with Content-Length', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    const req = new Request('https://kuro-tv.workers.dev/latest.apk?token=super-secret-token', {
      headers: {
        Range: 'bytes=0-9',
      },
    });
    const res = await worker.fetch(req, env, {} as any);

    assert.strictEqual(res.status, 206);
    assert.strictEqual(res.headers.get('Content-Range'), 'bytes 0-9/18');
    assert.strictEqual(res.headers.get('Content-Length'), '10');
  });

  it('should correctly calculate open-ended Range requests (e.g. bytes=10-)', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    const req = new Request('https://kuro-tv.workers.dev/latest.apk?token=super-secret-token', {
      headers: {
        Range: 'bytes=10-',
      },
    });
    const res = await worker.fetch(req, env, {} as any);

    assert.strictEqual(res.status, 206);
    assert.strictEqual(res.headers.get('Content-Range'), 'bytes 10-17/18');
    assert.strictEqual(res.headers.get('Content-Length'), '8');
  });

  it('should support HEAD requests without returning body', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    // Test HEAD on /manifest.json
    const reqManifest = new Request('https://kuro-tv.workers.dev/manifest.json?token=super-secret-token', {
      method: 'HEAD',
    });
    const resManifest = await worker.fetch(reqManifest, env, {} as any);
    assert.strictEqual(resManifest.status, 200);
    assert.strictEqual(await resManifest.text(), '');

    // Test HEAD on /latest.apk
    const reqApk = new Request('https://kuro-tv.workers.dev/latest.apk?token=super-secret-token', {
      method: 'HEAD',
    });
    const resApk = await worker.fetch(reqApk, env, {} as any);
    assert.strictEqual(resApk.status, 200);
    assert.strictEqual(resApk.headers.get('Content-Length'), '18');
    assert.strictEqual(await resApk.text(), '');
  });

  it('should stream architecture-split APKs on /latest-*.apk with valid token and Range support', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };

    // Test arm64-v8a
    const reqArm64 = new Request('https://kuro-tv.workers.dev/latest-arm64-v8a.apk?token=super-secret-token');
    const resArm64 = await worker.fetch(reqArm64, env, {} as any);
    assert.strictEqual(resArm64.status, 200);
    assert.strictEqual(resArm64.headers.get('Content-Type'), 'application/vnd.android.package-archive');
    assert.strictEqual(await resArm64.text(), 'APK_CONTENT_latest-arm64-v8a.apk');

    // Test x86_64
    const reqX86 = new Request('https://kuro-tv.workers.dev/latest-x86_64.apk?token=super-secret-token');
    const resX86 = await worker.fetch(reqX86, env, {} as any);
    assert.strictEqual(resX86.status, 200);
    assert.strictEqual(await resX86.text(), 'APK_CONTENT_latest-x86_64.apk');

    // Test Range on split APK
    const reqRange = new Request('https://kuro-tv.workers.dev/latest-arm64-v8a.apk?token=super-secret-token', {
      headers: { Range: 'bytes=0-9' },
    });
    const resRange = await worker.fetch(reqRange, env, {} as any);
    assert.strictEqual(resRange.status, 206);
    assert.strictEqual(resRange.headers.get('Content-Length'), '10');
  });

  it('should stream versioned and per-ABI APKs from root path with valid token and Range support', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };

    // Test versioned universal APK
    const reqVersioned = new Request('https://kuro-tv.workers.dev/kurotv-v1.2.0-4.apk?token=super-secret-token');
    const resVersioned = await worker.fetch(reqVersioned, env, {} as any);
    assert.strictEqual(resVersioned.status, 200);
    assert.strictEqual(resVersioned.headers.get('Content-Type'), 'application/vnd.android.package-archive');
    assert.strictEqual(await resVersioned.text(), 'APK_CONTENT_kurotv-v1.2.0-4.apk');

    // Test versioned split arm64 APK
    const reqVersionedArm64 = new Request('https://kuro-tv.workers.dev/kurotv-v1.2.0-4-arm64-v8a.apk?token=super-secret-token');
    const resVersionedArm64 = await worker.fetch(reqVersionedArm64, env, {} as any);
    assert.strictEqual(resVersionedArm64.status, 200);
    assert.strictEqual(await resVersionedArm64.text(), 'APK_CONTENT_kurotv-v1.2.0-4-arm64-v8a.apk');
  });

  it('should preserve non-token query parameters when injecting authentication tokens into manifest URLs', async () => {
    const customManifest = {
      version: '1.2.0',
      versionCode: 4,
      apkUrl: 'https://kuro-tv.workers.dev/latest.apk?channel=stable',
      apks: {
        'arm64-v8a': {
          url: 'https://kuro-tv.workers.dev/latest-arm64-v8a.apk?channel=stable',
          sha256: 'sha-arm64',
          size: 21000000,
        },
      },
      releaseNotes: 'Changelog',
      sha256: 'abc123sha256',
      mandatory: false,
      publishedAt: '2026-10-29T10:00:00.000Z',
    };

    const env = {
      RELEASES_BUCKET: {
        async get(key: string) {
          if (key === 'manifest.json') {
            return {
              async text() {
                return JSON.stringify(customManifest);
              },
              httpEtag: '"custom-etag"',
            };
          }
          return null;
        },
      } as any,
      OTA_SECRET_TOKEN: 'super-secret-token',
    };

    const req = new Request('https://kuro-tv.workers.dev/manifest.json?token=super-secret-token');
    const res = await worker.fetch(req, env, {} as any);
    assert.strictEqual(res.status, 200);
    const body = (await res.json()) as any;

    const apkUrlParsed = new URL(body.apkUrl);
    assert.strictEqual(apkUrlParsed.searchParams.get('channel'), 'stable');
    assert.strictEqual(apkUrlParsed.searchParams.get('token'), 'super-secret-token');

    const arm64UrlParsed = new URL(body.apks['arm64-v8a'].url);
    assert.strictEqual(arm64UrlParsed.searchParams.get('channel'), 'stable');
    assert.strictEqual(arm64UrlParsed.searchParams.get('token'), 'super-secret-token');
  });

  it('should handle CORS preflight OPTIONS request with 204', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };
    const req = new Request('https://kuro-tv.workers.dev/manifest.json', {
      method: 'OPTIONS',
    });
    const res = await worker.fetch(req, env, {} as any);

    assert.strictEqual(res.status, 204);
    assert.strictEqual(res.headers.get('Access-Control-Allow-Origin'), '*');
  });

  it('should reject non-APK files and traversal attempts on /download with 403 Forbidden even with valid token', async () => {
    const env = {
      RELEASES_BUCKET: createMockBucket(),
      OTA_SECRET_TOKEN: 'super-secret-token',
    };

    const forbiddenPaths = [
      'https://kuro-tv.workers.dev/download/.env?token=super-secret-token',
      'https://kuro-tv.workers.dev/download/kurotv-release.keystore?token=super-secret-token',
      'https://kuro-tv.workers.dev/download/signing-credentials.txt?token=super-secret-token',
      'https://kuro-tv.workers.dev/download/backups/archive.enc?token=super-secret-token',
      'https://kuro-tv.workers.dev/download/subfolder/file.apk?token=super-secret-token',
      'https://kuro-tv.workers.dev/download/.hidden.apk?token=super-secret-token',
      'https://kuro-tv.workers.dev/download/latest.apk%00?token=super-secret-token',
      'https://kuro-tv.workers.dev/download/..%2Flatest.apk?token=super-secret-token',
      'https://kuro-tv.workers.dev/download/sub%5Cfile.apk?token=super-secret-token',
      'https://kuro-tv.workers.dev/download/invalid$name.apk?token=super-secret-token',
    ];

    for (const url of forbiddenPaths) {
      const req = new Request(url);
      const res = await worker.fetch(req, env, {} as any);
      assert.strictEqual(res.status, 403, `Expected 403 for ${url}`);
      const body = (await res.json()) as any;
      assert.ok(body.error?.includes('Access Denied'));
    }
  });

  describe('Unified /tv/*, /mobile/*, Legacy Root Alias & R2_BUCKET Fallback', () => {
    const createScopedMockBucket = (keys: Record<string, { manifest?: any; content?: string }>) => {
      return {
        async get(key: string, options?: any) {
          const entry = keys[key];
          if (!entry) return null;

          if (key.endsWith('manifest.json')) {
            return {
              async text() {
                return JSON.stringify(entry.manifest);
              },
              httpEtag: `"etag-${key}"`,
            };
          }

          if (key.endsWith('.apk')) {
            const content = entry.content ?? `APK_CONTENT_${key}`;
            const size = content.length;
            const rangeHeader = options?.range instanceof Headers ? options.range.get('range') : null;
            let rangeObj: any = undefined;
            if (rangeHeader === 'bytes=0-5') {
              rangeObj = { offset: 0, length: 6 };
            } else if (rangeHeader === 'bytes=6-') {
              rangeObj = { offset: 6 };
            }
            return {
              size,
              httpEtag: `"etag-${key}"`,
              body: content,
              range: rangeObj,
              writeHttpMetadata(headers: Headers) {
                headers.set('content-type', 'application/vnd.android.package-archive');
              },
            };
          }

          return null;
        },
      } as any;
    };

    it('should support R2_BUCKET binding fallback when RELEASES_BUCKET is absent', async () => {
      const bucket = createScopedMockBucket({
        'tv/manifest.json': {
          manifest: {
            version: '1.2.1',
            versionCode: 20,
            apkUrl: 'https://kuro-tv.g4s01.workers.dev/tv/latest.apk',
            apks: {
              'arm64-v8a': { url: 'https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk', sha256: 'sha-arm64' },
              universal: { url: 'https://kuro-tv.g4s01.workers.dev/tv/latest.apk', sha256: 'sha-uni' },
            },
          },
        },
      });

      const env = {
        R2_BUCKET: bucket,
        OTA_SECRET_TOKEN: 'super-secret-token',
      };

      const healthRes = await worker.fetch(new Request('https://kuro-tv.g4s01.workers.dev/health'), env, {} as any);
      assert.strictEqual(healthRes.status, 200);
      const healthBody = (await healthRes.json()) as any;
      assert.strictEqual(healthBody.bucketBound, true);

      const res = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/tv/manifest.json?token=super-secret-token'),
        env,
        {} as any
      );
      assert.strictEqual(res.status, 200);
      const body = (await res.json()) as any;
      assert.strictEqual(body.version, '1.2.1');
      assert.strictEqual(body.apkUrl, 'https://kuro-tv.g4s01.workers.dev/tv/latest.apk?token=super-secret-token');
      assert.strictEqual(
        body.apks['arm64-v8a'].url,
        'https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk?token=super-secret-token'
      );
    });

    it('should serve /tv/manifest.json and /tv/*.apk strictly from tv/ R2 prefix with Range & basename Content-Disposition', async () => {
      const bucket = createScopedMockBucket({
        'tv/manifest.json': {
          manifest: {
            version: '1.3.0',
            versionCode: 21,
            apkUrl: 'https://kuro-tv.g4s01.workers.dev/tv/latest.apk',
            apks: {
              'arm64-v8a': { url: 'https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk', sha256: 'abc' },
            },
          },
        },
        'tv/latest.apk': { content: 'TV_UNIVERSAL_BINARY' },
        'tv/latest-arm64-v8a.apk': { content: 'TV_ARM64_BINARY' },
        'manifest.json': { manifest: { version: '1.0.0', versionCode: 1, apkUrl: 'https://kuro-tv.g4s01.workers.dev/latest.apk' } },
      });

      const env = {
        RELEASES_BUCKET: bucket,
        OTA_SECRET_TOKEN: 'tv-secret',
      };

      const apkRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/tv/latest-arm64-v8a.apk?token=tv-secret'),
        env,
        {} as any
      );
      assert.strictEqual(apkRes.status, 200);
      assert.strictEqual(apkRes.headers.get('Content-Disposition'), 'attachment; filename="latest-arm64-v8a.apk"');
      assert.strictEqual(apkRes.headers.get('Accept-Ranges'), 'bytes');
      assert.strictEqual(await apkRes.text(), 'TV_ARM64_BINARY');

      const rangeRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/tv/latest.apk?token=tv-secret', {
          headers: { Range: 'bytes=0-5' },
        }),
        env,
        {} as any
      );
      assert.strictEqual(rangeRes.status, 206);
      assert.strictEqual(rangeRes.headers.get('Content-Range'), 'bytes 0-5/19');
      assert.strictEqual(rangeRes.headers.get('Content-Length'), '6');

      // Explicit /tv/* must NOT fall back to root key if tv/* is missing
      const missingRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/tv/missing.apk?token=tv-secret'),
        env,
        {} as any
      );
      assert.strictEqual(missingRes.status, 404);
    });

    it('should serve /mobile/manifest.json and /mobile/*.apk strictly from mobile/ R2 prefix with token injection and Range', async () => {
      const bucket = createScopedMockBucket({
        'mobile/manifest.json': {
          manifest: {
            version: '2.0.0',
            versionCode: 50,
            apkUrl: 'https://kuro-tv.g4s01.workers.dev/mobile/latest.apk',
            apks: {
              'arm64-v8a': { url: 'https://kuro-tv.g4s01.workers.dev/mobile/latest.apk', sha256: 'mob-sha' },
              universal: { url: 'https://kuro-tv.g4s01.workers.dev/mobile/latest.apk', sha256: 'mob-sha' },
            },
          },
        },
        'mobile/latest.apk': { content: 'MOBILE_ARM64_BINARY' },
        'tv/latest.apk': { content: 'TV_SHOULD_NOT_BE_SERVED_ON_MOBILE' },
      });

      const env = {
        RELEASES_BUCKET: bucket,
        OTA_SECRET_TOKEN: 'mobile-secret',
      };

      const unauthRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/mobile/manifest.json'),
        env,
        {} as any
      );
      assert.strictEqual(unauthRes.status, 401);

      const manifestRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/mobile/manifest.json', {
          headers: { Authorization: 'Bearer mobile-secret' },
        }),
        env,
        {} as any
      );
      assert.strictEqual(manifestRes.status, 200);
      const manifestBody = (await manifestRes.json()) as any;
      assert.strictEqual(manifestBody.version, '2.0.0');
      assert.strictEqual(manifestBody.apkUrl, 'https://kuro-tv.g4s01.workers.dev/mobile/latest.apk?token=mobile-secret');
      assert.strictEqual(
        manifestBody.apks['arm64-v8a'].url,
        'https://kuro-tv.g4s01.workers.dev/mobile/latest.apk?token=mobile-secret'
      );

      const apkRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/mobile/latest.apk?token=mobile-secret'),
        env,
        {} as any
      );
      assert.strictEqual(apkRes.status, 200);
      assert.strictEqual(apkRes.headers.get('Content-Disposition'), 'attachment; filename="latest.apk"');
      assert.strictEqual(await apkRes.text(), 'MOBILE_ARM64_BINARY');

      const rangeRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/mobile/latest.apk?token=mobile-secret', {
          headers: { Range: 'bytes=6-' },
        }),
        env,
        {} as any
      );
      assert.strictEqual(rangeRes.status, 206);
      assert.strictEqual(rangeRes.headers.get('Content-Range'), 'bytes 6-18/19');
      assert.strictEqual(rangeRes.headers.get('Content-Length'), '13');

      // /mobile/* must NEVER fall back to tv/ or root
      const missingMobileRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/mobile/other.apk?token=mobile-secret'),
        env,
        {} as any
      );
      assert.strictEqual(missingMobileRes.status, 404);
    });

    it('should alias root /manifest.json and /*.apk to tv/ first and fall back to root keys during migration', async () => {
      const bothKeysBucket = createScopedMockBucket({
        'tv/manifest.json': {
          manifest: {
            version: '1.4.0',
            versionCode: 25,
            apkUrl: 'https://kuro-tv.g4s01.workers.dev/tv/latest.apk',
          },
        },
        'manifest.json': {
          manifest: {
            version: '1.1.4',
            versionCode: 19,
            apkUrl: 'https://kuro-tv.g4s01.workers.dev/latest.apk',
          },
        },
        'tv/latest.apk': { content: 'NEW_TV_APK_FROM_TV_PREFIX' },
        'latest.apk': { content: 'OLD_ROOT_APK' },
      });

      const envBoth = { RELEASES_BUCKET: bothKeysBucket, OTA_SECRET_TOKEN: 'sec' };

      const aliasManifestRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/manifest.json?token=sec'),
        envBoth,
        {} as any
      );
      assert.strictEqual(aliasManifestRes.status, 200);
      const aliasManifest = (await aliasManifestRes.json()) as any;
      assert.strictEqual(aliasManifest.version, '1.4.0');
      assert.strictEqual(aliasManifest.apkUrl, 'https://kuro-tv.g4s01.workers.dev/tv/latest.apk?token=sec');

      const aliasApkRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/latest.apk?token=sec'),
        envBoth,
        {} as any
      );
      assert.strictEqual(aliasApkRes.status, 200);
      assert.strictEqual(await aliasApkRes.text(), 'NEW_TV_APK_FROM_TV_PREFIX');

      // When tv/ does not exist yet, root fallback serves root objects
      const rootOnlyBucket = createScopedMockBucket({
        'manifest.json': {
          manifest: {
            version: '1.1.4',
            versionCode: 19,
            apkUrl: 'https://kuro-tv.g4s01.workers.dev/latest.apk',
          },
        },
        'latest.apk': { content: 'MIGRATION_ROOT_APK' },
      });
      const envRootOnly = { RELEASES_BUCKET: rootOnlyBucket, OTA_SECRET_TOKEN: 'sec' };

      const fallbackManifestRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/manifest.json?token=sec'),
        envRootOnly,
        {} as any
      );
      assert.strictEqual(fallbackManifestRes.status, 200);
      const fallbackManifest = (await fallbackManifestRes.json()) as any;
      assert.strictEqual(fallbackManifest.version, '1.1.4');
      assert.strictEqual(fallbackManifest.apkUrl, 'https://kuro-tv.g4s01.workers.dev/latest.apk?token=sec');

      const fallbackApkRes = await worker.fetch(
        new Request('https://kuro-tv.g4s01.workers.dev/download/latest.apk?token=sec'),
        envRootOnly,
        {} as any
      );
      assert.strictEqual(fallbackApkRes.status, 200);
      assert.strictEqual(await fallbackApkRes.text(), 'MIGRATION_ROOT_APK');
    });

    it('should reject traversal, dotfiles, and secure-backups on /tv/*, /mobile/*, and root with 403', async () => {
      const env = {
        RELEASES_BUCKET: createMockBucket(),
        OTA_SECRET_TOKEN: 'super-secret-token',
      };

      const forbiddenPaths = [
        'https://kuro-tv.workers.dev/tv/.env?token=super-secret-token',
        'https://kuro-tv.workers.dev/tv/..%2Flatest.apk?token=super-secret-token',
        'https://kuro-tv.workers.dev/tv/subfolder/file.apk?token=super-secret-token',
        'https://kuro-tv.workers.dev/tv/secure-backups?token=super-secret-token',
        'https://kuro-tv.workers.dev/tv/secure-backups/HOW-TO-RESTORE.txt?token=super-secret-token',
        'https://kuro-tv.workers.dev/tv/secure-backups/kurotv-release.keystore.enc?token=super-secret-token',
        'https://kuro-tv.workers.dev/tv/secure-backups/kurotv-secrets-backup-latest.tar.gz.enc?token=super-secret-token',
        'https://kuro-tv.workers.dev/tv/secure-backups/latest.apk?token=super-secret-token',
        'https://kuro-tv.workers.dev/TV/SECURE-BACKUPS/test.enc?token=super-secret-token',
        'https://kuro-tv.workers.dev/mobile/.env?token=super-secret-token',
        'https://kuro-tv.workers.dev/mobile/..%2Flatest.apk?token=super-secret-token',
        'https://kuro-tv.workers.dev/mobile/subfolder/file.apk?token=super-secret-token',
        'https://kuro-tv.workers.dev/mobile/secure-backups/key.enc?token=super-secret-token',
        'https://kuro-tv.workers.dev/secure-backups/kurotv-release.keystore?token=super-secret-token',
      ];

      for (const url of forbiddenPaths) {
        const res = await worker.fetch(new Request(url), env, {} as any);
        assert.strictEqual(res.status, 403, `Expected 403 for ${url}`);
        const body = (await res.json()) as any;
        assert.ok(body.error?.includes('Access Denied'));
      }

      // Different-length tokens must fail timingSafeEqual with 401
      for (const badToken of ['short', 'super-secret-token-much-longer']) {
        const res = await worker.fetch(
          new Request(`https://kuro-tv.workers.dev/tv/manifest.json?token=${badToken}`),
          env,
          {} as any
        );
        assert.strictEqual(res.status, 401);
      }

      // Unknown valid-looking path should return 404
      const notFoundRes = await worker.fetch(
        new Request('https://kuro-tv.workers.dev/unknown-route?token=super-secret-token'),
        env,
        {} as any
      );
      assert.strictEqual(notFoundRes.status, 404);
    });
  });
});

