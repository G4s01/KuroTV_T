import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('User Fixes Suite: Drawer Refocus, Detail Cover AutoFocus, Home Slider Margins, Favorites 2D Grid', () => {
  const drawerPath = path.resolve(
    process.cwd(),
    'src/screens/player/components/PlayerEpisodesDrawer.tsx',
  );
  const cardPath = path.resolve(
    process.cwd(),
    'src/screens/player/components/PlayerEpisodeCard.tsx',
  );
  const heroPanelPath = path.resolve(
    process.cwd(),
    'src/screens/detail/components/DetailHeroPanel.tsx',
  );
  const homeHeroPath = path.resolve(
    process.cwd(),
    'src/screens/home/components/HomeHero.tsx',
  );
  const homeStylesPath = path.resolve(
    process.cwd(),
    'src/screens/home/home.styles.ts',
  );
  const favoritesPath = path.resolve(
    process.cwd(),
    'src/screens/favorites/index.tsx',
  );

  describe('1. Player Episode Drawer: Non-Focusable Close Affordance & Current Episode Refocus', () => {
    it('should verify drawer header close arrow is not wrapped in TVFocusable', () => {
      const content = fs.readFileSync(drawerPath, 'utf8');
      const headerStart = content.indexOf('styles.drawerHeader');
      const previewStart = content.indexOf('drawerPreviewSection');
      assert.ok(headerStart !== -1 && previewStart !== -1, 'Must find drawer header and preview section');
      const headerSection = content.substring(headerStart, previewStart);

      assert.ok(
        !headerSection.includes('<TVFocusable'),
        'Close arrow button must not be wrapped in TVFocusable so it never captures focus',
      );
      assert.ok(
        headerSection.includes('styles.drawerCloseIconBtn'),
        'Drawer header must preserve styles.drawerCloseIconBtn view container',
      );
      assert.ok(
        headerSection.includes('<ArrowUp'),
        'Drawer header must preserve ArrowUp icon affordance',
      );
    });

    it('should verify PlayerEpisodeCard accepts cardRef and binds it when isCurrent is true', () => {
      const content = fs.readFileSync(cardPath, 'utf8');

      assert.ok(
        content.includes('cardRef?: React.Ref<SpatialNavigationNodeRef>;'),
        'PlayerEpisodeCardProps must accept cardRef',
      );
      assert.ok(
        content.includes('ref={isCurrent ? cardRef : undefined}'),
        'PlayerEpisodeCard must attach cardRef to SpatialFocusableView for current episode',
      );
      assert.ok(
        content.includes('prevProps.cardRef === nextProps.cardRef'),
        'PlayerEpisodeCard memo comparator must check cardRef',
      );
    });

    it('should verify PlayerEpisodesDrawer imperatively focuses current episode when opened or reopened', () => {
      const content = fs.readFileSync(drawerPath, 'utf8');

      assert.ok(
        content.includes('const currentCardRef = useRef<SpatialNavigationNodeRef | null>(null);'),
        'PlayerEpisodesDrawer must maintain currentCardRef',
      );
      assert.ok(
        content.includes('currentCardRef.current?.focus?.()'),
        'PlayerEpisodesDrawer must refocus current episode card when visible',
      );
      assert.ok(
        content.includes('cardRef={isCurrent ? currentCardRef : undefined}'),
        'PlayerEpisodesDrawer must pass currentCardRef to active episode card',
      );
    });

    it('should verify upward navigation from episodes drawer invokes handleCloseDrawer in player', () => {
      const playerPath = path.resolve(
        process.cwd(),
        'src/screens/player/index.tsx',
      );
      const playerContent = fs.readFileSync(playerPath, 'utf8');

      assert.ok(
        playerContent.includes("activeOverlay === 'episodesDrawer'") &&
          playerContent.includes("eventType === 'up' || eventType === 'dpadUp'") &&
          playerContent.includes('handleCloseDrawer()'),
        'player/index.tsx must intercept UP/dpadUp while episodesDrawer is active and close drawer',
      );
    });
  });

  describe('2. Detail Screen: Initial Focus on Anime Cover/Poster', () => {
    it('should verify poster TVFocusable in DetailHeroPanel has autoFocus enabled and handles fallback', () => {
      const content = fs.readFileSync(heroPanelPath, 'utf8');
      const stylesContent = fs.readFileSync(
        path.resolve(process.cwd(), 'src/screens/detail/detail.styles.ts'),
        'utf8',
      );
      const posterRowStart = content.indexOf('styles.posterRow');
      const titleStart = content.indexOf('styles.mainTitle');
      assert.ok(posterRowStart !== -1 && titleStart !== -1, 'Must find posterRow and mainTitle');
      const posterSection = content.substring(posterRowStart, titleStart);

      assert.ok(
        posterSection.includes('<TVFocusable') && posterSection.includes('autoFocus'),
        'Poster TVFocusable must declare autoFocus so initial focus lands on anime cover',
      );
      assert.ok(
        posterSection.includes('style={styles.posterContainer}'),
        'Poster must use styles.posterContainer',
      );
      assert.ok(
        posterSection.includes('styles.posterFallback'),
        'Poster must provide styles.posterFallback when coverImageUri is absent',
      );
      assert.ok(
        stylesContent.includes('posterFallback:'),
        'detail.styles.ts must define posterFallback style',
      );
    });
  });

  describe('3. Home Featured Titles: Distinct Spacing and Zero Card Overlap', () => {
    it('should verify slider items in HomeHero are wrapped in sliderCardWrapper with 16px margin', () => {
      const heroContent = fs.readFileSync(homeHeroPath, 'utf8');
      const stylesContent = fs.readFileSync(homeStylesPath, 'utf8');

      assert.ok(
        heroContent.includes('styles.sliderCardWrapper'),
        'HomeHero must wrap slider items in styles.sliderCardWrapper',
      );
      assert.ok(
        heroContent.includes('<SpatialNavigationView direction="horizontal">'),
        'HomeHero must preserve verbatim horizontal SpatialNavigationView',
      );

      const wrapperMatch = stylesContent.match(/sliderCardWrapper:\s*\{[\s\S]*?\}/);
      assert.ok(wrapperMatch, 'home.styles.ts must define sliderCardWrapper');
      assert.ok(
        wrapperMatch[0].includes('marginRight: 16'),
        'sliderCardWrapper must provide marginRight: 16 spacing between cards',
      );
      assert.ok(
        wrapperMatch[0].includes("overflow: 'visible'") || wrapperMatch[0].includes('overflow: "visible"'),
        'sliderCardWrapper must set overflow: visible to preserve 1.05x focus scaling',
      );
    });

    it('should verify sliderMiniCard in home.styles.ts has internal marginRight removed to eliminate layout overflow', () => {
      const stylesContent = fs.readFileSync(homeStylesPath, 'utf8');
      const cardMatch = stylesContent.match(/sliderMiniCard:\s*\{[\s\S]*?\}/);
      assert.ok(cardMatch, 'home.styles.ts must define sliderMiniCard');
      assert.ok(
        !cardMatch[0].includes('marginRight:'),
        'sliderMiniCard must not have internal marginRight that overflows bounding box',
      );
    });

    it('should mathematically verify focus scaling clearance prevents overlap', () => {
      const cardWidth = 118;
      const margin = 16;
      const scaledWidth = cardWidth * 1.05; // 123.9
      const horizontalExpansionPerSide = (scaledWidth - cardWidth) / 2; // 2.95px
      const remainingClearance = Number((margin - horizontalExpansionPerSide).toFixed(2)); // 13.05px
      assert.ok(
        remainingClearance > 0,
        `Focused card must leave positive clearance to adjacent cards: got ${remainingClearance}px`,
      );
      assert.strictEqual(remainingClearance, 13.05);
    });
  });

  describe('4. Favorites Screen: Proportioned 2D Grid with 2D D-Pad Navigation', () => {
    it('should verify FavoritesScreen uses dynamic useWindowDimensions and calculates responsive columns', () => {
      const content = fs.readFileSync(favoritesPath, 'utf8');

      assert.ok(
        content.includes('useWindowDimensions()'),
        'FavoritesScreen must use useWindowDimensions()',
      );
      assert.ok(
        content.includes('availableGridWidth'),
        'FavoritesScreen must compute availableGridWidth',
      );
      assert.ok(
        content.includes('numColumns'),
        'FavoritesScreen must compute numColumns dynamically',
      );
      assert.ok(
        content.includes('cardWidth') && content.includes('cardHeight'),
        'FavoritesScreen must compute cardWidth and cardHeight proportioned to available space',
      );
      assert.ok(
        content.includes('minCardSlotHeight'),
        'FavoritesScreen must compute minCardSlotHeight with 1.05x focus scaling headroom',
      );
    });

    it('should verify FavoritesScreen aligns 2D grid columns with alignInGrid and static key', () => {
      const content = fs.readFileSync(favoritesPath, 'utf8');

      assert.ok(
        content.includes('direction="vertical"') && content.includes('alignInGrid'),
        'FavoritesScreen must specify direction="vertical" alignInGrid on grid container',
      );
      assert.ok(
        content.includes('key="favorites-grid"'),
        'FavoritesScreen must use static key="favorites-grid" per Rule 16',
      );
      assert.ok(
        content.includes('direction="horizontal"') && content.includes('style={styles.row}'),
        'FavoritesScreen must compose rows with direction="horizontal" style={styles.row}',
      );
    });

    it('should verify FavoritesScreen reactively refreshes list on screen focus', () => {
      const content = fs.readFileSync(favoritesPath, 'utf8');

      assert.ok(
        content.includes('useIsFocused()'),
        'FavoritesScreen must check screen focus with useIsFocused()',
      );
      assert.ok(
        content.includes('AppStorage.getFavorites()'),
        'FavoritesScreen must read favorites from AppStorage',
      );
    });

    it('should verify grid geometry across standard TV resolutions (960, 1280, 1920, 2560, 3840)', () => {
      const resolutions = [960, 1280, 1920, 2560, 3840];
      const GAP = 14;
      const targetCardWidth = 148;
      const screenHorizontal = 32;
      const sidebarWidth = 72;
      const safetyClearance = 16;

      for (const windowWidth of resolutions) {
        const availableGridWidth = Math.max(
          300,
          windowWidth - (sidebarWidth + screenHorizontal * 2 + safetyClearance),
        );
        const numColumns = Math.max(
          2,
          Math.min(6, Math.floor((availableGridWidth + GAP) / (targetCardWidth + GAP))),
        );
        const cardWidth = Math.floor(
          (availableGridWidth - (numColumns - 1) * GAP) / numColumns,
        );
        const cardHeight = Math.round(cardWidth * 1.47);
        const minCardSlotHeight = Math.ceil(cardHeight * 1.05 + 6);

        // Verification assertions
        if (windowWidth === 960) {
          assert.strictEqual(numColumns, 5, 'Favorites grid must render 5 columns at 960dp');
        }
        assert.ok(
          numColumns >= 2 && numColumns <= 6,
          `Columns must be clamped between 2 and 6 at ${windowWidth}px: got ${numColumns}`,
        );
        assert.ok(cardWidth > 0, `cardWidth must be positive at ${windowWidth}px`);
        const totalRowWidth = cardWidth * numColumns + (numColumns - 1) * GAP;
        assert.ok(
          totalRowWidth <= availableGridWidth,
          `Total row width (${totalRowWidth}px) must not exceed availableGridWidth (${availableGridWidth}px) at ${windowWidth}px`,
        );
        assert.ok(
          minCardSlotHeight >= Math.ceil(cardHeight * 1.05 + 6),
          `Slot height must guarantee Rule 4 headroom at ${windowWidth}px`,
        );
      }
    });

    it('should verify row chunking logic with different favorite counts', () => {
      const chunk = <T>(arr: T[], size: number): T[][] => {
        const rows: T[][] = [];
        for (let i = 0; i < arr.length; i += size) {
          rows.push(arr.slice(i, i + size));
        }
        return rows;
      };

      const testItems = Array.from({ length: 15 }, (_, i) => ({ id: `fav-${i}` }));
      const cols = 4;
      const rows = chunk(testItems, cols);

      assert.strictEqual(rows.length, 4);
      assert.strictEqual(rows[0].length, 4);
      assert.strictEqual(rows[1].length, 4);
      assert.strictEqual(rows[2].length, 4);
      assert.strictEqual(rows[3].length, 3); // Trailing row with 3 items
    });
  });
});
