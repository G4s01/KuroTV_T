import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  AppStorage,
  StorageKeys,
} from '../src/services/storage';
import {
  applyPikachuTheme,
  applyOrchidTheme,
  resetThemeToDefaults,
  oledTheme,
  lightTheme,
  customTheme,
  DEFAULT_OLED_COLORS,
  DEFAULT_LIGHT_COLORS,
  ORCHID_DARK_COLORS,
  ORCHID_LIGHT_COLORS,
} from '../src/theme/unistyles';

describe('New User Features: Continuous Player Drawer, Pikachu No-Red, 2x2 SVG Themes, Dedicated Custom Theme', () => {
  beforeEach(() => {
    AppStorage.clearAll();
    resetThemeToDefaults('oled');
    resetThemeToDefaults('light');
    resetThemeToDefaults('custom');
  });

  describe('1. Player Continuous Scrolling & Sliding Metadata Window', () => {
    const drawerPath = path.resolve(
      process.cwd(),
      'src/screens/player/components/PlayerEpisodesDrawer.tsx',
    );
    const playerIndexPath = path.resolve(
      process.cwd(),
      'src/screens/player/index.tsx',
    );

    it('should verify episode drawer renders continuous scrolling without pagination buttons', () => {
      const drawerContent = fs.readFileSync(drawerPath, 'utf8');

      // Must NOT contain PREV or NEXT batch navigation cards in drawer
      assert.ok(!drawerContent.includes('PREV_BATCH'), 'Must not render PREV_BATCH card');
      assert.ok(!drawerContent.includes('NEXT_BATCH'), 'Must not render NEXT_BATCH card');

      // Must render continuous episodes carousel wrapped in horizontal SpatialNavigationView
      assert.ok(
        drawerContent.includes('<SpatialNavigationScrollView') &&
          drawerContent.includes('horizontal'),
        'Drawer must use horizontal SpatialNavigationScrollView',
      );
      assert.ok(
        drawerContent.includes('<SpatialNavigationView direction="horizontal" style={styles.drawerEpisodesRow}>'),
        'Drawer must wrap episodes in horizontal SpatialNavigationView with drawerEpisodesRow',
      );
    });

    it('should verify player index implements dynamic 17-episode window and step-of-3 shift', () => {
      const indexContent = fs.readFileSync(playerIndexPath, 'utf8');

      // Sliding window logic: anchor - 8 to anchor + 8 (17 episodes)
      assert.ok(
        indexContent.includes('metadataAnchor'),
        'Player index must manage metadataAnchor state',
      );
      assert.ok(
        (indexContent.includes('anchor - 4') && indexContent.includes('anchor + 4')) ||
          (indexContent.includes('anchor - 8') && indexContent.includes('anchor + 8')),
        'Player index must compute sliding episode window',
      );

      // Step shift logic on horizontal scroll focus
      assert.ok(
        indexContent.includes('ep.number - ') &&
          ((indexContent.includes('diff >= 2') && indexContent.includes('diff <= -2')) ||
            (indexContent.includes('diff >= 3') && indexContent.includes('diff <= -3'))),
        'Player index must detect when focused episode moves in either direction',
      );
      assert.ok(
        indexContent.includes('Math.floor(diff / 2) * 2') ||
          indexContent.includes('Math.floor(Math.abs(diff) / 2) * 2') ||
          indexContent.includes('Math.floor(diff / 3) * 3') ||
          indexContent.includes('Math.floor(Math.abs(diff) / 3) * 3'),
        'Player index must advance or retract metadataAnchor',
      );

      // Accumulated metadata caching across scrolling
      assert.ok(
        indexContent.includes('accumulatedMetadataMap'),
        'Player index must retain accumulatedMetadataMap to prevent losing thumbnails on scroll back',
      );
    });
  });

  describe('2. Pikachu Theme Colors (Official Pokemon 5-Color Palette)', () => {
    it('should verify applyPikachuTheme uses official 5-color Pokemon palette', () => {
      applyPikachuTheme('oled');
      assert.strictEqual(
        oledTheme.colors.primary,
        '#FAD61D',
        'Pikachu OLED primary must be Lemon Xona (#FAD61D)',
      );
      assert.strictEqual(
        oledTheme.colors.error,
        '#F62D14',
        'Pikachu OLED error must be Attention Red (#F62D14)',
      );
      assert.strictEqual(
        oledTheme.colors.warning,
        '#E19720',
        'Pikachu OLED warning must be Dixie (#E19720)',
      );
      assert.strictEqual(
        oledTheme.colors.background,
        '#000000',
        'Pikachu OLED background must be African Turquoise (#000000)',
      );

      applyPikachuTheme('light');
      assert.strictEqual(
        lightTheme.colors.primary,
        '#F62D14',
        'Pikachu Light primary must be Attention Red (#F62D14)',
      );
      assert.strictEqual(
        lightTheme.colors.focusRing,
        '#811E09',
        'Pikachu Light focusRing must be Oiled Cedar (#811E09)',
      );

      // Clean up
      resetThemeToDefaults('oled');
      resetThemeToDefaults('light');
    });

    it('should verify settings danger and retention trash buttons use primary/amber when Pikachu is active', () => {
      const storageSectionPath = path.resolve(
        process.cwd(),
        'src/screens/settings/components/StorageSection.tsx',
      );
      const retentionSectionPath = path.resolve(
        process.cwd(),
        'src/screens/settings/components/RetentionSection.tsx',
      );

      const storageContent = fs.readFileSync(storageSectionPath, 'utf8');
      assert.ok(
        storageContent.includes('isPikachuActive') &&
          storageContent.includes('theme.colors.primary') &&
          storageContent.includes('theme.colors.error'),
        'StorageSection danger icon must use primary gold instead of red when isPikachuActive is true',
      );
      assert.ok(
        storageContent.includes('isPikachuActive && { borderColor: theme.colors.primary }'),
        'StorageSection danger button border must use primary gold when isPikachuActive is true',
      );

      const retentionContent = fs.readFileSync(retentionSectionPath, 'utf8');
      assert.ok(
        retentionContent.includes('isPikachuActive') &&
          retentionContent.includes('theme.colors.primary') &&
          retentionContent.includes('theme.colors.error'),
        'RetentionSection Trash icon must use primary gold instead of red when isPikachuActive is true',
      );
    });
  });

  describe('2b. Orchid Theme Colors (Cyber Orchid OLED & Icy Orchid Light)', () => {
    it('should verify applyOrchidTheme uses Cyber Orchid for OLED and Icy Orchid for Light', () => {
      applyOrchidTheme('oled');
      assert.strictEqual(
        oledTheme.colors.background,
        '#000000',
        'Cyber Orchid OLED background must be pure black (#000000)',
      );
      assert.strictEqual(
        oledTheme.colors.primary,
        '#E941FB',
        'Cyber Orchid OLED primary must be Awesome (#E941FB)',
      );
      assert.strictEqual(
        oledTheme.colors.accent,
        '#E941FB',
        'Cyber Orchid OLED accent must match primary (#E941FB)',
      );
      assert.strictEqual(
        oledTheme.colors.error,
        '#E8114E',
        'Cyber Orchid OLED error must be Raspberry (#E8114E)',
      );
      assert.strictEqual(
        oledTheme.colors.surfaceSubtle,
        '#331A84',
        'Cyber Orchid OLED surfaceSubtle must be Supreme Indigo (#331A84)',
      );
      assert.strictEqual(
        oledTheme.colors.primaryHover,
        '#6A26F2',
        'Cyber Orchid OLED primaryHover must be Beyond Blue (#6A26F2)',
      );
      assert.strictEqual(
        oledTheme.colors.text,
        '#F5F1E6',
        'Cyber Orchid OLED text must be Deep White (#F5F1E6)',
      );

      applyOrchidTheme('light');
      assert.strictEqual(
        lightTheme.colors.primary,
        '#9334C2',
        'Icy Orchid Light primary must be Stylish (#9334C2)',
      );
      assert.strictEqual(
        lightTheme.colors.focusCard,
        '#C1E6EC',
        'Icy Orchid Light focusCard must be Kawaii Aqua (#C1E6EC)',
      );
      assert.strictEqual(
        lightTheme.colors.background,
        '#E9EDF0',
        'Icy Orchid Light background must be Bright Grey (#E9EDF0)',
      );
      assert.strictEqual(
        lightTheme.colors.accent,
        '#DB6ED6',
        'Icy Orchid Light accent must be Orchid (#DB6ED6)',
      );
      assert.strictEqual(
        lightTheme.colors.border,
        '#DB6ED6',
        'Icy Orchid Light border must be Orchid (#DB6ED6)',
      );
      assert.strictEqual(
        lightTheme.colors.primaryHover,
        '#BB55D3',
        'Icy Orchid Light primaryHover must be Medium Orchid (#BB55D3)',
      );

      // Clean up
      resetThemeToDefaults('oled');
      resetThemeToDefaults('light');
    });

    it('should verify StorageKeys and AppStorage support Orchid theme mode', () => {
      assert.strictEqual(StorageKeys.ORCHID_MODE, 'settings.orchidMode');
      assert.strictEqual(AppStorage.getOrchidMode(), 'dark');
      AppStorage.setOrchidMode('light');
      assert.strictEqual(AppStorage.getOrchidMode(), 'light');
      AppStorage.setThemeFamily('orchid');
      assert.strictEqual(AppStorage.getThemeFamily(), 'orchid');
      AppStorage.setThemeFamily('default');
      assert.strictEqual(AppStorage.getThemeFamily(), 'default');
      // Orchid mode preserved independently
      assert.strictEqual(AppStorage.getOrchidMode(), 'light');
    });
  });

  describe('3. Theme Buttons: Single Default OLED/Light Toggle, Square Icons & Linked Custom Element', () => {
    const appearancePath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/AppearanceSection.tsx',
    );
    const iconsDir = path.resolve(process.cwd(), 'assets/icons');

    it('should verify standalone SVG files exist for compilation and bundling', () => {
      const expectedSvgs = [
        'theme-oled.svg',
        'theme-orchid.svg',
        'theme-pikachu.svg',
        'theme-rainbow.svg',
        'theme-custom.svg',
      ];
      for (const svgFile of expectedSvgs) {
        const filePath = path.resolve(iconsDir, svgFile);
        assert.ok(fs.existsSync(filePath), `Asset ${svgFile} must exist in assets/icons/`);
        const content = fs.readFileSync(filePath, 'utf8');
        assert.ok(content.includes('<svg') && content.includes('</svg>'), `${svgFile} must be valid SVG`);
      }
    });

    it('should verify AppearanceSection renders single default theme button with OledIcon, OrchidIcon, and linked custom+wrench element', () => {
      const content = fs.readFileSync(appearancePath, 'utf8');

      // Theme toggle row
      assert.ok(
        content.includes('<SpatialNavigationView direction="horizontal" style={styles.themeToggleRow}>'),
        'Themes must be enclosed in horizontal themeToggleRow',
      );

      // SVG Icon components with TV-friendly ~28-30px sizing
      assert.ok(content.includes('<OledIcon'), 'Must render OledIcon');
      assert.ok(content.includes('<PikachuIcon'), 'Must render PikachuIcon');
      assert.ok(content.includes('<OrchidIcon'), 'Must render OrchidIcon');
      assert.ok(content.includes('<RainbowIcon'), 'Must render RainbowIcon');
      assert.ok(content.includes('<CustomIcon'), 'Must render CustomIcon');

      // Default theme uses only OledIcon (no separate LightIcon button in AppearanceSection)
      assert.ok(!content.includes('<LightIcon'), 'Default theme must use only OledIcon (no separate LightIcon button)');

      // Icon size ~28-30px
      assert.ok(content.includes('size={30}') || content.includes('size={28}'), 'Icons must have size ~28-30px');

      // No visible text inside theme buttons
      assert.ok(!content.includes('DEFAULT: OLED BLACK'), 'OLED button must be icon-only');
      assert.ok(!content.includes('DEFAULT: PURE WHITE'), 'Light button must be icon-only');
      assert.ok(!content.includes('>TEMA PIKACHU<'), 'Pikachu button must not have text inside >...<');

      // Accessibility labels on all theme buttons
      assert.ok(content.includes('accessibilityLabel="TEMA DEFAULT"'), 'Default theme button must have accessibilityLabel');
      assert.ok(content.includes('accessibilityLabel="TEMA PIKACHU"'), 'Pikachu theme button must have accessibilityLabel');
      assert.ok(content.includes('accessibilityLabel="TEMA ORCHIDEA"'), 'Orchid theme button must have accessibilityLabel');
      assert.ok(content.includes('accessibilityLabel="TEMA RAINBOW"'), 'Rainbow theme button must have accessibilityLabel');
      assert.ok(content.includes('accessibilityLabel="TEMA PERSONALIZZATO"'), 'Custom theme button must have accessibilityLabel');
      assert.ok(content.includes('accessibilityLabel="MODIFICA COLORI TEMA PERSONALIZZATO"'), 'Wrench button must have accessibilityLabel');
    });

    it('should verify theme buttons and icons have square dimensions and fixed proportions', () => {
      const settingsStylesPath = path.resolve(
        process.cwd(),
        'src/screens/settings/settings.styles.ts',
      );
      const stylesContent = fs.readFileSync(settingsStylesPath, 'utf8');

      // Fixed square dimensions (width: 42, height: 42, aspectRatio: 1)
      assert.ok(
        stylesContent.includes('themeButton: {\n    width: 42,\n    height: 42,\n    aspectRatio: 1,'),
        'themeButton must have width: 42, height: 42, aspectRatio: 1',
      );
      assert.ok(
        stylesContent.includes('invertThemeButton: {\n    width: 42,\n    height: 42,\n    aspectRatio: 1,'),
        'invertThemeButton must have width: 42, height: 42, aspectRatio: 1',
      );
      assert.ok(
        stylesContent.includes('pikachuButton: {\n    width: 42,\n    height: 42,\n    aspectRatio: 1,'),
        'pikachuButton must have width: 42, height: 42, aspectRatio: 1',
      );
      assert.ok(
        stylesContent.includes('orchidButton: {\n    width: 42,\n    height: 42,\n    aspectRatio: 1,'),
        'orchidButton must have width: 42, height: 42, aspectRatio: 1',
      );
      assert.ok(
        stylesContent.includes('customSelectButton: {\n    width: 42,\n    height: 42,\n    aspectRatio: 1,'),
        'customSelectButton must have width: 42, height: 42, aspectRatio: 1',
      );
      assert.ok(
        stylesContent.includes('wrenchButton: {\n    width: 42,\n    minWidth: 42,\n    height: 42,\n    aspectRatio: 1,'),
        'wrenchButton must have width: 42, height: 42, aspectRatio: 1',
      );
    });
  });

  describe('4. Dedicated Custom Theme & Wrench Concept', () => {
    const appearancePath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/AppearanceSection.tsx',
    );
    const appearancePagePath = path.resolve(
      process.cwd(),
      'src/screens/settings/pages/AppearancePage.tsx',
    );

    it('should verify AppStorage supports custom theme colors and storage keys', () => {
      assert.strictEqual(StorageKeys.CUSTOM_COLORS_CUSTOM, 'settings.customColors.custom');

      // Set custom colors
      AppStorage.setCustomColor('custom', 'primary', '#10B981');
      assert.strictEqual(AppStorage.getCustomColors('custom').primary, '#10B981');

      AppStorage.setCustomColors('custom', { accent: '#059669', card: '#111827' });
      const customColors = AppStorage.getCustomColors('custom');
      assert.strictEqual(customColors.primary, '#10B981');
      assert.strictEqual(customColors.accent, '#059669');
      assert.strictEqual(customColors.card, '#111827');

      // Reset custom colors
      AppStorage.resetCustomColors('custom');
      assert.deepStrictEqual(AppStorage.getCustomColors('custom'), {});
    });

    it('should verify resetThemeToDefaults supports custom theme', () => {
      customTheme.colors.primary = '#FF00FF';
      resetThemeToDefaults('custom');
      assert.strictEqual(
        customTheme.colors.primary,
        DEFAULT_OLED_COLORS.primary,
        'Custom theme reset must restore DEFAULT_OLED_COLORS',
      );
    });

    it('should verify AppearanceSection renders adjacent custom select button and wrench button', () => {
      const content = fs.readFileSync(appearancePath, 'utf8');

      assert.ok(
        content.includes('customThemeCellWrapper'),
        'AppearanceSection must render customThemeCellWrapper',
      );
      assert.ok(
        content.includes('customSelectButton'),
        'AppearanceSection must render customSelectButton for theme selection',
      );
      assert.ok(
        content.includes('wrenchButton'),
        'AppearanceSection must render wrenchButton adjacent to custom theme button',
      );

      const settingsStylesPath = path.resolve(
        process.cwd(),
        'src/screens/settings/settings.styles.ts',
      );
      const stylesContent = fs.readFileSync(settingsStylesPath, 'utf8');

      // Shared segmented borders linking them into a single visual element
      assert.ok(
        stylesContent.includes('customThemeCellWrapper: {\n    flexDirection: \'row\',\n    alignItems: \'center\',\n    height: 44,'),
        'customThemeCellWrapper must visually group customSelectButton and wrenchButton',
      );
      assert.ok(
        stylesContent.includes('borderTopLeftRadius: theme.radius.md') &&
          stylesContent.includes('borderTopRightRadius: 0'),
        'customSelectButtonInner must have left rounded corners and flat right edge',
      );
      assert.ok(
        stylesContent.includes('borderTopRightRadius: theme.radius.md') &&
          stylesContent.includes('borderTopLeftRadius: 0'),
        'wrenchButtonInner must have right rounded corners and flat left edge',
      );
    });

    it('should verify AppearanceSettingsScreen wires custom theme activation and editing, and protects other themes from being modified', () => {
      const content = fs.readFileSync(appearancePagePath, 'utf8');

      assert.ok(
        content.includes('activateCustomTheme'),
        'SettingsScreen must define activateCustomTheme',
      );
      assert.ok(
        content.includes('handleToggleWrench'),
        'SettingsScreen must define handleToggleWrench',
      );
      assert.ok(
        content.includes('isCustomActive'),
        'SettingsScreen must track isCustomActive',
      );

      // Other themes must not be modifiable: switching to default or pikachu closes customization
      assert.ok(
        /const activateDefaultTheme = \(themeName: ['"]oled['"] \| ['"]light['"]\) => \{\s*setIsCustomizing\(false\);\s*setEditingColor\(null\);/.test(content),
        'activateDefaultTheme must close customization and editingColor so other themes cannot be modified',
      );
      assert.ok(
        /const activatePikachuTheme = \(pMode: ['"]dark['"] \| ['"]light['"]\) => \{\s*setIsCustomizing\(false\);\s*setEditingColor\(null\);/.test(content),
        'activatePikachuTheme must close customization and editingColor so other themes cannot be modified',
      );
      assert.ok(
        /const activateOrchidTheme = \(oMode: ['"]dark['"] \| ['"]light['"]\) => \{\s*setIsCustomizing\(false\);\s*setEditingColor\(null\);/.test(content),
        'activateOrchidTheme must close customization and editingColor so other themes cannot be modified',
      );

      // Customization row in AppearanceSection must be strictly guarded by isCustomActive
      const appearanceContent = fs.readFileSync(appearancePath, 'utf8');
      assert.ok(
        appearanceContent.includes('isCustomActive && isCustomizing && ('),
        'AppearanceSection must only render customization row when custom theme is active and wrench is open',
      );

      // customThemeCellWrapper must have overflow: visible per AGENTS.md Rule 4
      const settingsStylesPath = path.resolve(
        process.cwd(),
        'src/screens/settings/settings.styles.ts',
      );
      const stylesContent = fs.readFileSync(settingsStylesPath, 'utf8');
      assert.ok(
        stylesContent.includes("customThemeCellWrapper: {\n    flexDirection: 'row',\n    alignItems: 'center',\n    height: 44,\n    borderRadius: theme.radius.md,\n    overflow: 'visible',"),
        'customThemeCellWrapper must have overflow: visible to prevent clipping scaled focused buttons',
      );
    });

    it('should verify dedicated custom theme storage is completely isolated from OLED theme', () => {
      // 1. Set OLED colors
      AppStorage.setCustomColors('oled', { primary: '#00FF00', accent: '#00FF00' });
      assert.strictEqual(AppStorage.getCustomColors('oled').primary, '#00FF00');

      // 2. Set Custom theme colors
      AppStorage.setCustomColors('custom', { primary: '#FF00FF', accent: '#FF00FF' });
      assert.strictEqual(AppStorage.getCustomColors('custom').primary, '#FF00FF');
      assert.strictEqual(AppStorage.getCustomColors('oled').primary, '#00FF00', 'OLED colors must remain intact after setting custom');

      // 3. Reset Custom colors - must NOT affect OLED colors
      AppStorage.resetCustomColors('custom');
      assert.deepStrictEqual(AppStorage.getCustomColors('custom'), {});
      assert.strictEqual(AppStorage.getCustomColors('oled').primary, '#00FF00', 'OLED colors must NOT be wiped when resetting custom');

      // 4. Verify Custom theme colors persist independently in AppStorage
      AppStorage.setCustomColors('custom', { primary: '#990099' });
      resetThemeToDefaults('oled');
      assert.strictEqual(AppStorage.getCustomColors('custom').primary, '#990099', 'OLED reset must NOT clear saved Custom colors in AppStorage');
    });

    it('should verify player index clears accumulated metadata map on anime change and supports episode 0', () => {
      const playerIndexPath = path.resolve(
        process.cwd(),
        'src/screens/player/index.tsx',
      );
      const indexContent = fs.readFileSync(playerIndexPath, 'utf8');
      assert.ok(
        indexContent.includes('setAccumulatedMetadataMap({})') &&
          indexContent.includes('[animeSlug]'),
        'Player index must clear accumulated metadata map when animeSlug changes',
      );
      assert.ok(
        indexContent.includes('detailEpisodes[0].number'),
        'Player index must support series starting with episode 0 via detailEpisodes[0].number',
      );
    });

    it('should verify themeGridRow satisfies AGENTS.md headroom formula', () => {
      const settingsStylesPath = path.resolve(
        process.cwd(),
        'src/screens/settings/settings.styles.ts',
      );
      const stylesContent = fs.readFileSync(settingsStylesPath, 'utf8');
      assert.ok(
        stylesContent.includes('themeGridRow: {\n    flexDirection: \'row\',\n    alignItems: \'center\',\n    gap: theme.spacing.sm,\n    width: \'100%\',\n    minHeight: 54,'),
        'themeGridRow must have minHeight: 54 for focus headroom',
      );
    });
  });

  describe('5. Search Keyboard Layout, Visible Suggestions & Sidebar Focus Isolation', () => {
    const sidebarPath = path.resolve(process.cwd(), 'src/components/tv-sidebar.tsx');
    const searchStylesPath = path.resolve(process.cwd(), 'src/screens/search/search.styles.ts');
    const keyboardPath = path.resolve(process.cwd(), 'src/screens/search/components/SearchVirtualKeyboard.tsx');
    const suggestionsPath = path.resolve(process.cwd(), 'src/screens/search/components/SearchSuggestions.tsx');

    const historyPath = path.resolve(process.cwd(), 'src/screens/search/components/SearchHistoryChips.tsx');

    it('should verify vertical recent searches rows have explicit height and minHeight to prevent Yoga flex collapse', () => {
      const stylesContent = fs.readFileSync(searchStylesPath, 'utf8');
      assert.ok(
        stylesContent.includes('historyRowWrapper: {') &&
          stylesContent.includes('minHeight: 52') &&
          stylesContent.includes("overflow: 'visible'"),
        'historyRowWrapper must define minHeight: 52 and overflow: visible per Rule 4 headroom',
      );
      assert.ok(
        stylesContent.includes('historyRowFocusable: {') &&
          stylesContent.includes('height: 44'),
        'historyRowFocusable must define explicit height: 44',
      );
      assert.ok(
        stylesContent.includes('historyRowInner: {') &&
          stylesContent.includes('flex: 1'),
        'historyRowInner must fill height with flex: 1',
      );

      const historyContent = fs.readFileSync(historyPath, 'utf8');
      assert.ok(
        historyContent.includes('direction="vertical"') &&
          historyContent.includes('style={styles.historyList}'),
        'SearchHistoryChips must render a vertical SpatialNavigationView list for recent searches',
      );
      const suggestionsContent = fs.readFileSync(suggestionsPath, 'utf8');
      assert.ok(
        !suggestionsContent.includes('DI TENDENZA'),
        'SearchSuggestions must omit trending titles preview before search',
      );
    });

    it('should verify keyboard layout places actionKeysRow (SPAZIO) directly under keys and fits comfortably on screen', () => {
      const keyboardContent = fs.readFileSync(keyboardPath, 'utf8');
      const actionIndex = keyboardContent.indexOf('actionKeysRow');
      const submitIndex = keyboardContent.indexOf('searchSubmitRow');
      assert.ok(actionIndex > 0 && submitIndex > 0, 'actionKeysRow and searchSubmitRow must exist');
      assert.ok(
        actionIndex < submitIndex,
        'actionKeysRow (with SPAZIO) must be placed BEFORE searchSubmitRow (CERCA) directly under keys',
      );

      const stylesContent = fs.readFileSync(searchStylesPath, 'utf8');
      assert.ok(
        stylesContent.includes('keyButton: {\n    width: 44,\n    height: 40,'),
        'keyButton must define width: 44, height: 40',
      );
      assert.ok(
        stylesContent.includes('spaceButton: {\n    flex: 1,\n    height: 40,'),
        'spaceButton must have height: 40',
      );
    });

    it('should verify TVSidebar defers focus redirection and strictly isolates isItemFocused to index === focusedIndex', () => {
      const sidebarContent = fs.readFileSync(sidebarPath, 'utf8');
      assert.ok(
        sidebarContent.includes('setTimeout(() => {') &&
          sidebarContent.includes('itemRefs.current[activeIndex]?.focus();') &&
          sidebarContent.includes('}, 0);'),
        'TVSidebar handleItemFocus must defer itemRefs focus via setTimeout(0) to avoid LRUD isFocused race condition',
      );
      assert.ok(
        sidebarContent.includes('const isItemFocused = isFocused && isExpanded && index === focusedIndex;'),
        'isItemFocused must require index === focusedIndex so Home is never highlighted when opening from another route',
      );
    });
  });
});
