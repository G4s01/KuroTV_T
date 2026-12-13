import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseDetailPage,
  normalizeTrailerUrl,
} from '../src/services/scraper/parsers/detail.parser';
import { AnimeWorldScraper } from '../src/services/scraper/animeworld-scraper';
import {
  animeQueryKeys,
  upcomingPageQueryOptions,
} from '../src/services/queries/anime-queries';
import { openTrailerExternal } from '../src/screens/detail/helpers';
import {
  getUpcomingGridLayout,
  chunkUpcomingRows,
  shouldShowUpcomingPagination,
} from '../src/screens/upcoming/helpers';

const ROOT = process.cwd();
const readRel = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('P2.1 — Trailer Extraction, External Launcher & Dedicated /upcoming Screen', () => {
  describe('Detail Parser Trailer Extraction & Normalization', () => {
    it('normalizes protocol-relative and YouTube embed URLs while rejecting placeholders', () => {
      assert.strictEqual(
        normalizeTrailerUrl('//www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1'),
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      );
      assert.strictEqual(
        normalizeTrailerUrl('https://www.youtube-nocookie.com/embed/AbC_123-xyz'),
        'https://www.youtube.com/watch?v=AbC_123-xyz',
      );
      assert.strictEqual(
        normalizeTrailerUrl('https://youtu.be/xyz987'),
        'https://youtu.be/xyz987',
      );
      assert.strictEqual(normalizeTrailerUrl('#'), undefined);
      assert.strictEqual(normalizeTrailerUrl('#trailer-modal'), undefined);
      assert.strictEqual(normalizeTrailerUrl('javascript:void(0)'), undefined);
      assert.strictEqual(normalizeTrailerUrl('/play/relative-page.123'), undefined);
    });

    it('extracts trailerUrl from YouTube iframe and populates both trailer and trailerUrl', () => {
      const html = `
        <html><body>
          <h2 class="title">Sousou no Frieren</h2>
          <div class="trailer">
            <iframe data-src="//www.youtube.com/embed/ZEkwCGJ3o7M?rel=0"></iframe>
          </div>
          <div class="server active" data-name="9">
            <ul><li class="episode"><a data-id="ep1" data-num="1" href="/play/frieren.1/ep1">1</a></li></ul>
          </div>
        </body></html>
      `;
      const detail = parseDetailPage(
        html,
        'https://www.animeworld.so/play/frieren.1',
        'https://www.animeworld.so',
      );
      assert.strictEqual(detail.trailerUrl, 'https://www.youtube.com/watch?v=ZEkwCGJ3o7M');
      assert.strictEqual(detail.trailer, 'https://www.youtube.com/watch?v=ZEkwCGJ3o7M');
    });

    it('skips hash placeholder href="#" and reads data-video attribute on trailer anchor', () => {
      const html = `
        <html><body>
          <h2 class="title">Chainsaw Man</h2>
          <a class="trailer" href="#" data-video="https://www.youtube.com/watch?v=dFlDRhvM4L0">Guarda Trailer</a>
          <div class="server active" data-name="9">
            <ul><li class="episode"><a data-id="ep1" data-num="1" href="/play/csm.1/ep1">1</a></li></ul>
          </div>
        </body></html>
      `;
      const detail = parseDetailPage(
        html,
        'https://www.animeworld.so/play/csm.1',
        'https://www.animeworld.so',
      );
      assert.strictEqual(detail.trailerUrl, 'https://www.youtube.com/watch?v=dFlDRhvM4L0');
    });

    it('falls back to Server 4 (YouTube) link without mistaking internal /play links', () => {
      const htmlWithServer4 = `
        <html><body>
          <h2 class="title">Dandadan</h2>
          <div class="server" data-name="4">
            <ul><li class="episode"><a data-id="yt1" data-num="1" href="https://youtu.be/0rmJ_F5f1gA">PV</a></li></ul>
          </div>
        </body></html>
      `;
      const withYt = parseDetailPage(
        htmlWithServer4,
        'https://www.animeworld.so/play/dandadan.1',
        'https://www.animeworld.so',
      );
      assert.strictEqual(withYt.trailerUrl, 'https://youtu.be/0rmJ_F5f1gA');

      const htmlInternalOnly = `
        <html><body>
          <h2 class="title">No Trailer Show</h2>
          <div class="server" data-name="4">
            <ul><li class="episode"><a data-id="ep1" data-num="1" href="/play/no-trailer.1/ep1">1</a></li></ul>
          </div>
        </body></html>
      `;
      const withoutYt = parseDetailPage(
        htmlInternalOnly,
        'https://www.animeworld.so/play/no-trailer.1',
        'https://www.animeworld.so',
      );
      assert.strictEqual(withoutYt.trailerUrl, undefined);
      assert.strictEqual(withoutYt.trailer, undefined);
    });
  });

  describe('External Trailer Launcher (Linking + Android Intent Fallback)', () => {
    it('opens valid HTTP(S) URLs via Linking when canOpenURL resolves true', async () => {
      let opened = '';
      const result = await openTrailerExternal('https://www.youtube.com/watch?v=ZEkwCGJ3o7M', {
        platformOs: 'android',
        linking: {
          canOpenURL: async () => true,
          openURL: async (url) => {
            opened = url;
          },
        },
        intentLauncher: {
          startActivityAsync: async () => {
            throw new Error('Intent fallback should not run when Linking succeeds');
          },
        },
      });
      assert.deepStrictEqual(result, { ok: true });
      assert.strictEqual(opened, 'https://www.youtube.com/watch?v=ZEkwCGJ3o7M');
    });

    it('falls back to Android IntentLauncher ACTION_VIEW with FLAG_ACTIVITY_NEW_TASK', async () => {
      let capturedAction = '';
      let capturedParams: Record<string, unknown> | undefined;
      const result = await openTrailerExternal('https://youtu.be/xyz987', {
        platformOs: 'android',
        linking: {
          canOpenURL: async () => false,
          openURL: async () => undefined,
        },
        intentLauncher: {
          startActivityAsync: async (action, params) => {
            capturedAction = action;
            capturedParams = params;
            return { resultCode: 0 };
          },
        },
      });
      assert.deepStrictEqual(result, { ok: true });
      assert.strictEqual(capturedAction, 'android.intent.action.VIEW');
      assert.strictEqual(capturedParams?.data, 'https://youtu.be/xyz987');
      assert.strictEqual(capturedParams?.flags, 0x10000000);
    });

    it('rejects invalid URLs and handles unsupported TV devices cleanly without throwing', async () => {
      const invalidResult = await openTrailerExternal('javascript:alert(1)');
      assert.deepStrictEqual(invalidResult, { ok: false, reason: 'invalid' });

      const unsupportedResult = await openTrailerExternal('https://www.youtube.com/watch?v=test', {
        platformOs: 'android',
        linking: {
          canOpenURL: async () => false,
          openURL: async () => undefined,
        },
        intentLauncher: {
          startActivityAsync: async () => {
            throw new Error('No Activity found to handle Intent');
          },
        },
      });
      assert.deepStrictEqual(unsupportedResult, { ok: false, reason: 'unsupported' });
    });
  });

  describe('Detail UI Trailer Action Contracts', () => {
    it('keeps DetailScreen < 500 lines and passes trailer props safely', () => {
      const detailSrc = readRel('src/screens/detail/index.tsx');
      const lineCount = detailSrc.split('\n').length;
      assert.ok(lineCount < 500, `detail/index.tsx must stay < 500 lines (got ${lineCount})`);
      assert.ok(detailSrc.includes('useDetailTrailer('), 'Must use useDetailTrailer hook');
      assert.ok(detailSrc.includes('trailerUrl={trailerUrl}'), 'Must pass trailerUrl to DetailHeroPanel');
      assert.ok(detailSrc.includes('onOpenTrailer={handleOpenTrailer}'), 'Must pass onOpenTrailer');
      assert.ok(detailSrc.includes('trailerNotice={trailerNotice}'), 'Must pass trailerNotice');
    });

    it('renders YoutubeLogo trailer button at top of posterActionsColumn next to cover', () => {
      const heroPanel = readRel('src/screens/detail/components/DetailHeroPanel.tsx');
      assert.ok(heroPanel.includes('YoutubeLogo'), 'Must import and use Phosphor YoutubeLogo');
      assert.ok(
        heroPanel.includes('styles.posterActionsColumn'),
        'DetailHeroPanel must render vertical posterActionsColumn alongside poster',
      );
      assert.ok(
        heroPanel.includes('trailerNoticeBanner'),
        'Must show non-blocking trailerNoticeBanner on unsupported devices',
      );

      const trailerIdx = heroPanel.indexOf('<YoutubeLogo');
      const playIdx = heroPanel.indexOf('<Play', trailerIdx);
      assert.ok(trailerIdx > 0 && playIdx > trailerIdx, 'Trailer button must appear first in posterActionsColumn before Play');
    });

    it('sizes Detail column action buttons cleanly inside 154px poster height with overflow: visible', () => {
      const detailStyles = readRel('src/screens/detail/detail.styles.ts');
      assert.ok(
        detailStyles.includes('height: 154') && detailStyles.includes("overflow: 'visible'"),
        'posterActionsColumn must match 154px poster height with overflow: visible',
      );
      assert.ok(
        detailStyles.includes('columnActionButton:') && detailStyles.includes('height: 34'),
        'columnActionButton must use compact height: 34 for 4 stacked buttons',
      );
    });
  });

  describe('Dedicated /upcoming Scraper API, Query & 3-Tier Screen Contracts', () => {
    it('scrapes paginated /upcoming HTML cleanly and preserves pagination metadata', async () => {
      const sampleUpcomingHtml = `
        <html><body>
          <div class="film-list">
            <div class="item"><div class="inner">
              <a class="poster" href="/play/upcoming-1.101"><img src="/img/u1.jpg" /><div class="status"><div class="ep">N/A</div></div></a>
              <a class="name" href="/play/upcoming-1.101">Upcoming Show One</a>
            </div></div>
          </div>
          <ul class="pagination">
            <li class="page-item active"><span class="page-link">1</span></li>
            <li class="page-item"><a class="page-link" href="/upcoming?page=2">2</a></li>
            <li class="page-item"><a class="page-link" href="/upcoming?page=3">3</a></li>
          </ul>
        </body></html>
      `;
      let requestedUrl = '';
      const originalHttp = (AnimeWorldScraper as unknown as { httpClient: { getPage: (u: string) => Promise<string> } }).httpClient;
      const originalGetPage = originalHttp.getPage;
      originalHttp.getPage = async (url: string) => {
        requestedUrl = url;
        return sampleUpcomingHtml;
      };
      try {
        const result = await AnimeWorldScraper.getUpcomingPage(2);
        assert.ok(requestedUrl.endsWith('/upcoming?page=2'), `Expected /upcoming?page=2, got ${requestedUrl}`);
        assert.strictEqual(result.items.length, 1);
        assert.strictEqual(result.items[0].title, 'Upcoming Show One');
        assert.strictEqual(result.totalPages, 3);
      } finally {
        originalHttp.getPage = originalGetPage;
      }
    });

    it('configures upcomingPage query keys and options cleanly', () => {
      assert.deepStrictEqual(animeQueryKeys.upcomingPage(2), ['anime', 'upcomingPage', 2]);
      const opts = upcomingPageQueryOptions(1);
      assert.deepStrictEqual(opts.queryKey, ['anime', 'upcomingPage', 1]);
    });

    it('computes Rule 4 headroom, 2D rows, and Rule 14 pagination visibility in upcoming helpers', () => {
      const layout1080 = getUpcomingGridLayout(960, 56);
      assert.ok(layout1080.numColumns >= 2 && layout1080.numColumns <= 6);
      assert.ok(
        layout1080.minRowHeight >= Math.ceil(layout1080.cardHeight * 1.05 + 6),
        'minRowHeight must enforce Rule 4 headroom (>= cardHeight * 1.05 + 6px)',
      );

      const layout960Compact = getUpcomingGridLayout(960, 32);
      assert.strictEqual(layout960Compact.numColumns, 5, '960dp with screenHorizontal=32 must yield 5 columns');
      assert.ok(
        layout960Compact.minRowHeight >= Math.ceil(layout960Compact.cardHeight * 1.05 + 6),
        'compact 960dp minRowHeight must enforce Rule 4 headroom',
      );

      const rows = chunkUpcomingRows(
        Array.from({ length: 5 }, (_, i) => ({
          id: `id-${i}`,
          title: `Show ${i}`,
          thumbnail: '',
          genres: [],
          link: `/play/${i}`,
        })),
        3,
      );
      assert.strictEqual(rows.length, 2);
      assert.strictEqual(rows[0].length, 3);
      assert.strictEqual(rows[1].length, 2);

      assert.strictEqual(shouldShowUpcomingPagination(1, 1, false), false);
      assert.strictEqual(shouldShowUpcomingPagination(1, 3, true), true);
      assert.strictEqual(shouldShowUpcomingPagination(2, 2, false), true);
    });

    it('keeps /upcoming route reachable from Home Prossime Uscite CTA without exposing In Arrivo tab in TVSidebar', () => {
      assert.ok(fs.existsSync(path.join(ROOT, 'src/app/upcoming.tsx')), 'src/app/upcoming.tsx must exist');
      const layout = readRel('src/app/_layout.tsx');
      assert.ok(layout.includes('<Stack.Screen name="upcoming" />'), '_layout.tsx must register upcoming screen');

      const screensIndex = readRel('src/screens/index.ts');
      assert.ok(screensIndex.includes("export * from './upcoming';"), 'src/screens/index.ts must export upcoming');

      const sidebar = readRel('src/components/tv-sidebar.tsx');
      assert.ok(
        !sidebar.includes("key: 'upcoming'") &&
          !sidebar.includes("label: 'In Arrivo'") &&
          !sidebar.includes("route: '/upcoming'"),
        'TVSidebar must NOT register In Arrivo tab',
      );
      assert.ok(
        sidebar.includes('<SpatialNavigationScrollView'),
        'TVSidebar must wrap itemsList in SpatialNavigationScrollView for 540dp TV',
      );

      const homeSrc = readRel('src/screens/home/index.tsx');
      assert.ok(homeSrc.includes("router.push('/upcoming')"), 'Home Prossime Uscite must link to /upcoming');

      const upcomingScreen = readRel('src/screens/upcoming/index.tsx');
      const upcomingGrid = readRel('src/screens/upcoming/components/UpcomingGrid.tsx');
      const upcomingStylesSrc = readRel('src/screens/upcoming/upcoming.styles.ts');
      assert.ok(upcomingScreen.includes('<TVScreen withSidebar>'), 'UpcomingScreen must use TVScreen withSidebar');
      assert.ok(upcomingGrid.includes('alignInGrid'), 'UpcomingGrid must enforce 2D alignInGrid');
      assert.ok(
        upcomingGrid.includes('key={`upcoming-grid-p${page}`}'),
        'UpcomingGrid must preserve dynamic page key on vertical alignInGrid container',
      );
      assert.ok(upcomingStylesSrc.includes('minWidth: 156'), 'paginationButton must use minWidth 156');
      assert.ok(upcomingStylesSrc.includes('fontSize: 12'), 'pageIndicatorText must use fontSize 12');
      assert.ok(
        upcomingStylesSrc.includes('fontFamily: theme.typography.fontFamily'),
        'upcoming.styles.ts must propagate monospace fontFamily',
      );
      const centerSubtitleBlock = upcomingStylesSrc.match(/centerStateSubtitle:\s*\{[\s\S]*?\}/)?.[0] ?? '';
      assert.ok(
        centerSubtitleBlock.includes("textTransform: 'uppercase'"),
        'upcoming centerStateSubtitle must enforce uppercase textTransform',
      );
      assert.ok(!upcomingGrid.includes('FlatList') && !upcomingGrid.includes('FlashList'));
      assert.ok(!upcomingScreen.includes('Alert.alert'));
      assert.ok(!upcomingScreen.includes('themeRevision'));
    });
  });
});
