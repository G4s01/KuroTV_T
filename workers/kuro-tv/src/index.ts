/// <reference path="../node_modules/@cloudflare/workers-types/index.d.ts" />

/**
 * KuroTV - Unified Secure Cloudflare Worker for Private R2 OTA Delivery
 * Worker Name: kuro-tv
 *
 * Provides protected access to release artifacts stored in a private Cloudflare R2 bucket:
 * - GET /health -> Service health status
 * - GET /tv/manifest.json & /tv/<file>.apk -> R2 keys under tv/
 * - GET /mobile/manifest.json & /mobile/<file>.apk -> R2 keys under mobile/
 * - GET /manifest.json & /<file>.apk (or /download/<file>.apk) -> Legacy root aliases to tv/ with root fallback
 * - Security guard -> Strictly rejects tv/secure-backups/, mobile/secure-backups/, secure-backups/, dotfiles, and non-APK secrets with 403 Forbidden
 */

export interface Env {
  RELEASES_BUCKET?: R2Bucket;
  R2_BUCKET?: R2Bucket;
  'KURO-TV_SECRET_TOKEN'?: string;
  KURO_TV_SECRET_TOKEN?: string;
  OTA_SECRET_TOKEN?: string;
  ENVIRONMENT?: string;
}

const SAFE_APK_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_\-.]*\.apk$/;

type ResolvedRoute =
  | { kind: 'health' }
  | { kind: 'manifest'; candidateKeys: string[] }
  | { kind: 'apk'; fileName: string; candidateKeys: string[] }
  | { kind: 'forbidden' }
  | { kind: 'not_found' };

function resolveBucket(env: Env): R2Bucket | undefined {
  return env.RELEASES_BUCKET || env.R2_BUCKET;
}

function resolveSecret(env: Env): string | undefined {
  return (
    env['KURO-TV_SECRET_TOKEN'] ||
    env.KURO_TV_SECRET_TOKEN ||
    env.OTA_SECRET_TOKEN
  )?.trim();
}

/**
 * Perform a constant-time comparison of two strings to prevent timing attacks
 * without short-circuiting on length mismatch.
 */
function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBuf = encoder.encode(a);
  const bBuf = encoder.encode(b);
  const maxLen = Math.max(aBuf.length, bBuf.length);
  let result = aBuf.length ^ bBuf.length;
  for (let i = 0; i < maxLen; i++) {
    result |= (aBuf[i] ?? 0) ^ (bBuf[i] ?? 0);
  }
  return result === 0;
}

/**
 * Validate incoming authentication token against configured secret.
 */
function isAuthorized(request: Request, env: Env): { authorized: boolean; tokenUsed?: string } {
  const secret = resolveSecret(env);
  if (!secret) {
    return { authorized: true };
  }

  const url = new URL(request.url);

  // 1. Check Bearer token in Authorization header
  const authHeader = request.headers.get('Authorization')?.trim();
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (timingSafeEqual(bearerToken, secret)) {
      return { authorized: true, tokenUsed: bearerToken };
    }
  }

  // 2. Check X-OTA-Token custom header
  const customHeader = request.headers.get('X-OTA-Token')?.trim();
  if (customHeader && timingSafeEqual(customHeader, secret)) {
    return { authorized: true, tokenUsed: customHeader };
  }

  // 3. Check ?token= query parameter (useful for Android Package Installer downloads)
  const queryToken = url.searchParams.get('token')?.trim();
  if (queryToken && timingSafeEqual(queryToken, secret)) {
    return { authorized: true, tokenUsed: queryToken };
  }

  return { authorized: false };
}

/**
 * Standard CORS headers for client requests.
 */
function corsHeaders(): HeadersInit {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, X-OTA-Token, Range, Content-Type, Cache-Control',
    'Access-Control-Expose-Headers': 'Content-Range, Content-Length, ETag, Accept-Ranges',
  };
}

function jsonResponse(payload: unknown, status: number, extraHeaders: HeadersInit = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(),
      ...extraHeaders,
    },
  });
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function isSafeApkFilename(fileName: string): boolean {
  return (
    SAFE_APK_REGEX.test(fileName) &&
    !fileName.includes('..') &&
    !fileName.includes('/') &&
    !fileName.includes('\\') &&
    !fileName.includes('\0')
  );
}

function resolveRoute(pathname: string): ResolvedRoute {
  if (pathname === '/' || pathname === '/health') {
    return { kind: 'health' };
  }

  // Security Gate: strictly block backup prefixes (tv/secure-backups/, mobile/secure-backups/, secure-backups/),
  // traversal attempts, dotfiles, and secret extensions before matching any route.
  const decodedPath = safeDecode(pathname);
  if (
    /secure-backups/i.test(pathname) ||
    /secure-backups/i.test(decodedPath) ||
    pathname.includes('..') ||
    decodedPath.includes('..') ||
    /\/\./.test(decodedPath) ||
    /\.(env|keystore|jks|pem|key|enc)$/i.test(decodedPath)
  ) {
    return { kind: 'forbidden' };
  }

  if (pathname === '/tv/manifest.json') {
    return { kind: 'manifest', candidateKeys: ['tv/manifest.json'] };
  }

  if (pathname === '/mobile/manifest.json') {
    return { kind: 'manifest', candidateKeys: ['mobile/manifest.json'] };
  }

  if (pathname === '/manifest.json') {
    return { kind: 'manifest', candidateKeys: ['tv/manifest.json', 'manifest.json'] };
  }

  if (pathname.startsWith('/tv/')) {
    const fileName = safeDecode(pathname.slice('/tv/'.length));
    return isSafeApkFilename(fileName)
      ? { kind: 'apk', fileName, candidateKeys: [`tv/${fileName}`] }
      : { kind: 'forbidden' };
  }

  if (pathname.startsWith('/mobile/')) {
    const fileName = safeDecode(pathname.slice('/mobile/'.length));
    return isSafeApkFilename(fileName)
      ? { kind: 'apk', fileName, candidateKeys: [`mobile/${fileName}`] }
      : { kind: 'forbidden' };
  }

  if (pathname.startsWith('/download/')) {
    const fileName = safeDecode(pathname.slice('/download/'.length));
    return isSafeApkFilename(fileName)
      ? { kind: 'apk', fileName, candidateKeys: [`tv/${fileName}`, fileName] }
      : { kind: 'forbidden' };
  }

  if (pathname.endsWith('.apk')) {
    const fileName = safeDecode(pathname.slice(1));
    return isSafeApkFilename(fileName)
      ? { kind: 'apk', fileName, candidateKeys: [`tv/${fileName}`, fileName] }
      : { kind: 'forbidden' };
  }

  return { kind: 'not_found' };
}

function rewriteAssetUrl(rawUrl: string, workerOrigin: string, token: string): string {
  const itemUrl = new URL(rawUrl, workerOrigin);
  const targetUrl = new URL(itemUrl.pathname, workerOrigin);
  itemUrl.searchParams.forEach((val, key) => {
    if (key !== 'token') {
      targetUrl.searchParams.set(key, val);
    }
  });
  if (token) {
    targetUrl.searchParams.set('token', token);
  }
  return targetUrl.toString();
}

async function getFromR2(
  bucket: R2Bucket,
  candidateKeys: string[],
  options?: R2GetOptions
): Promise<{ key: string; object: R2Object | R2ObjectBody } | null> {
  for (const key of candidateKeys) {
    const obj = options ? await bucket.get(key, options) : await bucket.get(key);
    if (obj) {
      return { key, object: obj };
    }
  }
  return null;
}

async function handleManifestRequest(
  method: string,
  url: URL,
  bucket: R2Bucket,
  candidateKeys: string[],
  token: string
): Promise<Response> {
  const resolved = await getFromR2(bucket, candidateKeys);
  if (!resolved || !('text' in resolved.object)) {
    return jsonResponse({ error: 'Manifest not found in private releases bucket' }, 404);
  }

  const rawText = await resolved.object.text();
  let manifest: Record<string, unknown>;
  try {
    manifest = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Corrupted manifest payload in bucket' }, 500);
  }

  const platformPrefix = resolved.key.startsWith('tv/')
    ? 'tv/'
    : resolved.key.startsWith('mobile/')
      ? 'mobile/'
      : '';

  const rawApkUrl =
    typeof manifest.apkUrl === 'string' && manifest.apkUrl.trim()
      ? manifest.apkUrl
      : `${url.origin}/${platformPrefix}latest.apk`;
  manifest.apkUrl = rewriteAssetUrl(rawApkUrl, url.origin, token);

  if (manifest.apks && typeof manifest.apks === 'object' && !Array.isArray(manifest.apks)) {
    const apksMap = manifest.apks as Record<string, unknown>;
    for (const [arch, entry] of Object.entries(apksMap)) {
      if (!entry) continue;
      const defaultPath = `${platformPrefix}${arch === 'universal' ? 'latest.apk' : `latest-${arch}.apk`}`;
      if (typeof entry === 'object') {
        const entryObj = entry as Record<string, unknown>;
        const rawUrl =
          typeof entryObj.url === 'string' && entryObj.url.trim()
            ? entryObj.url
            : `${url.origin}/${defaultPath}`;
        entryObj.url = rewriteAssetUrl(rawUrl, url.origin, token);
      } else if (typeof entry === 'string') {
        apksMap[arch] = rewriteAssetUrl(entry, url.origin, token);
      }
    }
  }

  return new Response(method === 'HEAD' ? null : JSON.stringify(manifest, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60, s-maxage=60',
      ETag: resolved.object.httpEtag || `"${String(manifest.version)}-${String(manifest.versionCode)}"`,
      ...corsHeaders(),
    },
  });
}

async function handleApkRequest(
  request: Request,
  method: string,
  bucket: R2Bucket,
  fileName: string,
  candidateKeys: string[]
): Promise<Response> {
  const rangeHeader = request.headers.get('range');
  const resolved = await getFromR2(bucket, candidateKeys, {
    range: rangeHeader ? request.headers : undefined,
    onlyIf: request.headers,
  });

  if (!resolved) {
    return jsonResponse({ error: `Release file '${fileName}' not found in private bucket` }, 404);
  }

  const r2Object = resolved.object;

  // R2 Conditional check return (e.g. If-None-Match / If-Modified-Since)
  if (!('body' in r2Object)) {
    return new Response(null, {
      status: 304,
      headers: corsHeaders(),
    });
  }

  const headers = new Headers(corsHeaders());
  r2Object.writeHttpMetadata(headers);
  if (r2Object.httpEtag) {
    headers.set('ETag', r2Object.httpEtag);
  }
  headers.set('Content-Type', 'application/vnd.android.package-archive');
  headers.set('Content-Disposition', `attachment; filename="${fileName}"`);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'private, max-age=3600');

  if (r2Object.range) {
    const range = r2Object.range as { offset?: number; length?: number; suffix?: number };
    const offset = range.offset ?? (range.suffix !== undefined ? r2Object.size - range.suffix : 0);
    const rangeLength = range.length ?? (range.suffix !== undefined ? range.suffix : r2Object.size - offset);
    headers.set(
      'Content-Range',
      `bytes ${offset}-${offset + rangeLength - 1}/${r2Object.size}`
    );
    headers.set('Content-Length', String(rangeLength));
    const body = method === 'HEAD' ? null : (r2Object.body as BodyInit);
    return new Response(body, {
      status: 206,
      headers,
    });
  }

  headers.set('Content-Length', String(r2Object.size));
  const body = method === 'HEAD' ? null : (r2Object.body as BodyInit);
  return new Response(body, {
    status: 200,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method.toUpperCase();

    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(),
      });
    }

    if (method !== 'GET' && method !== 'HEAD') {
      return jsonResponse({ error: 'Method Not Allowed' }, 405);
    }

    const bucket = resolveBucket(env);

    // Health check endpoint (always public)
    if (pathname === '/' || pathname === '/health') {
      return jsonResponse(
        {
          status: 'ok',
          service: 'kuro-tv',
          environment: env.ENVIRONMENT || 'production',
          bucketBound: Boolean(bucket),
          authConfigured: Boolean(resolveSecret(env)),
          timestamp: new Date().toISOString(),
        },
        200,
        { 'Cache-Control': 'no-cache, no-store' }
      );
    }

    // Authenticate protected endpoints
    const authResult = isAuthorized(request, env);
    if (!authResult.authorized) {
      console.warn(JSON.stringify({
        event: 'unauthorized_access_attempt',
        ip: request.headers.get('cf-connecting-ip'),
        path: pathname,
        userAgent: request.headers.get('user-agent'),
        timestamp: new Date().toISOString(),
      }));

      return jsonResponse(
        {
          error: 'Unauthorized',
          message: 'Valid OTA token required via X-OTA-Token header, Bearer Authorization, or ?token= parameter.',
        },
        401,
        { 'WWW-Authenticate': 'Bearer realm="kuro-tv-ota"' }
      );
    }

    const route = resolveRoute(pathname);
    if (route.kind === 'forbidden') {
      return new Response(
        JSON.stringify({ error: 'Access Denied: Only valid APK release assets can be downloaded from this worker endpoint.' }),
        { status: 403, headers: { 'Content-Type': 'application/json', ...corsHeaders() } }
      );
    }

    if (route.kind === 'not_found') {
      return jsonResponse({ error: 'Not Found', path: pathname }, 404);
    }

    if (!bucket) {
      console.error(JSON.stringify({ event: 'missing_r2_bucket_binding', path: pathname }));
      return jsonResponse({ error: 'R2 bucket binding not configured' }, 500);
    }

    try {
      if (route.kind === 'manifest') {
        const token = authResult.tokenUsed || url.searchParams.get('token') || '';
        return await handleManifestRequest(method, url, bucket, route.candidateKeys, token);
      }

      if (route.kind === 'apk') {
        return await handleApkRequest(request, method, bucket, route.fileName, route.candidateKeys);
      }

      return jsonResponse({ error: 'Not Found', path: pathname }, 404);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error(JSON.stringify({ event: 'worker_error', path: pathname, error: message }));
      return jsonResponse({ error: 'Internal Server Error' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
