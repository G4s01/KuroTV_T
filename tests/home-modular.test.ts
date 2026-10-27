import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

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

    it('should slice items to max 25 cards with 190x280 AnimeCards and cardWrapper', () => {
      const content = fs.readFileSync(carouselPath, 'utf8');
      assert.ok(
        content.includes('items.slice(0, 25).map'),
        'Carousel items must be sliced to max 25 items',
      );
      assert.ok(
        content.includes('width={190}') && content.includes('height={280}'),
        'AnimeCards in carousel must specify width={190} and height={280}',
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
        content.includes('if (isLoading)') && content.includes('autoFocus') && content.includes('loadingContainer'),
        'Loading state must use TVFocusable autoFocus to prevent focus trap on TVSidebar',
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

    it('should propagate onFocus to CarouselRow to update dynamic backdrop when navigating carousels', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('onFocus={handleFocusAnime}'),
        'HomeScreen must pass onFocus={handleFocusAnime} to CarouselRows',
      );
    });

    it('should pass onRemove handler to ContinueWatchingRow', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('onRemove={handleRemoveContinueWatching}'),
        'HomeScreen must pass onRemove={handleRemoveContinueWatching} to ContinueWatchingRow',
      );
    });
  });

  describe('Home Styles & Rule 8 Compliance (home.styles.ts)', () => {
    it('should enforce Rule 8 minWidth >= 190 on all Hero action buttons', () => {
      assert.ok(fs.existsSync(stylesPath), 'home.styles.ts must exist');
      const content = fs.readFileSync(stylesPath, 'utf8');
      assert.ok(
        content.includes('heroDetailButton: {\n    backgroundColor: theme.colors.surfaceSubtle,\n    paddingHorizontal: theme.spacing.lg,\n    paddingVertical: 11,\n    borderRadius: theme.radius.md,\n    minWidth: 190,'),
        'heroDetailButton must specify minWidth: 190 per Rule 8',
      );
      assert.ok(
        content.includes('heroFavoriteButton: {\n    backgroundColor: theme.colors.surfaceSubtle,\n    paddingHorizontal: theme.spacing.md,\n    paddingVertical: 11,\n    borderRadius: theme.radius.md,\n    minWidth: 190,'),
        'heroFavoriteButton must specify minWidth: 190 per Rule 8',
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
});
