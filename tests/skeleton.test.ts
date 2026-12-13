import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Skeleton Animations & Leanback Performance Suite', () => {
  const rootDir = process.cwd();
  const skeletonComponentPath = path.resolve(rootDir, 'src/components/skeleton.tsx');
  const componentsIndexPath = path.resolve(rootDir, 'src/components/index.ts');
  const detailSkeletonPath = path.resolve(
    rootDir,
    'src/screens/detail/components/DetailScreenSkeleton.tsx'
  );
  const detailEpisodesSkeletonPath = path.resolve(
    rootDir,
    'src/screens/detail/components/DetailEpisodesSkeleton.tsx'
  );
  const searchSkeletonPath = path.resolve(
    rootDir,
    'src/screens/search/components/SearchResultsSkeleton.tsx'
  );
  const homeSkeletonPath = path.resolve(
    rootDir,
    'src/screens/home/components/HomeSkeleton.tsx'
  );
  const detailStylesPath = path.resolve(rootDir, 'src/screens/detail/detail.styles.ts');
  const searchStylesPath = path.resolve(rootDir, 'src/screens/search/search.styles.ts');
  const homeStylesPath = path.resolve(rootDir, 'src/screens/home/home.styles.ts');

  describe('1. Core Skeleton Primitives & Low-End TV Optimization (src/components/skeleton.tsx)', () => {
    it('should export SkeletonProvider, useSkeletonPulse, SkeletonBox, SkeletonText, and SkeletonCard from src/components', () => {
      assert.ok(fs.existsSync(skeletonComponentPath), 'skeleton.tsx must exist');
      const content = fs.readFileSync(skeletonComponentPath, 'utf8');
      const indexContent = fs.readFileSync(componentsIndexPath, 'utf8');

      assert.ok(content.includes('export const SkeletonProvider'), 'SkeletonProvider must be exported');
      assert.ok(content.includes('export const useSkeletonPulse'), 'useSkeletonPulse must be exported');
      assert.ok(content.includes('export const SkeletonBox'), 'SkeletonBox must be exported');
      assert.ok(content.includes('export const SkeletonText'), 'SkeletonText must be exported');
      assert.ok(content.includes('export const SkeletonCard'), 'SkeletonCard must be exported');

      assert.ok(
        indexContent.includes("export * from './skeleton'"),
        'src/components/index.ts must re-export skeleton module'
      );
    });

    it('should animate strictly opacity with UI-thread worklets without GPU fill-rate sweeps', () => {
      const content = fs.readFileSync(skeletonComponentPath, 'utf8');

      // Verify no LinearGradient sweeps or SVG animations
      assert.ok(
        !content.includes('expo-linear-gradient') && !content.includes('LinearGradient'),
        'Must NOT use LinearGradient sweeps that saturate GPU fill-rate on low-end TV chipsets'
      );
      assert.ok(
        !content.includes('react-native-svg'),
        'Must NOT use moving SVG animations'
      );

      // Verify opacity animation on UI thread
      assert.ok(
        content.includes('withRepeat') && content.includes('withTiming'),
        'Must use withRepeat and withTiming'
      );
      assert.ok(
        content.includes('opacity: isReducedMotion ? 0.5 : pulseAnim.value'),
        'Must animate solely opacity via RenderThread hardware compositing'
      );
    });

    it('should coordinate animation through a single synchronized shared value to save CPU/GPU cycles', () => {
      const content = fs.readFileSync(skeletonComponentPath, 'utf8');

      assert.ok(
        content.includes('createContext<SkeletonContextValue | null>'),
        'Must provide SkeletonContext to share animation value across items'
      );
      assert.ok(
        content.includes('<SkeletonContext.Provider value={contextValue}>'),
        'SkeletonProvider must provide the single shared pulse value'
      );
      assert.ok(
        content.includes('cancelAnimation(pulseAnim)'),
        'SkeletonProvider must cleanly cancel animation on unmount'
      );
    });

    it('should strictly support useReducedMotion for accessibility and zero-animation fallback', () => {
      const content = fs.readFileSync(skeletonComponentPath, 'utf8');

      assert.ok(
        content.includes('useReducedMotion'),
        'Must import and use useReducedMotion from react-native-reanimated'
      );
      assert.ok(
        content.includes('if (isReducedMotion) {') && content.includes('pulseAnim.value = 0.5'),
        'Must set static opacity 0.5 without looping when reduced motion is requested'
      );
    });

    it('should NOT register as interactive focusable nodes in spatial navigation', () => {
      const content = fs.readFileSync(skeletonComponentPath, 'utf8');

      assert.ok(
        !content.includes('TVFocusable'),
        'Skeletons must NOT use TVFocusable to prevent focus trapping'
      );
      assert.ok(
        !content.includes('react-tv-space-navigation'),
        'Skeletons must NOT register as spatial navigation nodes'
      );
      assert.ok(
        content.includes('pointerEvents="none"'),
        'Skeleton components must specify pointerEvents="none"'
      );
    });
  });

  describe('2. Detail Screen Skeletons (DetailScreenSkeleton & DetailEpisodesSkeleton)', () => {
    it('should export DetailScreenSkeleton and DetailEpisodesSkeleton from detail/components', () => {
      assert.ok(fs.existsSync(detailSkeletonPath), 'DetailScreenSkeleton.tsx must exist');
      assert.ok(fs.existsSync(detailEpisodesSkeletonPath), 'DetailEpisodesSkeleton.tsx must exist');
      const detailIndexComp = fs.readFileSync(
        path.resolve(rootDir, 'src/screens/detail/components/index.ts'),
        'utf8'
      );

      assert.ok(
        detailIndexComp.includes("export * from './DetailEpisodesSkeleton'"),
        'DetailEpisodesSkeleton must be exported from detail/components/index.ts'
      );
      assert.ok(
        detailIndexComp.includes("export * from './DetailScreenSkeleton'"),
        'DetailScreenSkeleton must be exported from detail/components/index.ts'
      );
    });

    it('should match 10-foot split-screen geometry with zero Cumulative Layout Shift', () => {
      const content = fs.readFileSync(detailSkeletonPath, 'utf8');

      // Left panel 40% matching styles.leftPanel
      assert.ok(content.includes('styles.splitLayout'), 'Must use styles.splitLayout');
      assert.ok(content.includes('styles.leftPanel'), 'Must use styles.leftPanel');
      assert.ok(content.includes('styles.posterContainer'), 'Must use styles.posterContainer (108x154)');
      assert.ok(content.includes('styles.rightPanel'), 'Must use styles.rightPanel');
      assert.ok(content.includes('styles.posterActionsColumn'), 'Must render 4 vertical action button placeholders beside poster');
      assert.ok(content.includes('height={34}'), 'Must match 34px column action button height');
      assert.ok(content.includes('styles.infoTableSection') && content.includes('styles.externalLinksRow'), 'Must render info table and external links placeholders');
      assert.ok(content.includes('windowWidth * 0.60 - 88') && content.includes('156 + 10'), 'Must match 60% right panel and 156+10 card target');
    });

    it('should calculate 16:9 episode cards matching DetailEpisodesGrid responsive math', () => {
      const epContent = fs.readFileSync(detailEpisodesSkeletonPath, 'utf8');

      assert.ok(
        epContent.includes('numColumns: number') &&
          epContent.includes('cardWidth: number') &&
          epContent.includes('cardHeight: number'),
        'DetailEpisodesSkeleton must accept exact responsive grid props'
      );
      assert.ok(
        epContent.includes('styles.skeletonEpisodeGrid') &&
          epContent.includes('styles.skeletonEpisodeCard'),
        'Must use centralized styles from detail.styles.ts'
      );
    });

    it('should verify detail/index.tsx displays DetailScreenSkeleton during initial load', () => {
      const indexContent = fs.readFileSync(
        path.resolve(rootDir, 'src/screens/detail/index.tsx'),
        'utf8'
      );

      assert.ok(
        indexContent.includes('if (!detail && (isDetailLoading || isFetching))'),
        'Must check !detail and isDetailLoading/isFetching'
      );
      assert.ok(
        indexContent.includes('<DetailScreenSkeleton initialTitle={initialTitle} />'),
        'Must render DetailScreenSkeleton with initialTitle'
      );
    });
  });

  describe('3. Search Screen Skeleton (SearchResultsSkeleton)', () => {
    it('should export SearchResultsSkeleton from search/components', () => {
      assert.ok(fs.existsSync(searchSkeletonPath), 'SearchResultsSkeleton.tsx must exist');
      const searchIndexComp = fs.readFileSync(
        path.resolve(rootDir, 'src/screens/search/components/index.ts'),
        'utf8'
      );

      assert.ok(
        searchIndexComp.includes("SearchResultsSkeleton"),
        'SearchResultsSkeleton must be exported from search/components/index.ts'
      );
    });

    it('should match responsive numColumns, offset math, and card height math of SearchResultsGrid via getSearchGridLayout', () => {
      const content = fs.readFileSync(searchSkeletonPath, 'utf8');
      const gridContent = fs.readFileSync(
        path.resolve(rootDir, 'src/screens/search/components/SearchResultsGrid.tsx'),
        'utf8'
      );
      const helpersContent = fs.readFileSync(
        path.resolve(rootDir, 'src/screens/search/helpers.ts'),
        'utf8'
      );

      assert.ok(
        content.includes('getSearchGridLayout(windowWidth, theme.spacing.screenHorizontal)') &&
          gridContent.includes('getSearchGridLayout(windowWidth, theme.spacing.screenHorizontal, showPagination)'),
        'SearchResultsSkeleton and SearchResultsGrid must share identical getSearchGridLayout math'
      );
      assert.ok(helpersContent.includes('72 + 340 + 20 + 16'), 'Must align to 480dp grid width on 960dp');
      assert.ok(helpersContent.includes('Math.round(cardWidth * 1.48)'), 'Must use 1.48 poster aspect ratio');
      assert.ok(content.includes('styles.resultsGrid'), 'Must use styles.resultsGrid');
      assert.ok(content.includes('styles.cardWrapper'), 'Must use styles.cardWrapper');
    });

    it('should render SearchResultsSkeleton in search/index.tsx when isInitialLoading is true', () => {
      const indexContent = fs.readFileSync(
        path.resolve(rootDir, 'src/screens/search/index.tsx'),
        'utf8'
      );

      assert.ok(
        indexContent.includes('const isInitialLoading = isLoading && items.length === 0;') &&
          indexContent.includes('{isInitialLoading && <SearchResultsSkeleton rowsCount={2} />}'),
        'SearchScreen must render SearchResultsSkeleton when isInitialLoading is true'
      );
    });
  });

  describe('4. Home Screen Skeleton & Style Tokens Compliance', () => {
    it('should export HomeSkeleton from home/components', () => {
      assert.ok(fs.existsSync(homeSkeletonPath), 'HomeSkeleton.tsx must exist');
      const homeIndexComp = fs.readFileSync(
        path.resolve(rootDir, 'src/screens/home/components/index.ts'),
        'utf8'
      );

      assert.ok(
        homeIndexComp.includes("HomeSkeleton"),
        'HomeSkeleton must be exported from home/components/index.ts'
      );
    });

    it('should define all skeleton styles in respective <screen>.styles.ts using Unistyles tokens', () => {
      const dStyles = fs.readFileSync(detailStylesPath, 'utf8');
      const sStyles = fs.readFileSync(searchStylesPath, 'utf8');
      const hStyles = fs.readFileSync(homeStylesPath, 'utf8');

      // Detail styles
      assert.ok(dStyles.includes('skeletonEpisodeGrid:'), 'detail.styles.ts must define skeletonEpisodeGrid');
      assert.ok(dStyles.includes('skeletonEpisodeCard:'), 'detail.styles.ts must define skeletonEpisodeCard');

      // Search styles
      assert.ok(sStyles.includes('skeletonStatusContainer:'), 'search.styles.ts must define skeletonStatusContainer');

      // Home styles
      assert.ok(hStyles.includes('skeletonHeroContainer:'), 'home.styles.ts must define skeletonHeroContainer');
      assert.ok(hStyles.includes('skeletonCarouselRow:'), 'home.styles.ts must define skeletonCarouselRow');

      // Zero hardcoded hex colors in new skeleton style definitions
      assert.ok(
        !dStyles.includes('skeletonEpisodeCard: {\n    backgroundColor: "#'),
        'Detail skeleton styles must use theme tokens'
      );
      assert.ok(
        !hStyles.includes('skeletonHeroContainer: {\n    backgroundColor: "#'),
        'Home skeleton styles must use theme tokens'
      );
    });
  });

  describe('5. Review & Robustness: Context Reuse, Zero-CLS, and TV Graph Integrity', () => {
    it('should reuse parent SkeletonContext in SkeletonProvider to prevent duplicate UI-thread loops', () => {
      const content = fs.readFileSync(skeletonComponentPath, 'utf8');
      assert.ok(
        content.includes('const parentContext = useContext(SkeletonContext);'),
        'SkeletonProvider must check for parentContext'
      );
      assert.ok(
        content.includes('if (parentContext) {') && content.includes('return <>{children}</>;'),
        'Must reuse parent context and skip duplicate worklets'
      );
    });

    it('should use static fallback in useSkeletonPulse to eliminate native shared value allocations per item', () => {
      const content = fs.readFileSync(skeletonComponentPath, 'utf8');
      assert.ok(
        content.includes('staticFallbackAnim = { value: 0.5 }'),
        'Must define staticFallbackAnim'
      );
      assert.ok(
        !content.includes('const fallbackAnim = useSharedValue(0.5);'),
        'Must NOT allocate useSharedValue on every SkeletonBox render'
      );
    });

    it('should match DetailHeroPanel visual order in DetailScreenSkeleton to prevent CLS', () => {
      const content = fs.readFileSync(detailSkeletonPath, 'utf8');
      const posterRowIdx = content.indexOf('styles.posterRow');
      const posterActionsIdx = content.indexOf('styles.posterActionsColumn');
      const infoTableIdx = content.indexOf('styles.infoTableSection');
      const externalLinksIdx = content.indexOf('styles.externalLinksRow');

      assert.ok(posterRowIdx !== -1, 'posterRow must be present');
      assert.ok(posterActionsIdx > posterRowIdx, 'Column action buttons must appear inside posterRow');
      assert.ok(infoTableIdx > posterActionsIdx, 'Info table skeleton must appear after title/synopsis');
      assert.ok(externalLinksIdx > infoTableIdx, 'External links skeleton must appear at bottom after info table');
    });

    it('should preserve 44px side button placeholders in DetailEpisodesGrid during loading when episodeBatches > 1', () => {
      const gridContent = fs.readFileSync(
        path.resolve(rootDir, 'src/screens/detail/components/DetailEpisodesGrid.tsx'),
        'utf8'
      );
      assert.ok(
        gridContent.includes('episodeBatches.length > 1 ? (') &&
          gridContent.includes('styles.batchSidePlaceholder') &&
          gridContent.includes('<DetailEpisodesSkeleton'),
        'DetailEpisodesGrid must wrap skeleton with batchSidePlaceholder when episodeBatches > 1 to prevent 44px shift'
      );
    });

    it('should use dynamic label prop in DetailEpisodesSkeleton instead of hardcoded string', () => {
      const epContent = fs.readFileSync(detailEpisodesSkeletonPath, 'utf8');
      assert.ok(
        epContent.includes('<Text style={styles.emptyEpisodesSubtitle}>\n            {label}\n          </Text>') ||
          epContent.includes('{label}'),
        'DetailEpisodesSkeleton must render {label}'
      );
    });

    it('should strictly isolate SearchResultsGrid so it is never rendered while isInitialLoading is true', () => {
      const searchIndexContent = fs.readFileSync(
        path.resolve(rootDir, 'src/screens/search/index.tsx'),
        'utf8'
      );
      assert.ok(
        searchIndexContent.includes('const isInitialLoading = isLoading && items.length === 0;') &&
          searchIndexContent.includes('isSearchActive && !isInitialLoading && items.length > 0 ?') &&
          searchIndexContent.includes('<SearchResultsGrid'),
        'SearchResultsGrid must only render when !isInitialLoading to prevent focus theft by stale results'
      );
    });
  });
});
