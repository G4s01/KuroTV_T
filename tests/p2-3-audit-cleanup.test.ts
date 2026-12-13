import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { Linking } from 'react-native';

const ROOT = process.cwd();
const readRel = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('P2.3 — Performance Audit Remediations, Scripts Hygiene & Docs Synchronization', () => {
  describe('Performance Audit Remediations', () => {
    it('memoizes LinearGradient colors with theme.colors.scrim* tokens in AnimeCard without hardcoded rgba', () => {
      const animeCard = readRel('src/components/anime-card.tsx');
      assert.ok(
        animeCard.includes('idleGradientColors') &&
          animeCard.includes('focusedGradientColors') &&
          animeCard.includes('CARD_GRADIENT_LOCATIONS') &&
          animeCard.includes('theme.colors.scrimStart') &&
          animeCard.includes('theme.colors.scrimEnd') &&
          !animeCard.includes('rgba('),
        'AnimeCard must memoize gradient tuples from theme.colors.scrim* tokens without hardcoded rgba',
      );
    });

    it('bounds HomeHero aspectRatiosCache to 100 entries with FIFO eviction', () => {
      const homeHero = readRel('src/screens/home/components/HomeHero.tsx');
      assert.ok(
        homeHero.includes('MAX_ASPECT_RATIOS_CACHE_SIZE = 100') &&
          homeHero.includes('cacheAspectRatio'),
        'HomeHero must cap aspectRatiosCache growth',
      );
    });

    it('stabilizes PlayerScreen remote key listener with [] deps and refreshes watchProgressMap cleanly', () => {
      const player = readRel('src/screens/player/index.tsx');
      assert.ok(
        player.includes('remoteKeyHandlerRef.current = processRemoteKeyEvent;') &&
          player.includes('const handleRemoteKeyEvent = useCallback(') &&
          player.includes('remoteKeyHandlerRef.current(evt);'),
        'PlayerScreen must stabilize handleRemoteKeyEvent with a ref to eliminate DeviceEventEmitter churn',
      );
      assert.ok(
        player.includes('[animeSlug, currentEpisodeNumber, isEpisodesDrawerOpen]'),
        'watchProgressMap must refresh on episode switch or drawer open without 5s tick churn',
      );
    });
  });

  describe('Scripts & Env Hygiene', () => {
    it('removes unused starter boilerplate and dead imports, and updates .env.example to /tv/manifest.json', () => {
      assert.strictEqual(
        fs.existsSync(path.join(ROOT, 'scripts/reset-project.js')),
        false,
        'Unused create-expo-app reset-project.js boilerplate should be removed',
      );

      const uploadR2 = readRel('scripts/upload-r2.mjs');
      assert.ok(
        !/^import\s+http\s+from\s+['"]http['"];?/m.test(uploadR2),
        'Unused http import should be removed from scripts/upload-r2.mjs',
      );

      const envExample = readRel('.env.example');
      assert.ok(
        envExample.includes('/tv/manifest.json'),
        '.env.example should reference /tv/manifest.json for the unified OTA worker',
      );

      assert.strictEqual(typeof Linking.canOpenURL, 'function');
      assert.strictEqual(typeof Linking.openURL, 'function');
    });
  });

  describe('Documentation Synchronization & Scope Verification', () => {
    it('synchronizes docs/ota-updater-r2.md with unified /tv/* routes and 64KB native SHA-256 verification', () => {
      const otaDoc = readRel('docs/ota-updater-r2.md');
      assert.ok(otaDoc.includes('/tv/manifest.json'), 'OTA doc must document /tv/manifest.json');
      assert.ok(otaDoc.includes('/mobile/manifest.json'), 'OTA doc must document /mobile/manifest.json');
      assert.ok(otaDoc.includes('RELEASES_BUCKET'), 'OTA doc must document RELEASES_BUCKET binding');
      assert.ok(otaDoc.includes('computeFileSha256'), 'OTA doc must document native SHA-256 verification');
    });

    it('synchronizes docs/architecture.md with schedule, upcoming, KuroSync, MAL and Android hardening', () => {
      const archDoc = readRel('docs/architecture.md');
      assert.ok(archDoc.includes('schedule.tsx') && archDoc.includes('upcoming.tsx'));
      assert.ok(archDoc.includes('sync/') && archDoc.includes('mal/'));
      assert.ok(archDoc.includes('allowBackup="false"') && archDoc.includes('network_security_config.xml'));
      assert.ok(archDoc.includes('TVConfirmModal'));
    });

    it('synchronizes docs/scraper-api.md with TLD failover, /schedule, /upcoming, trailerUrl & AniSkip overlays', () => {
      const scraperDoc = readRel('docs/scraper-api.md');
      assert.ok(scraperDoc.includes('CANDIDATE_TLDS'));
      assert.ok(scraperDoc.includes('/schedule') && scraperDoc.includes('/upcoming'));
      assert.ok(scraperDoc.includes('extractTrailerUrl') && scraperDoc.includes('trailerUrl'));
      assert.ok(scraperDoc.includes('computeAniSkipOverlayState') && scraperDoc.includes('buttonDuration'));
    });

    it('preserves exclusive P2.1 + P2.3 scope and enforces static TV security/UX invariants in src/', () => {
      const srcFiles = walkFiles(path.join(ROOT, 'src'));
      let backHandlerCount = 0;

      for (const file of srcFiles) {
        const content = fs.readFileSync(file, 'utf8');
        assert.ok(!content.includes('Alert.alert('), `Disallowed Alert.alert found in ${file}`);
        assert.ok(!/from\s+['"]node:/.test(content), `Disallowed node:* import in ${file}`);
        if (content.includes('BackHandler.addEventListener')) {
          backHandlerCount += 1;
          assert.ok(
            file.endsWith(path.join('src', 'components', 'tv-screen.tsx')),
            `BackHandler.addEventListener must live only in tv-screen.tsx, found in ${file}`,
          );
        }
      }

      assert.strictEqual(backHandlerCount, 1, 'Expected exactly one BackHandler.addEventListener in tv-screen.tsx');
      assert.strictEqual(
        fs.existsSync(path.join(ROOT, 'src/app/mal-list.tsx')),
        false,
        'P2.2 MAL read-only list viewer must NOT be implemented in this scope',
      );
    });
  });
});
