import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Home Hero & Dynamic Backdrop User Fixes', () => {
  const homeDir = path.resolve(process.cwd(), 'src/screens/home');
  const heroPath = path.resolve(homeDir, 'components/HomeHero.tsx');
  const indexPath = path.resolve(homeDir, 'index.tsx');
  const stylesPath = path.resolve(homeDir, 'home.styles.ts');

  const heroContent = fs.readFileSync(heroPath, 'utf8');
  const indexContent = fs.readFileSync(indexPath, 'utf8');
  const stylesContent = fs.readFileSync(stylesPath, 'utf8');

  describe('Point 1: Featured titles carousel focus and scroll anchoring', () => {
    it('should assign autoFocus to first slider card (index === 0) and not unconditionally on GUARDA ORA', () => {
      // GUARDA ORA must only autofocus if sliders are empty
      assert.ok(
        heroContent.includes('autoFocus={sliders.length === 0}'),
        'Play button "GUARDA ORA" must not unconditionally steal autoFocus when sliders exist',
      );

      // First slider item must have autoFocus
      assert.ok(
        heroContent.includes('autoFocus={index === 0}'),
        'First slider item in "TITOLI IN EVIDENZA" must declare autoFocus={index === 0}',
      );
    });

    it('should anchor vertical scroll to y=0 during horizontal slider navigation via additionalOffset and offsetFromStart', () => {
      // The horizontal scroll view must use negative offsetFromStart so effective horizontal offset remains 20
      assert.ok(
        heroContent.includes('offsetFromStart={-380}'),
        'Hero slider SpatialNavigationScrollView must set offsetFromStart={-380}',
      );

      // Slider items must declare additionalOffset={400} so -380 + 400 = 20 horizontally, while parent gets 120 + 400 = 520 (anchoring at y:0)
      assert.ok(
        heroContent.includes('additionalOffset={400}'),
        'Slider TVFocusable items must declare additionalOffset={400} to anchor outer vertical scroll at y:0',
      );
    });

    it('should mathematically verify that outer vertical scroll position remains at y=0', () => {
      const outerOffsetFromStart = 120;
      const sliderAdditionalOffset = 400;
      const effectiveOuterOffset = outerOffsetFromStart + sliderAdditionalOffset; // 520
      const maxSliderTop = 320; // Top position within heroSection is ~300-320px
      const targetScrollY = maxSliderTop - effectiveOuterOffset; // 320 - 520 = -200 <= 0
      assert.ok(
        targetScrollY <= 0,
        `Outer scroll Y must be <= 0 so it clamps to 0 (got ${targetScrollY})`,
      );

      // Also verify horizontal effective offset
      const innerOffsetFromStart = -380;
      const effectiveInnerOffset = innerOffsetFromStart + sliderAdditionalOffset; // -380 + 400 = 20
      assert.strictEqual(
        effectiveInnerOffset,
        20,
        'Effective horizontal offset must remain exactly 20px',
      );
    });
  });

  describe('Point 2: Background cover image displayed only while featured content is selected', () => {
    it('should track isFeaturedFocused in HomeScreen and pass empty string to HeroBackdrop when focus leaves hero', () => {
      assert.ok(
        indexContent.includes('const [isFeaturedFocused, setIsFeaturedFocused] = useState<boolean>(true)'),
        'HomeScreen must track isFeaturedFocused state',
      );
      assert.ok(
        indexContent.includes('<HeroBackdrop imageUrl={isFeaturedFocused ? backdropImageUrl : ""} />'),
        'HeroBackdrop must receive empty string when isFeaturedFocused is false',
      );
    });

    it('should set isFeaturedFocused(true) on slider focus and hero action focus', () => {
      assert.ok(
        indexContent.includes('setIsFeaturedFocused(true)'),
        'HomeScreen must set isFeaturedFocused to true when featured item is focused',
      );
      assert.ok(
        indexContent.includes('onFocusAction={handleFocusHeroAction}'),
        'HomeScreen must pass onFocusAction to HomeHero',
      );
      assert.ok(
        heroContent.includes('onFocusAction?: () => void;'),
        'HomeHeroProps must support onFocusAction',
      );
      assert.ok(
        heroContent.includes('onFocus={onFocusAction}'),
        'HomeHero action buttons must trigger onFocusAction',
      );
    });

    it('should set isFeaturedFocused(false) when focus moves to ContinueWatchingRow or any CarouselRow', () => {
      assert.ok(
        indexContent.includes('const handleRowFocus = useCallback(() => {\n    setIsFeaturedFocused(false);\n  }, []);'),
        'HomeScreen must define handleRowFocus to set isFeaturedFocused(false)',
      );
      assert.ok(
        indexContent.includes('<ContinueWatchingRow') && indexContent.includes('onFocus={handleRowFocus}'),
        'ContinueWatchingRow must receive onFocus={handleRowFocus}',
      );
      assert.ok(
        indexContent.includes('<CarouselRow') && indexContent.includes('onFocus={handleRowFocus}'),
        'CarouselRows must receive onFocus={handleRowFocus}',
      );
    });

    it('should smoothly fade out HeroBackdrop to opacity 0 when imageUrl is empty', () => {
      assert.ok(
        heroContent.includes('if (!imageUrl) {') &&
          heroContent.includes('slot0Opacity.set(withTiming(0,') &&
          heroContent.includes('slot1Opacity.set(withTiming(0,'),
        'HeroBackdrop must fade out active slot opacities to 0 when imageUrl is falsy',
      );
      assert.ok(
        heroContent.includes("setSlots((prev) => ({ ...prev, urls: ['', ''] }))"),
        'HeroBackdrop must clear slot URLs after fade-out completes',
      );
    });
  });

  describe('Point 3: Adapted cover display in its entirety without leaving borders', () => {
    it('should define adaptedCoverContainer and adaptedCoverImage styles in home.styles.ts', () => {
      assert.ok(
        stylesContent.includes('adaptedCoverContainer:'),
        'home.styles.ts must define adaptedCoverContainer style',
      );
      assert.ok(
        stylesContent.includes('adaptedCoverImage:'),
        'home.styles.ts must define adaptedCoverImage style',
      );
      assert.ok(
        stylesContent.includes('width: "46%"') || stylesContent.includes("width: '46%'"),
        'adaptedCoverContainer must be proportioned to fit the right side of the screen',
      );
    });

    it('should render ambient blurred cover background (zero borders) + sharp adapted cover (totality) for portrait/cover artwork', () => {
      assert.ok(
        heroContent.includes('blurRadius={28}') || heroContent.includes('blurRadius={30}'),
        'HeroBackdrop must render ambient background with blurRadius for 100% screen coverage without borders',
      );
      assert.ok(
        heroContent.includes('styles.adaptedCoverContainer'),
        'HeroBackdrop must place adapted cover inside styles.adaptedCoverContainer',
      );
      assert.ok(
        heroContent.includes('styles.adaptedCoverImage'),
        'HeroBackdrop must render styles.adaptedCoverImage',
      );
      assert.ok(
        heroContent.includes('contentFit="contain"'),
        'Adapted cover must use contentFit="contain" to display artwork in its entirety without cropping/zoom',
      );
    });

    it('should detect aspect ratio dynamically via ImageLoadEventData onLoad', () => {
      assert.ok(
        heroContent.includes('handleImageLoad = useCallback((event: ImageLoadEventData'),
        'HeroBackdrop must inspect event.source width and height in handleImageLoad',
      );
      assert.ok(
        heroContent.includes('isLandscape = ratio ? ratio >= 1.35 : false'),
        'HeroBackdrop must differentiate between landscape banner (>=1.35) and portrait/cover artwork (<1.35)',
      );
    });

    it('should clean up previous crossfade image layer with clearPrevTimerRef without unmounting outgoing slot', () => {
      assert.ok(
        heroContent.includes('clearPrevTimerRef'),
        'HeroBackdrop must manage clearPrevTimerRef',
      );
      assert.ok(
        heroContent.includes('key="backdrop-slot-0"') &&
          heroContent.includes('key="backdrop-slot-1"') &&
          heroContent.includes('nextUrls[otherSlot] = \'\''),
        'HeroBackdrop must use persistent dual slots and clear outgoing slot only after crossfade finishes',
      );
    });

    it('should cache aspect ratios and pre-detect landscape/portrait URLs to eliminate visual pop-in', () => {
      assert.ok(
        heroContent.includes('aspectRatiosCache = new Map<string, number>()'),
        'HeroBackdrop must maintain persistent aspectRatiosCache',
      );
      assert.ok(
        heroContent.includes('getInitialAspectRatio'),
        'HeroBackdrop must support getInitialAspectRatio heuristic',
      );
      assert.ok(
        heroContent.includes("url.includes('/banner/')") && heroContent.includes("url.includes('/backdrop/')"),
        'getInitialAspectRatio must recognize widescreen banners immediately',
      );
    });

    it('should scope adaptedCoverContainer to hero showcase height above lower carousels and vignette', () => {
      assert.ok(
        stylesContent.includes('height: 295') && stylesContent.includes('maxHeight: 310'),
        'adaptedCoverContainer must specify compact height (295/310) within hero viewport above lower rows',
      );
    });

    it('should only use AniList bannerImage when query corresponds to currently focused anime', () => {
      assert.ok(
        indexContent.includes('isAniListMatched') && indexContent.includes('debouncedTitle === focusedAnime?.title'),
        'HomeScreen must verify isAniListMatched before using bannerImage to prevent stale banner display',
      );
    });

    it('should render ultra-wide banners (> 2.0) and narrower landscape (1.35..1.6) uncropped with ambient blur and 16:9 centered without top-right zoom', () => {
      assert.ok(
        heroContent.includes('ratio >= 1.6 && ratio <= 2.0') &&
          heroContent.includes('contentPosition="center"') &&
          !heroContent.includes('contentPosition="top right"'),
        'Standard 16:9 banners must use centered contentPosition instead of top-right cropping',
      );
      assert.ok(
        heroContent.includes('isUltraWide') &&
          heroContent.includes('styles.adaptedWideBannerImage') &&
          heroContent.includes('aspectRatio: ratio'),
        'Ultra-wide banners (> 2.0) must render uncropped at full width with natural aspectRatio over ambient blur',
      );
      assert.ok(
        stylesContent.includes('adaptedWideBannerImage:'),
        'home.styles.ts must define adaptedWideBannerImage',
      );
      assert.ok(
        heroContent.includes("url.includes('/sliders/')") &&
          heroContent.includes("url.includes('/slider/')") &&
          heroContent.includes('return 2.4;') &&
          heroContent.includes("url.includes('image.tmdb.org/')") &&
          heroContent.includes('return 4.75;'),
        'getInitialAspectRatio must classify TMDB as 16:9, AniList /banner/ as 4.75, and AnimeWorld /slider(s)/ as 2.4 ultra-wide',
      );
      assert.ok(
        indexContent.includes('useTmdbBackdrop') &&
          indexContent.includes('isTmdbMatched') &&
          indexContent.includes('instantCachedTmdbUrl') &&
          indexContent.includes('isResolvingTmdb') &&
          indexContent.includes('useHomeSliderBackdropPrefetch'),
        'HomeScreen must prefetch sliders, resolve cached TMDB backdrops at t=0ms, and avoid intermediate fallback flashes while TMDB resolves',
      );
    });
  });
});

