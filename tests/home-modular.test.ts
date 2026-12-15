import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { Lrud } from '@bam.tech/lrud';
import { parseHomePage } from '../src/services/scraper/parsers/home.parser';

describe('Home Modular Architecture & TV Leanback Components', () => {
  const homeDir = path.resolve(process.cwd(), 'src/screens/home');
  const heroPath = path.resolve(homeDir, 'components/HomeHero.tsx');
  const carouselPath = path.resolve(homeDir, 'components/HomeCarouselRow.tsx');
  const cwPath = path.resolve(homeDir, 'components/HomeContinueWatchingRow.tsx');
  const indexPath = path.resolve(homeDir, 'index.tsx');
  const stylesPath = path.resolve(homeDir, 'home.styles.ts');

  describe('HomeHero Component (HomeHero.tsx)', () => {
    it('should export HomeHero, HeroBackdrop, and HomeHeroProps', () => {
      assert.ok(fs.existsSync(heroPath), 'HomeHero.tsx must exist');
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('export const HomeHero'),
        'HomeHero component must be exported',
      );
      assert.ok(
        content.includes('export const HeroBackdrop'),
        'HeroBackdrop component must be exported',
      );
      assert.ok(
        content.includes('export interface HomeHeroProps'),
        'HomeHeroProps must be exported',
      );
    });

    it('should scale hero title on single line without text clipping', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('numberOfLines={1}'),
        'Hero title must specify numberOfLines={1}',
      );
      assert.ok(
        content.includes('adjustsFontSizeToFit'),
        'Hero title must specify adjustsFontSizeToFit',
      );
      assert.ok(
        content.includes('minimumFontScale={0.4}'),
        'Hero title must allow scaling down to minimumFontScale={0.4}',
      );
      assert.ok(
        content.includes('heroTitleFontSize'),
        'Hero title must use responsive heroTitleFontSize hook',
      );
    });

    it('should render interactive action buttons with additionalOffset={1000} to anchor y:0', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('additionalOffset={1000}'),
        'Hero action buttons must specify additionalOffset={1000} to prevent down-scroll',
      );
      assert.ok(
        content.includes('GUARDA ORA'),
        'Must render "GUARDA ORA" play button',
      );
      assert.ok(
        content.includes('DETTAGLI'),
        'Must render "DETTAGLI" details button',
      );
      assert.ok(
        content.includes('NEI PREFERITI') && content.includes('SALVA'),
        'Must support toggleable favorite label (NEI PREFERITI / SALVA)',
      );
    });

    it('should render widescreen hero sliders strip when sliders exist', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('TITOLI IN EVIDENZA'),
        'Hero must render "TITOLI IN EVIDENZA" slider label',
      );
      assert.ok(
        content.includes('sliderScrollView') && content.includes('sliderStrip'),
        'Must render horizontal scroll view for slider cards',
      );
      assert.ok(
        content.includes('sliderMiniCard'),
        'Must render sliderMiniCard items',
      );
    });

    it('should extract and render status metadata badge when available', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('statusText'),
        'HomeHero must compute statusText for series status',
      );
      assert.ok(
        content.includes('{statusText ? ('),
        'HomeHero must conditionally render statusText badge',
      );
    });
  });

  describe('HomeCarouselRow Component (HomeCarouselRow.tsx)', () => {
    it('should export HomeCarouselRow and HomeCarouselRowProps', () => {
      assert.ok(fs.existsSync(carouselPath), 'HomeCarouselRow.tsx must exist');
      const content = fs.readFileSync(carouselPath, 'utf8');
      assert.ok(
        content.includes('export const HomeCarouselRow'),
        'HomeCarouselRow component must be exported',
      );
      assert.ok(
        content.includes('export interface HomeCarouselRowProps'),
        'HomeCarouselRowProps must be exported',
      );
    });

    it('should accept onFocus prop and forward it to AnimeCard to update backdrop', () => {
      const content = fs.readFileSync(carouselPath, 'utf8');
      assert.ok(
        content.includes('onFocus?: (item: AnimeItem) => void;'),
        'HomeCarouselRowProps must declare onFocus prop',
      );
      assert.ok(
        content.includes('onFocus={onFocus}'),
        'HomeCarouselRow must pass onFocus={onFocus} to AnimeCard',
      );
    });

    it('should nest horizontal SpatialNavigationScrollView and SpatialNavigationView strictly without virtualized lists (Rule 2)', () => {
      const content = fs.readFileSync(carouselPath, 'utf8');
      assert.ok(
        content.includes('<SpatialNavigationScrollView\n        horizontal') ||
          content.includes('SpatialNavigationScrollView\n        horizontal'),
        'Carousel must scroll horizontally via SpatialNavigationScrollView',
      );
      assert.ok(
        content.includes('<SpatialNavigationView\n          direction="horizontal"'),
        'Carousel must group cards inside horizontal SpatialNavigationView',
      );
      assert.ok(
        !content.includes('FlashList') && !content.includes('FlatList'),
        'Must not use FlashList or FlatList inside TV horizontal carousels (Rule 2)',
      );
    });

    it('should slice items to max 25 cards with 150x220 AnimeCards and cardWrapper', () => {
      const content = fs.readFileSync(carouselPath, 'utf8');
      assert.ok(
        content.includes('items.slice(0, 25).map'),
        'Carousel items must be sliced to max 25 items',
      );
      assert.ok(
        content.includes('width={150}') && content.includes('height={220}'),
        'AnimeCards in carousel must specify width={150} and height={220}',
      );
      assert.ok(
        content.includes('style={styles.cardWrapper}'),
        'Each card must be wrapped in cardWrapper for consistent 16px margins',
      );
    });
  });

  describe('HomeContinueWatchingRow Component (HomeContinueWatchingRow.tsx)', () => {
    it('should export HomeContinueWatchingRow and HomeContinueWatchingRowProps with onRemove support', () => {
      assert.ok(fs.existsSync(cwPath), 'HomeContinueWatchingRow.tsx must exist');
      const content = fs.readFileSync(cwPath, 'utf8');
      assert.ok(
        content.includes('export const HomeContinueWatchingRow'),
        'HomeContinueWatchingRow component must be exported',
      );
      assert.ok(
        content.includes('export interface HomeContinueWatchingRowProps'),
        'HomeContinueWatchingRowProps must be exported',
      );
      assert.ok(
        content.includes('onRemove?: (item: ContinueWatchingItem) => void;'),
        'HomeContinueWatchingRowProps must declare onRemove prop',
      );
    });

    it('should render 16:9 widescreen continue watching cards with progress bar and episode percentage', () => {
      const content = fs.readFileSync(cwPath, 'utf8');
      assert.ok(
        content.includes('Continua a Guardare'),
        'Continue watching section must display "Continua a Guardare" title',
      );
      assert.ok(
        content.includes('continueProgressBar'),
        'Must render continueProgressBar showing playback progress',
      );
      assert.ok(
        content.includes('Ep. {item.episodeNumber} • {item.percentage}%'),
        'Must format episode number and progress percentage',
      );
      assert.ok(
        content.includes('<TVFocusable'),
        'Cards must be wrapped in TVFocusable for D-pad navigation',
      );
      assert.ok(
        content.includes('focusedStyle={styles.noOuterBorderFocused}'),
        'Must specify focusedStyle={styles.noOuterBorderFocused} on TVFocusable to prevent double focus ring',
      );
    });
  });

  describe('HomeScreen Orchestrator (index.tsx)', () => {
    it('should reduce HomeScreen to a clean, compact orchestrator (< 350 lines)', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      const lineCount = content.split('\n').length;
      assert.ok(
        lineCount < 350,
        `HomeScreen orchestrator must be under 350 lines (currently ${lineCount})`,
      );
    });

    it('should enforce Rule 3 dynamic LRUD key for conditional continue watching rows', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('key={`home-rows-container-${continueWatching.length > 0 ? "cw" : "nocw"}`}'),
        'Must enforce Rule 3 dynamic LRUD key to re-index tree when continue watching changes',
      );
    });

    it('should prevent TVSidebar focus trap with autoFocus on loading and retry views', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('if (showLoadingSkeleton)') &&
          content.includes('<HomeLoadingStatusBar') &&
          content.includes('autoFocusActions={continueWatching.length === 0}') &&
          content.includes('autoFocusFirst') &&
          content.includes('<HomeSkeleton'),
        'Loading state must render HomeLoadingStatusBar + partial ContinueWatchingRow + HomeSkeleton with autoFocus to prevent focus trap on TVSidebar',
      );
      assert.ok(
        content.includes('if (isError || !homeData)') && content.includes('autoFocus') && content.includes('retryButton'),
        'Error state must use TVFocusable autoFocus on retry button',
      );
    });

    it('should export CarouselRow and ContinueWatchingRow aliases for backwards compatibility', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('export const CarouselRow = HomeCarouselRow;'),
        'Must export CarouselRow alias',
      );
      assert.ok(
        content.includes('export const ContinueWatchingRow = HomeContinueWatchingRow;'),
        'Must export ContinueWatchingRow alias',
      );
    });

    it('should restrict dynamic backdrop updates to featured titles only (HomeHero onFocusSlider) and not carousel rows', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('onFocusSlider={handleFocusAnime}'),
        'HomeScreen must pass onFocusSlider={handleFocusAnime} to HomeHero',
      );
      assert.ok(
        !content.includes('onFocus={handleFocusAnime}'),
        'HomeScreen must not pass onFocus={handleFocusAnime} to CarouselRows per user requirement',
      );
    });

    it('should pass onRemove handler to ContinueWatchingRow', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('onRemove={handleRemoveContinueWatching}'),
        'HomeScreen must pass onRemove={handleRemoveContinueWatching} to ContinueWatchingRow',
      );
    });

    it('should mirror Mobile Home carousel sections and order (Ultimi Episodi Usciti -> Tendenze -> Anime in Corso -> Prossime Uscite -> Nuove Aggiunte)', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      const allIdx = content.indexOf('title="Ultimi Episodi Usciti"');
      const trendingIdx = content.indexOf('title="Tendenze"');
      const ongoingIdx = content.indexOf('title="Anime in Corso"');
      const upcomingIdx = content.indexOf('title={homeData.upcomingTitle || "Prossime Uscite"}');
      const newAddedIdx = content.indexOf('title="Nuove Aggiunte"');

      assert.ok(allIdx > 0, 'Must render Ultimi Episodi Usciti carousel');
      assert.ok(trendingIdx > allIdx, 'Tendenze must follow Ultimi Episodi Usciti');
      assert.ok(ongoingIdx > trendingIdx, 'Anime in Corso must follow Tendenze');
      assert.ok(upcomingIdx > ongoingIdx, 'Prossime Uscite must follow Anime in Corso');
      assert.ok(newAddedIdx > upcomingIdx, 'Nuove Aggiunte must follow Prossime Uscite');

      assert.ok(!content.includes('title="Sub ITA"'), 'Must not render Sub ITA carousel in Home');
      assert.ok(!content.includes('title="Doppiati in Italiano"'), 'Must not render Doppiati in Italiano carousel in Home');
      assert.ok(!content.includes('title="Classifica Top Anime"'), 'Must not render Classifica Top Anime carousel in Home');
    });
  });

  describe('Home Styles & Rule 8 Compliance (home.styles.ts)', () => {
    it('should enforce Rule 8 minWidth >= 148 on all Hero action buttons', () => {
      assert.ok(fs.existsSync(stylesPath), 'home.styles.ts must exist');
      const content = fs.readFileSync(stylesPath, 'utf8');
      assert.ok(
        content.includes('heroDetailButton: {\n    backgroundColor: theme.colors.surfaceGlassElevated,\n    borderColor: theme.colors.borderSubtle,\n    paddingHorizontal: theme.spacing.md,\n    height: 38,\n    borderRadius: theme.radius.md,\n    minWidth: 148,'),
        'heroDetailButton must specify minWidth: 148 and height: 38 per Rule 8',
      );
      assert.ok(
        content.includes('heroFavoriteButton: {\n    backgroundColor: theme.colors.surfaceGlassElevated,\n    borderColor: theme.colors.borderSubtle,\n    paddingHorizontal: theme.spacing.md,\n    height: 38,\n    borderRadius: theme.radius.md,\n    minWidth: 148,'),
        'heroFavoriteButton must specify minWidth: 148 and height: 38 per Rule 8',
      );
    });

    it('should eliminate hardcoded rgba literals and propagate monospace typography in HomeHero and home.styles.ts', () => {
      const heroContent = fs.readFileSync(heroPath, 'utf8');
      const stylesContent = fs.readFileSync(stylesPath, 'utf8');
      const skeletonContent = fs.readFileSync(path.resolve(homeDir, 'components/HomeSkeleton.tsx'), 'utf8');
      assert.ok(!heroContent.includes('rgba('), 'HomeHero.tsx must not contain hardcoded rgba literals');
      assert.ok(!stylesContent.includes('rgba('), 'home.styles.ts must not contain hardcoded rgba literals');
      assert.ok(
        heroContent.includes('focusScale={1.03}'),
        'HomeHero action buttons must use focusScale={1.03}',
      );
      assert.ok(
        stylesContent.includes('fontFamily: theme.typography.fontFamily'),
        'home.styles.ts must propagate theme.typography.fontFamily monospace',
      );
      assert.ok(
        skeletonContent.includes('width={148}') &&
          skeletonContent.includes('height={38}') &&
          skeletonContent.includes('width={118}') &&
          skeletonContent.includes('height={66}') &&
          skeletonContent.includes('width={150}') &&
          skeletonContent.includes('height={220}'),
        'HomeSkeleton must align 1:1 with compact Home dimensions (148x38, 118x66, 150x220)',
      );
    });

    it('should define noOuterBorderFocused to prevent double focus rings on continue watching cards', () => {
      const content = fs.readFileSync(stylesPath, 'utf8');
      assert.ok(
        content.includes('noOuterBorderFocused: {\n    borderWidth: 0,\n    backgroundColor: "transparent",\n  }'),
        'home.styles.ts must define noOuterBorderFocused',
      );
    });
  });

  describe('Carousel LRUD Synchronization & Deduplication Fixes', () => {
    it('should synchronize LRUD order and reset horizontal scroll when HomeCarouselRow items change', () => {
      const content = fs.readFileSync(carouselPath, 'utf8');
      assert.ok(
        content.includes('<SpatialNavigationNode') &&
          content.includes('key={listKey}'),
        'HomeCarouselRow must wrap horizontal SpatialNavigationScrollView with key={listKey} inside a stable SpatialNavigationNode',
      );
      assert.ok(
        content.includes('firstItemRef.current?.focus()'),
        'HomeCarouselRow must restore focus to the first card when listKey changes while active',
      );
    });

    it('should synchronize LRUD order and reset horizontal scroll when HomeContinueWatchingRow items reorder or update', () => {
      const content = fs.readFileSync(cwPath, 'utf8');
      assert.ok(
        content.includes('<SpatialNavigationNode orientation="horizontal">') &&
          content.includes('key={listKey}'),
        'HomeContinueWatchingRow must wrap horizontal SpatialNavigationScrollView with key={listKey} inside a stable SpatialNavigationNode',
      );
      assert.ok(
        content.includes('firstItemRef.current?.focus()'),
        'HomeContinueWatchingRow must restore focus to index 0 when listKey changes while focused',
      );
    });

    it('should wrap HomeHero sliders in SpatialNavigationNode with slidersKey', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('key={slidersKey}') &&
          content.includes('<SpatialNavigationNode orientation="horizontal">'),
        'HomeHero must wrap sliders SpatialNavigationScrollView with key={slidersKey} inside SpatialNavigationNode',
      );
    });

    it('should deduplicate cards by both title and slug id in parseHomePage', () => {
      const duplicateIdHtml = `
        <div class="widget">
          <div class="widget-title"><div class="title">Anime In corso</div></div>
          <div class="widget-body"><div class="film-list"><div class="owl-carousel">
            <div class="item">
              <a class="name" href="/play/solo-leveling.sl01">Solo Leveling</a>
              <img src="https://img.animeworld.so/sl1.jpg" />
            </div>
            <div class="item">
              <a class="name" href="/play/solo-leveling.sl01">Solo Leveling (Duplicate Link)</a>
              <img src="https://img.animeworld.so/sl2.jpg" />
            </div>
          </div></div></div>
        </div>
      `;
      const parsed = parseHomePage(duplicateIdHtml, 'https://www.animeworld.so');
      assert.strictEqual(parsed.ongoing.length, 1);
      assert.strictEqual(parsed.ongoing[0].id, 'solo-leveling.sl01');
    });

    it('should preserve vertical row order and exact left-to-right horizontal D-Pad reachability in Lrud when a carousel subtree remounts', () => {
      const lrud = new Lrud();
      lrud.registerNode('root', { orientation: 'vertical' });
      lrud.registerNode('row-trending-wrapper', { parent: 'root', orientation: 'horizontal' });
      lrud.registerNode('row-trending', { parent: 'row-trending-wrapper', orientation: 'horizontal' });
      lrud.registerNode('trending-0', { parent: 'row-trending', isFocusable: true });

      lrud.registerNode('row-ongoing-wrapper', { parent: 'root', orientation: 'horizontal' });
      lrud.registerNode('row-ongoing-v1', { parent: 'row-ongoing-wrapper', orientation: 'horizontal' });
      lrud.registerNode('ongoing-a', { parent: 'row-ongoing-v1', isFocusable: true });
      lrud.registerNode('ongoing-b', { parent: 'row-ongoing-v1', isFocusable: true });

      lrud.registerNode('row-upcoming-wrapper', { parent: 'root', orientation: 'horizontal' });
      lrud.registerNode('row-upcoming-v1', { parent: 'row-upcoming-wrapper', orientation: 'horizontal' });
      lrud.registerNode('upcoming-x', { parent: 'row-upcoming-v1', isFocusable: true });
      lrud.registerNode('upcoming-vedi-tutte', { parent: 'row-upcoming-v1', isFocusable: true });

      // Remount ongoing row inner horizontal node with prepended item 'ongoing-new' at index 0
      lrud.unregisterNode('row-ongoing-v1');
      lrud.registerNode('row-ongoing-v2', { parent: 'row-ongoing-wrapper', orientation: 'horizontal' });
      lrud.registerNode('ongoing-new', { parent: 'row-ongoing-v2', isFocusable: true });
      lrud.registerNode('ongoing-b-2', { parent: 'row-ongoing-v2', isFocusable: true });
      lrud.registerNode('ongoing-a-2', { parent: 'row-ongoing-v2', isFocusable: true });

      // Start at trending-0 and navigate DOWN -> must enter ongoing-new (index 0, not ongoing-a)
      lrud.assignFocus('trending-0');
      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.getCurrentFocusNode()?.id, 'ongoing-new');

      // Navigate RIGHT through all items in exact visual order
      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.getCurrentFocusNode()?.id, 'ongoing-b-2');
      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.getCurrentFocusNode()?.id, 'ongoing-a-2');

      // Navigate DOWN -> must land on row-upcoming-wrapper (vertical order preserved)
      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.getCurrentFocusNode()?.id, 'upcoming-x');
      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.getCurrentFocusNode()?.id, 'upcoming-vedi-tutte');
    });
  });
});
