import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  FONT_MONO,
  hexToRgba,
  getContrastTextColor,
  oledTheme,
  lightTheme,
  customTheme,
  applyCustomColors,
  applyThemeColors,
  resetThemeToDefaults,
  applyPikachuTheme,
  applyOrchidTheme,
  applyRainbowTheme,
  DEFAULT_OLED_COLORS,
  DEFAULT_LIGHT_COLORS,
  PIKACHU_DARK_COLORS,
  PIKACHU_LIGHT_COLORS,
  ORCHID_DARK_COLORS,
  ORCHID_LIGHT_COLORS,
  RAINBOW_DARK_COLORS,
  RAINBOW_LIGHT_COLORS,
  MATERIAL_YOU_PALETTES,
} from '../src/theme';
import { Lrud } from '@bam.tech/lrud';

const readSettingsContent = () => {
  const dir = path.resolve(process.cwd(), 'src/screens/settings');
  const files = [
    'index.tsx',
    'settings.styles.ts',
    'pages/AppearancePage.tsx',
    'pages/PlaybackPage.tsx',
    'pages/SyncPage.tsx',
    'pages/MalPage.tsx',
    'pages/SourcePage.tsx',
    'pages/HistoryPage.tsx',
    'pages/AboutPage.tsx',
    'components/SettingsHeader.tsx',
    'components/SettingsCategoryRow.tsx',
    'components/SettingsSubPageShell.tsx',
    'components/AppearanceSection.tsx',
    'components/MirrorSection.tsx',
    'components/RetentionSection.tsx',
    'components/StorageSection.tsx',
    'components/UpdaterSection.tsx',
  ];
  return files
    .filter((f) => fs.existsSync(path.resolve(dir, f)))
    .map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8'))
    .join('\n');
};

const readHomeContent = () => {
  const dir = path.resolve(process.cwd(), 'src/screens/home');
  const files = [
    'index.tsx',
    'home.styles.ts',
    'components/HomeHero.tsx',
    'components/HomeCarouselRow.tsx',
    'components/HomeContinueWatchingRow.tsx',
  ];
  return files.map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8')).join('\n');
};

describe('Theme System & Appearance Personalization', () => {
  it('should have uppercase textTransform defined on all typography variants', () => {
    const typographyVariants = ['hero', 'title', 'subtitle', 'body', 'caption'] as const;
    for (const variant of typographyVariants) {
      assert.strictEqual(
        oledTheme.typography[variant].textTransform,
        'uppercase',
        `oledTheme.typography.${variant} must have textTransform: 'uppercase'`,
      );
      assert.strictEqual(
        lightTheme.typography[variant].textTransform,
        'uppercase',
        `lightTheme.typography.${variant} must have textTransform: 'uppercase'`,
      );
      assert.strictEqual(
        customTheme.typography[variant].textTransform,
        'uppercase',
        `customTheme.typography.${variant} must have textTransform: 'uppercase'`,
      );
    }
  });

  it('should initialize customTheme with oledTheme colors by default', () => {
    assert.strictEqual(customTheme.name, 'custom');
    assert.strictEqual(customTheme.colors.background, oledTheme.colors.background);
    assert.strictEqual(customTheme.colors.primary, oledTheme.colors.primary);
    assert.strictEqual(customTheme.colors.focusRing, oledTheme.colors.focusRing);
  });

  it('should apply partial custom colors via applyCustomColors()', () => {
    applyCustomColors({
      primary: '#3B82F6',
      accent: '#10B981',
      background: '#050505',
    });

    assert.strictEqual(customTheme.colors.primary, '#3B82F6');
    assert.strictEqual(customTheme.colors.accent, '#10B981');
    assert.strictEqual(customTheme.colors.background, '#050505');
    // Non-overridden colors should remain intact
    assert.strictEqual(customTheme.colors.error, oledTheme.colors.error);
  });

  it('should apply and reset theme colors via applyThemeColors() and resetThemeToDefaults()', () => {
    // 1. Modify OLED colors
    applyThemeColors('oled', {
      primary: '#10B981',
      accent: '#10B981',
    });
    assert.strictEqual(oledTheme.colors.primary, '#10B981');
    assert.strictEqual(oledTheme.colors.accent, '#10B981');

    // Reset OLED
    resetThemeToDefaults('oled');
    assert.strictEqual(oledTheme.colors.primary, DEFAULT_OLED_COLORS.primary);
    assert.strictEqual(oledTheme.colors.accent, DEFAULT_OLED_COLORS.accent);

    // 2. Modify Light colors
    applyThemeColors('light', {
      primary: '#3B82F6',
      accent: '#3B82F6',
    });
    assert.strictEqual(lightTheme.colors.primary, '#3B82F6');

    // Reset Light
    resetThemeToDefaults('light');
    assert.strictEqual(lightTheme.colors.primary, DEFAULT_LIGHT_COLORS.primary);
  });

  it('should verify TVFocusable uses crisp dark shadow depth and no blurry white glow halo', () => {
    const focusablePath = path.resolve(process.cwd(), 'src/components/tv-focusable.tsx');
    assert.ok(fs.existsSync(focusablePath), 'tv-focusable.tsx must exist');
    const content = fs.readFileSync(focusablePath, 'utf8');

    // Must not have shadowColor: theme.colors.focusRing or fuzzy large shadow
    assert.ok(
      !content.includes('shadowColor: theme.colors.focusRing'),
      'tv-focusable.tsx must NOT use focusRing as shadowColor to prevent blurry white halo',
    );
    assert.ok(
      content.includes("shadowColor: '#000000'"),
      'tv-focusable.tsx must use #000000 for crisp, elegant drop-shadow depth',
    );
  });

  it('should verify ColorCustomizerModal isolates navigation in SpatialNavigationRoot and provides autoFocus', () => {
    const modalPath = path.resolve(process.cwd(), 'src/screens/settings/color-customizer-modal.tsx');
    assert.ok(fs.existsSync(modalPath), 'color-customizer-modal.tsx must exist');
    const content = fs.readFileSync(modalPath, 'utf8');

    // Must wrap in SpatialNavigationRoot to trap TV focus inside the modal
    assert.ok(
      content.includes('<SpatialNavigationRoot isActive={visible}>'),
      'ColorCustomizerModal must wrap modal contents in SpatialNavigationRoot isActive={visible}',
    );

    // Must have autoFocus on preset swatches and fallback to first swatch
    assert.ok(
      content.includes('autoFocus={isSelected || isFallbackFocus}'),
      'ColorCustomizerModal swatches must support autoFocus when matching current color or fallback to first swatch',
    );

    // Must use immutable defaults for role reset to avoid resetting to mutated custom values
    assert.ok(
      content.includes('DEFAULT_LIGHT_COLORS[colorKey]') && content.includes('DEFAULT_OLED_COLORS[colorKey]'),
      'ColorCustomizerModal must use immutable DEFAULT_LIGHT_COLORS and DEFAULT_OLED_COLORS for role reset',
    );

    // Must provide CHIUDI button and RESET RUOLO button
    assert.ok(
      content.includes('CHIUDI'),
      'ColorCustomizerModal must include a CHIUDI button',
    );
    assert.ok(
      content.includes('RESET RUOLO'),
      'ColorCustomizerModal must include a RESET RUOLO button',
    );
  });

  it('should verify Settings Hub & Spoke TVScreen registers onBack to handle exit safely', () => {
    const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
    const appearancePagePath = path.resolve(process.cwd(), 'src/screens/settings/pages/AppearancePage.tsx');
    const aboutPagePath = path.resolve(process.cwd(), 'src/screens/settings/pages/AboutPage.tsx');
    const shellPath = path.resolve(process.cwd(), 'src/screens/settings/components/SettingsSubPageShell.tsx');

    assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
    const hubContent = fs.readFileSync(settingsPath, 'utf8');
    const appearanceContent = fs.readFileSync(appearancePagePath, 'utf8');
    const aboutContent = fs.readFileSync(aboutPagePath, 'utf8');
    const shellContent = fs.readFileSync(shellPath, 'utf8');

    // Must pass onBack to TVScreen on Hub and Spoke shell
    assert.ok(
      hubContent.includes('<TVScreen withSidebar onBack={handleBack}>'),
      'SettingsScreen Hub must pass onBack={handleBack} to TVScreen to intercept remote Back button',
    );
    assert.ok(
      shellContent.includes('<TVScreen onBack={handleBack}'),
      'SettingsSubPageShell must pass onBack={handleBack} to TVScreen',
    );
    assert.ok(
      aboutContent.includes('if (showUpdateModal)'),
      'handleBack in AboutSettingsScreen must dismiss showUpdateModal without leaving settings',
    );
    assert.ok(
      appearanceContent.includes('if (isCustomizing)'),
      'handleBack in AppearanceSettingsScreen must dismiss customization mode before leaving settings',
    );
    assert.ok(
      appearanceContent.includes('if (editingColor)'),
      'handleBack in AppearanceSettingsScreen must dismiss editingColor without leaving settings',
    );
  });

  it('should verify HomeScreen loading, error, and badge styles have uppercase textTransform', () => {
    const homePath = path.resolve(process.cwd(), 'src/screens/home/index.tsx');
    assert.ok(fs.existsSync(homePath), 'home/index.tsx must exist');
    const content = readHomeContent();

    const stylesToCheck = [
      'loadingText',
      'errorTitle',
      'errorSubtitle',
      'retryText',
      'featuredBadgeText',
      'metaBadgeText',
    ];

    for (const styleName of stylesToCheck) {
      const regex = new RegExp(`${styleName}:\\s*\\{[^\\}]*\\}`, 's');
      const match = content.match(regex);
      assert.ok(match, `HomeScreen styles must include ${styleName}`);
      assert.ok(
        match[0].includes('textTransform: "uppercase"') ||
          match[0].includes("textTransform: 'uppercase'"),
        `HomeScreen style ${styleName} must specify textTransform: uppercase`,
      );
    }
  });

  it('should define cohesive Material You palettes with valid hex colors and distinct identifiers', () => {
    assert.ok(Array.isArray(MATERIAL_YOU_PALETTES), 'MATERIAL_YOU_PALETTES must be an array');
    assert.ok(MATERIAL_YOU_PALETTES.length >= 6, 'Must provide at least 6 curated Material You palettes');

    const hexRegex = /^#[0-9A-F]{6}$/i;
    const ids = new Set<string>();

    for (const palette of MATERIAL_YOU_PALETTES) {
      assert.ok(!ids.has(palette.id), `Palette id ${palette.id} must be unique`);
      ids.add(palette.id);

      assert.ok(palette.name.length > 0, `Palette ${palette.id} must have a name`);
      assert.strictEqual(palette.name, palette.name.toUpperCase(), `Palette name must be uppercase`);
      assert.match(palette.primary, hexRegex, `Palette ${palette.id} primary must be valid 6-char hex`);
      assert.match(palette.primaryHover, hexRegex, `Palette ${palette.id} primaryHover must be valid hex`);
      assert.match(palette.accent, hexRegex, `Palette ${palette.id} accent must be valid hex`);
      assert.match(palette.focusRing, hexRegex, `Palette ${palette.id} focusRing must be valid hex`);
      assert.match(palette.focusCard, hexRegex, `Palette ${palette.id} focusCard must be valid hex`);
    }
  });

  it('should verify SettingsScreen provides leanback theme invert button with SunMoon icon and wrench button with no text', () => {
    const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
    assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
    const content = readSettingsContent();

    // Must NOT have key={`settings-sections-`} on sections container
    assert.ok(
      !content.includes('key={`settings-sections-'),
      'SettingsScreen must NOT key sectionsContainer dynamically, as unmounting causes focus loss to TVSidebar',
    );

    // Must render SunMoon icon for theme toggle
    assert.ok(
      content.includes('<SunMoon'),
      'SettingsScreen must render SunMoon icon for theme invert button',
    );

    // Invert theme button toggles between oled and light
    assert.ok(
      content.includes("toggleTheme(currentMode === 'light' ? 'oled' : 'light')"),
      'Invert theme button must toggle between oled and light',
    );

    // Wrench button for modifications has no text
    assert.ok(
      content.includes('<Wrench'),
      'SettingsScreen must render Wrench icon for customization toggle button',
    );
    assert.ok(
      content.includes('setIsCustomizing((prev) => !prev)'),
      'Wrench button must toggle isCustomizing state',
    );

    // Position feedback toast absolutely
    assert.ok(
      content.includes("position: 'absolute'") && content.includes('pointerEvents="none"'),
      'Feedback toast must float absolutely to prevent layout shifts and scroll jumping',
    );
  });

  it('should verify TVFocusable stably wraps DefaultFocus enable={Boolean(autoFocus)} to prevent component unmounting on focus state change', () => {
    const focusablePath = path.resolve(process.cwd(), 'src/components/tv-focusable.tsx');
    assert.ok(fs.existsSync(focusablePath), 'tv-focusable.tsx must exist');
    const content = fs.readFileSync(focusablePath, 'utf8');

    assert.ok(
      content.includes('<DefaultFocus enable={Boolean(autoFocus)}>'),
      'TVFocusable must wrap content in DefaultFocus enable={Boolean(autoFocus)} to preserve fiber identity',
    );
  });

  it('should verify harmonious color hierarchy with primary matching accent across themes to prevent color clash', () => {
    assert.strictEqual(DEFAULT_OLED_COLORS.primary, DEFAULT_OLED_COLORS.accent, 'DEFAULT_OLED_COLORS primary and accent must match');
    assert.strictEqual(DEFAULT_LIGHT_COLORS.primary, DEFAULT_LIGHT_COLORS.accent, 'DEFAULT_LIGHT_COLORS primary and accent must match');

    for (const palette of MATERIAL_YOU_PALETTES) {
      assert.strictEqual(
        palette.primary,
        palette.accent,
        `Palette ${palette.name} must have primary matching accent to eliminate clashing secondary colors`,
      );
    }
  });

  it('should verify SettingsScreen Appearance card spatial navigation hierarchy (Rule 3 & 4)', () => {
    const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
    assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
    const content = readSettingsContent();

    // Appearance section must be a vertical SpatialNavigationView wrapping the horizontal rows
    assert.ok(
      content.includes('<SpatialNavigationView direction="vertical" style={styles.cardSection}>'),
      'Appearance section must be a vertical SpatialNavigationView',
    );

    // themeToggleRow must be a horizontal SpatialNavigationView with overflow: visible
    assert.ok(
      content.includes('<SpatialNavigationView direction="horizontal" style={styles.themeToggleRow}>'),
      'themeToggleRow must be a horizontal SpatialNavigationView',
    );
    assert.ok(
      content.includes('themeToggleRow: {') && content.includes("overflow: 'visible'"),
      'themeToggleRow must have overflow: visible to prevent focus clipping per AGENTS.md Rule 4',
    );

    // rolesRow must be a horizontal SpatialNavigationView with overflow: visible
    assert.ok(
      content.includes('<SpatialNavigationView direction="horizontal" style={styles.rolesRow}>'),
      'rolesRow must be a horizontal SpatialNavigationView',
    );
    assert.ok(
      content.includes('rolesRow: {') && content.includes("overflow: 'visible'"),
      'rolesRow must have overflow: visible to prevent focus clipping per AGENTS.md Rule 4',
    );

    // hexActionsRow must be a horizontal SpatialNavigationView with overflow: visible
    assert.ok(
      content.includes('<SpatialNavigationView direction="horizontal" style={styles.hexActionsRow}>'),
      'hexActionsRow must be a horizontal SpatialNavigationView',
    );
    assert.ok(
      content.includes('hexActionsRow: {') && content.includes("overflow: 'visible'"),
      'hexActionsRow must have overflow: visible to prevent focus clipping per AGENTS.md Rule 4',
    );
  });

  it('should verify SettingsScreen provides 5 essential color buttons, TV keyboard hex input box, and reset default button', () => {
    const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
    assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
    const content = readSettingsContent();

    // Must import and render ColorCustomizerModal
    assert.ok(
      content.includes('<ColorCustomizerModal'),
      'SettingsScreen must render ColorCustomizerModal',
    );
    assert.ok(
      content.includes('visible={editingColor !== null}'),
      'ColorCustomizerModal must be bound to editingColor state',
    );
    assert.ok(
      content.includes('onSave={handleSaveCustomColor}'),
      'ColorCustomizerModal must save color via handleSaveCustomColor',
    );

    // Must render the essential color roles including focus card background
    const requiredRoles = [
      'ACCENTO',
      'SFONDO',
      'SCHEDE',
      'TESTO',
      'BORDO FOCUS',
      'SCHEDA FOCUS',
    ];
    for (const role of requiredRoles) {
      assert.ok(
        content.includes(role),
        `SettingsScreen must contain individual role card for ${role}`,
      );
    }

    // Must include role icons per "icone dei vari accenti, background ecc"
    const requiredIcons = ['PaintBrush', 'Desktop', 'SquaresFour', 'TextAa', 'CornersOut', 'CornersIn'];
    for (const iconName of requiredIcons) {
      assert.ok(
        content.includes(iconName),
        `SettingsScreen must import and render icon ${iconName}`,
      );
    }

    // Must satisfy AGENTS.md Rule 4 headroom (minHeight >= 42 * 1.05 + 6 = 50.1px -> 54 / 52)
    assert.ok(
      content.includes('themeToggleRow: {\n    flexDirection: \'row\',\n    alignItems: \'center\',\n    gap: theme.spacing.sm,\n    minHeight: 54,'),
      'themeToggleRow must satisfy AGENTS.md Rule 4 headroom with minHeight: 54',
    );
    assert.ok(
      content.includes('hexActionsRow: {\n    flexDirection: \'row\',\n    gap: theme.spacing.md,\n    alignItems: \'center\',\n    minHeight: 52,'),
      'hexActionsRow must satisfy AGENTS.md Rule 4 headroom with minHeight: 52',
    );

    // Must include TextInput for TV keyboard hex input
    assert.ok(
      content.includes('<TextInput'),
      'SettingsScreen must render TextInput for TV on-screen keyboard hex input',
    );
    assert.ok(
      content.includes('onChangeText={handleHexTextChange}'),
      'TextInput must bind onChangeText for TV keyboard editing',
    );
    assert.ok(
      content.includes('onSubmitEditing={handleHexSubmit}'),
      'TextInput must bind onSubmitEditing for TV keyboard submission',
    );

    // Must include reset defaults button
    assert.ok(
      content.includes('RIPRISTINA DEFAULT'),
      'SettingsScreen must render a RIPRISTINA DEFAULT button for the single active theme',
    );
    assert.ok(
      content.includes('handleResetCurrentThemeDefaults'),
      'RIPRISTINA DEFAULT button must call handleResetCurrentThemeDefaults',
    );
  });

  it('should verify LRUD spatial navigation transitions through Theme Invert -> Wrench -> Color Roles -> Hex/Reset -> Next Section', () => {
    const lrud = new Lrud();

    lrud.registerNode('root', { orientation: 'horizontal' });
    lrud.registerNode('sidebar', { parent: 'root', orientation: 'vertical' });
    lrud.registerNode('nav-home', { parent: 'sidebar', isFocusable: true });

    lrud.registerNode('content', { parent: 'root', orientation: 'vertical' });
    lrud.registerNode('sections', { parent: 'content', orientation: 'vertical' });

    // Appearance Card Section (Vertical)
    lrud.registerNode('cardSection', { parent: 'sections', orientation: 'vertical' });

    // 1. Theme toggle row (Invert Theme + Pikachu + Orchid + Rainbow + Custom Select + Wrench)
    lrud.registerNode('themeToggleRow', { parent: 'cardSection', orientation: 'horizontal' });
    lrud.registerNode('btn-invert-theme', { parent: 'themeToggleRow', isFocusable: true });
    lrud.registerNode('btn-pikachu', { parent: 'themeToggleRow', isFocusable: true });
    lrud.registerNode('btn-orchid', { parent: 'themeToggleRow', isFocusable: true });
    lrud.registerNode('btn-rainbow', { parent: 'themeToggleRow', isFocusable: true });
    lrud.registerNode('customThemeCellWrapper', { parent: 'themeToggleRow', orientation: 'horizontal' });
    lrud.registerNode('btn-custom', { parent: 'customThemeCellWrapper', isFocusable: true });
    lrud.registerNode('btn-wrench', { parent: 'customThemeCellWrapper', isFocusable: true });

    // 2. Next section row
    lrud.registerNode('nextSectionRow', { parent: 'sections', orientation: 'horizontal' });
    lrud.registerNode('next-section-first', { parent: 'nextSectionRow', isFocusable: true });

    // Start on Invert Theme button
    lrud.assignFocus('btn-invert-theme');
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-invert-theme');

    // Move RIGHT to Pikachu button
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-pikachu');

    // Move RIGHT to Orchid button
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-orchid');

    // Move RIGHT to Rainbow button
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-rainbow');

    // Move RIGHT to Custom Theme button
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-custom');

    // Move RIGHT to Wrench button
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-wrench');

    // When wrench is toggled open, mount customization container (rolesRow + hexActionsRow)
    lrud.registerNode('customContainer', { parent: 'cardSection', orientation: 'vertical' });

    // Mount 6 Color Roles in rolesRow (including focusCard)
    const roleKeys = [
      'role-primary',
      'role-background',
      'role-card',
      'role-text',
      'role-focusRing',
      'role-focusCard',
    ];
    lrud.registerNode('rolesRow', { parent: 'customContainer', orientation: 'horizontal' });
    for (const roleKey of roleKeys) {
      lrud.registerNode(roleKey, { parent: 'rolesRow', isFocusable: true });
    }

    // Mount Hex Input & Reset Default in hexActionsRow
    lrud.registerNode('hexActionsRow', { parent: 'customContainer', orientation: 'horizontal' });
    lrud.registerNode('btn-hex-input', { parent: 'hexActionsRow', isFocusable: true });
    lrud.registerNode('btn-reset-theme', { parent: 'hexActionsRow', isFocusable: true });

    // Focus remains stably on wrench button
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-wrench');

    // 1. D-Pad DOWN from wrench button -> enters rolesRow (first role: role-primary)
    lrud.handleKeyEvent({ direction: 'down' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'role-primary');

    // 2. D-Pad RIGHT across color roles
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'role-background');
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'role-card');
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'role-text');
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'role-focusRing');
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'role-focusCard');

    // 3. D-Pad DOWN from rolesRow -> enters hexActionsRow (btn-hex-input)
    lrud.handleKeyEvent({ direction: 'down' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-hex-input');

    // 4. D-Pad RIGHT to reset theme button
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-reset-theme');

    // 5. D-Pad DOWN from hexActionsRow -> moves down to next section
    lrud.handleKeyEvent({ direction: 'down' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'next-section-first');

    // 6. D-Pad UP from next section -> returns to active button in hexActionsRow (btn-reset-theme)
    lrud.handleKeyEvent({ direction: 'up' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-reset-theme');

    // 7. D-Pad UP from hexActionsRow -> returns to active role in rolesRow (role-focusCard)
    lrud.handleKeyEvent({ direction: 'up' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'role-focusCard');

    // 8. D-Pad UP from rolesRow -> returns to theme toggle row (btn-wrench)
    lrud.handleKeyEvent({ direction: 'up' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-wrench');

    // 9. Move LEFT back to Custom button, Rainbow button, Orchid button, Pikachu button, then Invert Theme button
    lrud.handleKeyEvent({ direction: 'left' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-custom');
    lrud.handleKeyEvent({ direction: 'left' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-rainbow');
    lrud.handleKeyEvent({ direction: 'left' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-orchid');
    lrud.handleKeyEvent({ direction: 'left' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-pikachu');
    lrud.handleKeyEvent({ direction: 'left' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-invert-theme');
  });

  it('should verify ColorCustomizerModal LRUD spatial navigation transitions through Preset Swatches to Action Buttons', () => {
    const lrud = new Lrud();

    lrud.registerNode('modalRoot', { orientation: 'vertical' });
    lrud.registerNode('body', { parent: 'modalRoot', orientation: 'vertical' });

    // 1. Swatches grid (3 rows of 8 colors)
    lrud.registerNode('paletteGrid', { parent: 'body', orientation: 'vertical' });
    for (let r = 0; r < 3; r++) {
      lrud.registerNode(`prow-${r}`, { parent: 'paletteGrid', orientation: 'horizontal' });
      for (let c = 0; c < 8; c++) {
        lrud.registerNode(`p-${r}-${c}`, { parent: `prow-${r}`, isFocusable: true });
      }
    }

    // 2. Action buttons row: Reset Ruolo, Chiudi
    lrud.registerNode('actionsRow', { parent: 'body', orientation: 'horizontal' });
    lrud.registerNode('btn-reset-role', { parent: 'actionsRow', isFocusable: true });
    lrud.registerNode('btn-close', { parent: 'actionsRow', isFocusable: true });

    // AutoFocus on first swatch
    lrud.assignFocus('p-0-0');
    assert.strictEqual(lrud.currentFocusNode?.id, 'p-0-0');

    // Move across swatch row
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'p-0-1');

    // Move down through swatches to row 2
    lrud.handleKeyEvent({ direction: 'down' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'p-1-0');
    lrud.handleKeyEvent({ direction: 'down' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'p-2-0');

    // Move down from last swatch row into actions row
    lrud.handleKeyEvent({ direction: 'down' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-reset-role');

    // Move right to close button
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-close');

    // Move up from close button -> returns to swatches
    lrud.handleKeyEvent({ direction: 'up' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'p-2-0');
  });

  it('should verify ColorCustomizerModal contrast safety and overflow: visible on all horizontal rows', () => {
    const modalPath = path.resolve(process.cwd(), 'src/screens/settings/color-customizer-modal.tsx');
    assert.ok(fs.existsSync(modalPath), 'color-customizer-modal.tsx must exist');
    const content = fs.readFileSync(modalPath, 'utf8');

    // Must use focusCard and focusRing for actionButtonInnerFocused to ensure TV contrast
    assert.ok(
      content.includes('actionButtonInnerFocused: {') && content.includes('theme.colors.focusCard'),
      'actionButtonInnerFocused must use theme.colors.focusCard for TV focus feedback',
    );
    assert.ok(
      content.includes('actionButtonInnerFocused: {') && content.includes('theme.colors.focusRing'),
      'actionButtonInnerFocused must use theme.colors.focusRing for TV focus ring',
    );

    // Must set overflow: visible on paletteRow and actionsRow per Rule 4
    const rows = ['paletteRow', 'actionsRow'];
    for (const row of rows) {
      const regex = new RegExp(`${row}:\\s*\\{[^\\}]*\\}`, 's');
      const match = content.match(regex);
      assert.ok(match, `styles must include ${row}`);
      assert.ok(
        match[0].includes("overflow: 'visible'"),
        `${row} must have overflow: visible to prevent focus clipping per AGENTS.md Rule 4`,
      );
    }
  });

  it('should verify AppStorage and theme reset preserves immutable defaults when role colors are modified', () => {
    // 1. Modify oled primary
    applyThemeColors('oled', { primary: '#FF5500' });
    assert.strictEqual(oledTheme.colors.primary, '#FF5500');

    // 2. DEFAULT_OLED_COLORS must remain untouched and immutable
    assert.strictEqual(DEFAULT_OLED_COLORS.primary, '#E50914');

    // 3. Reset oled to defaults
    resetThemeToDefaults('oled');
    assert.strictEqual(oledTheme.colors.primary, '#E50914');
    assert.strictEqual(customTheme.colors.primary, '#E50914');

    // 4. Modify light card
    applyThemeColors('light', { card: '#123456' });
    assert.strictEqual(lightTheme.colors.card, '#123456');
    assert.strictEqual(DEFAULT_LIGHT_COLORS.card, '#F5F5F5');

    resetThemeToDefaults('light');
    assert.strictEqual(lightTheme.colors.card, '#F5F5F5');
  });

  it('should define Pikachu theme presets for dark and light modes with high contrast colors', () => {
    // Dark mode: Lemon Xona yellow (#FAD61D), African Turquoise black (#000000), Attention Red cheeks (#F62D14), Dixie amber (#E19720)
    assert.strictEqual(PIKACHU_DARK_COLORS.primary, '#FAD61D');
    assert.strictEqual(PIKACHU_DARK_COLORS.accent, '#FAD61D');
    assert.strictEqual(PIKACHU_DARK_COLORS.focusRing, '#FAD61D');
    assert.strictEqual(PIKACHU_DARK_COLORS.focusCard, '#241E00');
    assert.strictEqual(PIKACHU_DARK_COLORS.error, '#F62D14');
    assert.strictEqual(PIKACHU_DARK_COLORS.warning, '#E19720');
    assert.strictEqual(PIKACHU_DARK_COLORS.background, '#000000');

    // Light mode: high contrast Attention Red cheeks (#F62D14), pure white background, Oiled Cedar focusRing (#811E09), soft cream focus card (#FEF3C7)
    assert.strictEqual(PIKACHU_LIGHT_COLORS.primary, '#F62D14');
    assert.strictEqual(PIKACHU_LIGHT_COLORS.accent, '#F62D14');
    assert.strictEqual(PIKACHU_LIGHT_COLORS.focusRing, '#811E09');
    assert.strictEqual(PIKACHU_LIGHT_COLORS.focusCard, '#FEF3C7');
    assert.strictEqual(PIKACHU_LIGHT_COLORS.background, '#FFFFFF');

    // Verify applyPikachuTheme applies colors
    applyPikachuTheme('oled');
    assert.strictEqual(oledTheme.colors.primary, '#FAD61D');
    assert.strictEqual(oledTheme.colors.focusRing, '#FAD61D');
    assert.strictEqual(customTheme.colors.primary, '#FAD61D');

    applyPikachuTheme('light');
    assert.strictEqual(lightTheme.colors.primary, '#F62D14');
    assert.strictEqual(lightTheme.colors.focusCard, '#FEF3C7');

    // Clean up
    resetThemeToDefaults('oled');
    resetThemeToDefaults('light');
  });

  it('should verify SettingsScreen provides dedicated Pikachu theme button and symmetrical role cards', () => {
    const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
    assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
    const content = readSettingsContent();

    // Must render dedicated Pikachu theme button with Lightning icon
    assert.ok(
      content.includes('TEMA PIKACHU'),
      'SettingsScreen must include TEMA PIKACHU button',
    );
    assert.ok(
      content.includes('<Lightning'),
      'SettingsScreen must render Lightning icon for Pikachu theme button',
    );
    assert.ok(
      content.includes('handleTogglePikachuTheme'),
      'SettingsScreen must call handleTogglePikachuTheme on Pikachu button select',
    );

    // Must have symmetrical rolesRow with minWidth: 0 to prevent blowout and right clipping (62 * 1.05 + 6 = 71.1 -> 72)
    assert.ok(
      content.includes('rolesRow: {\n    flexDirection: \'row\',\n    gap: 8,\n    width: \'100%\',\n    alignSelf: \'stretch\',\n    minHeight: 72,\n    overflow: \'visible\','),
      'rolesRow must have gap: 8, minHeight: 72, overflow: visible',
    );
    assert.ok(
      content.includes('minWidth: 0'),
      'roleCard must use minWidth: 0 to enable flex distribution without clipping on right',
    );

    // Must use borderWidth: 2 consistently across focusable inner items in settings
    const border2Items = [
      'invertThemeButtonInner',
      'pikachuButtonInner',
      'orchidButtonInner',
      'customSelectButtonInner',
      'wrenchButtonInner',
      'buttonInnerFocused',
      'roleCardInner',
      'roleCardInnerFocused',
      'hexInputInner',
      'resetThemeButtonInner',
      'pillButtonInner',
      'actionButtonPrimaryInner',
      'actionButtonSecondaryInner',
      'actionButtonDangerInner',
    ];
    for (const item of border2Items) {
      const regex = new RegExp(`${item}:\\s*\\{[^\\}]*borderWidth:\\s*2`, 's');
      assert.ok(
        regex.test(content),
        `SettingsScreen style ${item} must have borderWidth: 2 for crisp focus feedback`,
      );
    }
  });

  it('should verify SettingsScreen stepped slider bars for history retention', () => {
    const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
    assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
    const content = readSettingsContent();

    // Stepped slider container and track styles
    assert.ok(content.includes('stepperContainer: {'), 'Must define stepperContainer');
    assert.ok(content.includes('stepperTrackBackground: {'), 'Must define stepperTrackBackground');
    assert.ok(content.includes('stepperTrackFill: {'), 'Must define stepperTrackFill');
    assert.ok(content.includes('stepperRow: {'), 'Must define stepperRow');
    assert.ok(content.includes('stepperIndicator: {'), 'Must define stepperIndicator');

    // Retention steps matching spec
    assert.ok(content.includes("title: '30 GG'"), 'Must include 30 GG retention step');
    assert.ok(content.includes("title: '60 GG'"), 'Must include 60 GG retention step');
    assert.ok(content.includes("title: '90 GG'"), 'Must include 90 GG retention step');
    assert.ok(content.includes("title: '180 GG'"), 'Must include 180 GG retention step');
    assert.ok(content.includes("title: 'ILLIMITATA'"), 'Must include ILLIMITATA retention step');
  });

  it('should verify SettingsScreen custom domain input row with software keyboard trigger', () => {
    const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
    assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
    const content = readSettingsContent();

    // Custom domain UI and logic
    assert.ok(content.includes('customDomainRow: {'), 'Must define customDomainRow');
    assert.ok(content.includes('customDomainInputContainer: {'), 'Must define customDomainInputContainer');
    assert.ok(content.includes('customDomainTextInput: {'), 'Must define customDomainTextInput');
    assert.ok(content.includes('saveDomainButton: {'), 'Must define saveDomainButton');
    assert.ok(content.includes('handleSaveCustomDomain'), 'Must define handleSaveCustomDomain');
    assert.ok(content.includes('handleSelectCustomDomain'), 'Must define handleSelectCustomDomain');
    assert.ok(content.includes('keyboardType="url"'), 'Must specify keyboardType="url" for domain input');
    assert.ok(content.includes('onSubmitEditing={handleSaveCustomDomain}'), 'Must submit custom domain directly from software keyboard');
  });

  it('should verify independent Pikachu Theme and Default Theme mutually exclusive logic', () => {
    const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
    assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
    const content = readSettingsContent();

    // Mutually exclusive toggle logic
    assert.ok(content.includes("themeFamily: 'default'"), 'Must support setting themeFamily to default');
    assert.ok(content.includes("themeFamily: 'pikachu'"), 'Must support setting themeFamily to pikachu');
    assert.ok(content.includes('isPikachuActive'), 'Must calculate isPikachuActive state');
    assert.ok(content.includes('pikachuMode'), 'Must track independent pikachuMode');
    assert.ok(content.includes('handleToggleDefaultTheme'), 'Must define handleToggleDefaultTheme');
    assert.ok(content.includes('activateDefaultTheme'), 'Must define activateDefaultTheme');
    assert.ok(content.includes('activatePikachuTheme'), 'Must define activatePikachuTheme');
    assert.ok(
      !content.includes("borderColor: '#FFCC00'"),
      'pikachu button styles must not hardcode #FFCC00; must use theme token',
    );
  });

  it('should verify SunMoon component renders partial sun and partial crescent moon paths', () => {
    const sunMoonPath = path.resolve(process.cwd(), 'src/components/sun-moon.tsx');
    assert.ok(fs.existsSync(sunMoonPath), 'sun-moon.tsx must exist');
    const content = fs.readFileSync(sunMoonPath, 'utf8');

    // Must have sun rays path on left side
    assert.ok(
      content.includes('M12 2v2.5') || content.includes('Radiant Sun rays'),
      'SunMoon must render partial sun rays on left hemisphere',
    );

    // Must have crescent moon path on right side
    assert.ok(
      content.includes('Partial Crescent Moon') && content.includes('fill={color}'),
      'SunMoon must render partial crescent moon on right hemisphere',
    );

    // Must have night sparkle/star on right
    assert.ok(
      content.includes('Night sparkle'),
      'SunMoon must render night star on right hemisphere',
    );

    // Must have mathematically valid arc radius (>= 5) for crescent arc connecting points at distance 10
    assert.ok(
      content.includes('7.25') && !content.includes('3.3 3.3'),
      'SunMoon crescent arc radius must be mathematically sound to prevent degenerate line arc',
    );
  });

  it('should verify Home screen styles use semantic tokens and avoid hardcoded RGBA in hero buttons', () => {
    const homeContent = readHomeContent();
    assert.ok(
      !homeContent.includes('backgroundColor: "rgba(255, 255, 255, 0.15)"'),
      'Home screen must not use hardcoded rgba(255, 255, 255, 0.15) in hero action buttons',
    );
    assert.ok(
      homeContent.includes('backgroundColor: theme.colors.surfaceSubtle'),
      'Home screen must use theme.colors.surfaceSubtle for hero action buttons',
    );
  });

  it('should verify ColorCustomizerModal and SearchVirtualKeyboard use alignInGrid for 2D spatial column alignment', () => {
    const modalPath = path.resolve(process.cwd(), 'src/screens/settings/color-customizer-modal.tsx');
    const modalContent = fs.readFileSync(modalPath, 'utf8');

    // ColorCustomizerModal paletteGrid must be a vertical SpatialNavigationView with alignInGrid
    assert.ok(
      modalContent.includes('alignInGrid') && modalContent.includes('style={styles.paletteGrid}'),
      'ColorCustomizerModal paletteGrid must use alignInGrid on vertical SpatialNavigationView for 2D column alignment',
    );

    const keyboardPath = path.resolve(process.cwd(), 'src/screens/search/components/SearchVirtualKeyboard.tsx');
    const keyboardContent = fs.readFileSync(keyboardPath, 'utf8');

    // SearchVirtualKeyboard keysGrid must be a vertical SpatialNavigationView with alignInGrid
    assert.ok(
      keyboardContent.includes('alignInGrid') && keyboardContent.includes('style={styles.keysGrid}'),
      'SearchVirtualKeyboard keysGrid must use alignInGrid on vertical SpatialNavigationView for 2D column alignment',
    );

    // Verify 2D column navigation behavior with LRUD isIndexAlign on ColorCustomizerModal palette
    const paletteLrud = new Lrud();
    paletteLrud.registerNode('modalRoot', { orientation: 'vertical' });
    paletteLrud.registerNode('paletteGrid', { parent: 'modalRoot', orientation: 'vertical', isIndexAlign: true });
    for (let r = 0; r < 3; r++) {
      paletteLrud.registerNode(`row-${r}`, { parent: 'paletteGrid', orientation: 'horizontal' });
      for (let c = 0; c < 8; c++) {
        paletteLrud.registerNode(`color-${r}-${c}`, { parent: `row-${r}`, isFocusable: true });
      }
    }

    // Start on color-0-4 (5th color, top row)
    paletteLrud.assignFocus('color-0-4');
    assert.strictEqual(paletteLrud.currentFocusNode?.id, 'color-0-4');

    // Move DOWN: must go to color-1-4 in the exact same column
    paletteLrud.handleKeyEvent({ direction: 'down' });
    assert.strictEqual(paletteLrud.currentFocusNode?.id, 'color-1-4', 'Moving DOWN in palette grid must stay in same column (col 4)');

    // Move DOWN again: must go to color-2-4 in the exact same column
    paletteLrud.handleKeyEvent({ direction: 'down' });
    assert.strictEqual(paletteLrud.currentFocusNode?.id, 'color-2-4', 'Moving DOWN in palette grid must stay in same column (col 4)');

    // Move UP: must return to color-1-4 in the exact same column
    paletteLrud.handleKeyEvent({ direction: 'up' });
    assert.strictEqual(paletteLrud.currentFocusNode?.id, 'color-1-4', 'Moving UP in palette grid must stay in same column (col 4)');

    // Move UP again: must return to color-0-4
    paletteLrud.handleKeyEvent({ direction: 'up' });
    assert.strictEqual(paletteLrud.currentFocusNode?.id, 'color-0-4', 'Moving UP in palette grid must stay in same column (col 4)');

    // Verify 2D column navigation behavior with LRUD isIndexAlign on SearchVirtualKeyboard
    const keyboardLrud = new Lrud();
    keyboardLrud.registerNode('keyboardRoot', { orientation: 'vertical' });
    keyboardLrud.registerNode('keysGrid', { parent: 'keyboardRoot', orientation: 'vertical', isIndexAlign: true });
    // 7 rows of 6 keys
    for (let r = 0; r < 7; r++) {
      keyboardLrud.registerNode(`krow-${r}`, { parent: 'keysGrid', orientation: 'horizontal' });
      for (let c = 0; c < 6; c++) {
        keyboardLrud.registerNode(`key-${r}-${c}`, { parent: `krow-${r}`, isFocusable: true });
      }
    }

    // Start on key-0-3 (col 3: 'D')
    keyboardLrud.assignFocus('key-0-3');
    assert.strictEqual(keyboardLrud.currentFocusNode?.id, 'key-0-3');

    // Moving DOWN step by step must preserve col 3 on every row:
    for (let r = 1; r < 7; r++) {
      keyboardLrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(
        keyboardLrud.currentFocusNode?.id,
        `key-${r}-3`,
        `Moving DOWN in keyboard grid must maintain column index 3 (reached row ${r})`,
      );
    }

    // Moving UP step by step must preserve col 3 back to row 0:
    for (let r = 5; r >= 0; r--) {
      keyboardLrud.handleKeyEvent({ direction: 'up' });
      assert.strictEqual(
        keyboardLrud.currentFocusNode?.id,
        `key-${r}-3`,
        `Moving UP in keyboard grid must maintain column index 3 (reached row ${r})`,
      );
    }
  });

  it('should verify Settings Hub & Spoke pages use static keys without themeRevision to prevent remounting and TVSidebar focus drop', () => {
    const dir = path.resolve(process.cwd(), 'src/screens/settings');
    const pagesContent = [
      'index.tsx',
      'pages/AppearancePage.tsx',
      'pages/PlaybackPage.tsx',
      'pages/SyncPage.tsx',
      'pages/MalPage.tsx',
      'pages/SourcePage.tsx',
      'pages/HistoryPage.tsx',
      'pages/AboutPage.tsx',
    ]
      .map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8'))
      .join('\n');

    // Dynamic keys with themeRevision or currentTheme must NOT be passed to sections in Settings
    assert.ok(
      !pagesContent.includes('key={`appearance-') &&
      !pagesContent.includes('key={`quality-') &&
      !pagesContent.includes('key={`mirror-') &&
      !pagesContent.includes('key={`search-') &&
      !pagesContent.includes('key={`retention-') &&
      !pagesContent.includes('key={`storage-') &&
      !pagesContent.includes('key={`updater-'),
      'Settings screens must NOT use dynamic keys with themeRevision or currentTheme on sections',
    );

    // Static keys must be present for stable component identity across Spoke pages
    assert.ok(pagesContent.includes('key="appearance"'), 'AppearancePage must use static key="appearance"');
    assert.ok(pagesContent.includes('key="aniskip"'), 'PlaybackPage must use static key="aniskip"');
    assert.ok(pagesContent.includes('key="mirror"'), 'SourcePage must use static key="mirror"');
    assert.ok(pagesContent.includes('key="retention"'), 'HistoryPage must use static key="retention"');
    assert.ok(pagesContent.includes('key="storage"'), 'AboutPage must use static key="storage"');
    assert.ok(pagesContent.includes('key="updater"'), 'AboutPage must use static key="updater"');

    const appearancePath = path.resolve(process.cwd(), 'src/screens/settings/components/AppearanceSection.tsx');
    const appearanceContent = fs.readFileSync(appearancePath, 'utf8');

    // AppearanceSection root SpatialNavigationView must not have dynamic key
    assert.ok(
      !appearanceContent.includes('key={`appearance-card-'),
      'AppearanceSection root SpatialNavigationView must not have dynamic key that causes unmounting on theme toggle',
    );

    // Verify favorites and history screens do not use rt.themeName in keys
    const favoritesPath = path.resolve(process.cwd(), 'src/screens/favorites/index.tsx');
    const favoritesContent = fs.readFileSync(favoritesPath, 'utf8');
    assert.ok(
      !favoritesContent.includes('${rt.themeName}'),
      'favorites/index.tsx must not use rt.themeName in keys to prevent unmounting and sidebar flash',
    );
    assert.ok(
      favoritesContent.includes('alignInGrid') && favoritesContent.includes('style={styles.grid}'),
      'favorites grid must use alignInGrid for 2D spatial column alignment',
    );

    const historyPath = path.resolve(process.cwd(), 'src/screens/history/index.tsx');
    const historyContent = fs.readFileSync(historyPath, 'utf8');
    assert.ok(
      !historyContent.includes('${rt.themeName}'),
      'history/index.tsx must not use rt.themeName in keys to prevent unmounting and sidebar flash',
    );

    const searchPath = path.resolve(process.cwd(), 'src/screens/search/index.tsx');
    const searchContent = fs.readFileSync(searchPath, 'utf8');
    assert.ok(
      !searchContent.includes('${rt.themeName}'),
      'search/index.tsx must not use rt.themeName in keys',
    );
  });

  it('should verify paletteRow and keyRow containers satisfy AGENTS.md headroom formula (itemHeight * 1.05 + 6px)', () => {
    const modalPath = path.resolve(process.cwd(), 'src/screens/settings/color-customizer-modal.tsx');
    const modalContent = fs.readFileSync(modalPath, 'utf8');
    // Swatch is 42px -> 42 * 1.05 + 6 = 50.1px -> minHeight must be >= 51
    const paletteRowMatch = modalContent.match(/paletteRow:\s*\{[^}]*minHeight:\s*(\d+)/);
    assert.ok(paletteRowMatch, 'paletteRow must define minHeight');
    const paletteMinHeight = Number(paletteRowMatch[1]);
    assert.ok(
      paletteMinHeight >= 51,
      `paletteRow minHeight (${paletteMinHeight}) must be >= 51 for 42px swatch focus scaling headroom`,
    );
    assert.ok(
      modalContent.includes('theme.typography.fontFamily'),
      'ColorCustomizerModal must propagate theme.typography.fontFamily',
    );

    const searchStylesPath = path.resolve(process.cwd(), 'src/screens/search/search.styles.ts');
    const searchStylesContent = fs.readFileSync(searchStylesPath, 'utf8');
    // Key button is 40px -> 40 * 1.05 + 6 = 48.0px -> minHeight must be >= 48
    const keyRowMatch = searchStylesContent.match(/keyRow:\s*\{[^}]*minHeight:\s*(\d+)/);
    assert.ok(keyRowMatch, 'keyRow must define minHeight');
    const keyMinHeight = Number(keyRowMatch[1]);
    assert.ok(
      keyMinHeight >= 48,
      `keyRow minHeight (${keyMinHeight}) must be >= 48 for 40px key focus scaling headroom`,
    );
  });

  it('should export FONT_MONO and apply 960x540dp monospace typography, spacing, and radius scales', () => {
    assert.strictEqual(FONT_MONO, 'monospace', 'FONT_MONO must resolve to monospace on Android/default');

    const expectedTypography = {
      hero: { fontSize: 30, lineHeight: 36, fontWeight: 'bold', letterSpacing: -0.4, textTransform: 'uppercase' },
      title: { fontSize: 22, lineHeight: 28, fontWeight: 'bold', letterSpacing: -0.2, textTransform: 'uppercase' },
      subtitle: { fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: 0.2, textTransform: 'uppercase' },
      body: { fontSize: 13, lineHeight: 18, fontWeight: 'normal', letterSpacing: 0.2, textTransform: 'uppercase' },
      caption: { fontSize: 11, lineHeight: 15, fontWeight: '500', letterSpacing: 0.4, textTransform: 'uppercase' },
    } as const;

    for (const theme of [oledTheme, lightTheme, customTheme]) {
      assert.strictEqual(theme.typography.fontFamily, FONT_MONO, `${theme.name}.typography.fontFamily must equal FONT_MONO`);
      for (const [variant, expected] of Object.entries(expectedTypography)) {
        const actual = theme.typography[variant as keyof typeof expectedTypography];
        assert.strictEqual(actual.fontFamily, FONT_MONO, `${theme.name}.typography.${variant}.fontFamily must equal FONT_MONO`);
        assert.strictEqual(actual.fontSize, expected.fontSize, `${theme.name}.typography.${variant}.fontSize mismatch`);
        assert.strictEqual(actual.lineHeight, expected.lineHeight, `${theme.name}.typography.${variant}.lineHeight mismatch`);
        assert.strictEqual(actual.fontWeight, expected.fontWeight, `${theme.name}.typography.${variant}.fontWeight mismatch`);
        assert.strictEqual(actual.letterSpacing, expected.letterSpacing, `${theme.name}.typography.${variant}.letterSpacing mismatch`);
        assert.strictEqual(actual.textTransform, expected.textTransform, `${theme.name}.typography.${variant}.textTransform mismatch`);
      }

      assert.deepStrictEqual(theme.spacing, {
        xs: 4,
        sm: 8,
        md: 12,
        lg: 16,
        xl: 24,
        xxl: 32,
        screenHorizontal: 32,
        screenVertical: 24,
      });

      assert.deepStrictEqual(theme.radius, {
        xs: 4,
        sm: 6,
        md: 10,
        lg: 14,
        xl: 20,
        full: 9999,
      });
    }
  });

  it('should provide hexToRgba and getContrastTextColor helpers', () => {
    assert.strictEqual(hexToRgba('#E50914', 0.15), 'rgba(229, 9, 20, 0.15)');
    assert.strictEqual(hexToRgba('#3B82F6', 0.15), 'rgba(59, 130, 246, 0.15)');
    assert.strictEqual(hexToRgba('#FFF', 0.5), 'rgba(255, 255, 255, 0.5)');
    assert.strictEqual(hexToRgba('#000000', 2), 'rgba(0, 0, 0, 1)');
    assert.strictEqual(hexToRgba('#000000', -1), 'rgba(0, 0, 0, 0)');

    assert.strictEqual(getContrastTextColor('#E50914'), '#FFFFFF');
    assert.strictEqual(getContrastTextColor('#FAD61D'), '#000000');
    assert.strictEqual(getContrastTextColor('#73FEC8'), '#000000');
  });

  it('should define surfaceGlass, borderSubtle, scrim*, primaryTint, textOnPrimary, and chapter* tokens on all themes and presets', () => {
    const darkPresets = [
      { label: 'oledTheme', colors: oledTheme.colors },
      { label: 'customTheme', colors: customTheme.colors },
      { label: 'PIKACHU_DARK_COLORS', colors: PIKACHU_DARK_COLORS },
      { label: 'ORCHID_DARK_COLORS', colors: ORCHID_DARK_COLORS },
      { label: 'RAINBOW_DARK_COLORS', colors: RAINBOW_DARK_COLORS },
    ];

    for (const preset of darkPresets) {
      assert.strictEqual(preset.colors.surfaceGlass, 'rgba(255, 255, 255, 0.05)', `${preset.label} surfaceGlass`);
      assert.strictEqual(preset.colors.surfaceGlassElevated, 'rgba(255, 255, 255, 0.09)', `${preset.label} surfaceGlassElevated`);
      assert.strictEqual(preset.colors.borderSubtle, 'rgba(255, 255, 255, 0.12)', `${preset.label} borderSubtle`);
      assert.strictEqual(preset.colors.scrimStart, 'rgba(0, 0, 0, 0.45)', `${preset.label} scrimStart`);
      assert.strictEqual(preset.colors.scrimMid, 'rgba(0, 0, 0, 0.78)', `${preset.label} scrimMid`);
      assert.strictEqual(preset.colors.scrimEnd, 'rgba(0, 0, 0, 0.96)', `${preset.label} scrimEnd`);
      assert.strictEqual(preset.colors.scrimStrong, 'rgba(0, 0, 0, 0.92)', `${preset.label} scrimStrong`);
      assert.strictEqual(preset.colors.chapterOpening, '#FBBF24', `${preset.label} chapterOpening`);
      assert.strictEqual(preset.colors.chapterRecap, '#38BDF8', `${preset.label} chapterRecap`);
      assert.strictEqual(preset.colors.chapterEnding, '#A78BFA', `${preset.label} chapterEnding`);
      assert.strictEqual(preset.colors.chapterPostCredits, '#34D399', `${preset.label} chapterPostCredits`);
      assert.strictEqual(
        preset.colors.primaryTint,
        hexToRgba(preset.colors.primary!, 0.15),
        `${preset.label} primaryTint must match hexToRgba(primary, 0.15)`,
      );
      assert.strictEqual(
        preset.colors.textOnPrimary,
        getContrastTextColor(preset.colors.primary),
        `${preset.label} textOnPrimary`,
      );
    }

    const lightPresets = [
      { label: 'lightTheme', colors: lightTheme.colors },
      { label: 'PIKACHU_LIGHT_COLORS', colors: PIKACHU_LIGHT_COLORS },
      { label: 'ORCHID_LIGHT_COLORS', colors: ORCHID_LIGHT_COLORS },
      { label: 'RAINBOW_LIGHT_COLORS', colors: RAINBOW_LIGHT_COLORS },
    ];

    for (const preset of lightPresets) {
      assert.strictEqual(preset.colors.surfaceGlass, 'rgba(0, 0, 0, 0.04)', `${preset.label} surfaceGlass`);
      assert.strictEqual(preset.colors.surfaceGlassElevated, 'rgba(0, 0, 0, 0.08)', `${preset.label} surfaceGlassElevated`);
      assert.strictEqual(preset.colors.borderSubtle, 'rgba(0, 0, 0, 0.10)', `${preset.label} borderSubtle`);
      assert.strictEqual(preset.colors.scrimStart, 'rgba(255, 255, 255, 0.50)', `${preset.label} scrimStart`);
      assert.strictEqual(preset.colors.scrimMid, 'rgba(255, 255, 255, 0.85)', `${preset.label} scrimMid`);
      assert.strictEqual(preset.colors.scrimEnd, 'rgba(255, 255, 255, 0.96)', `${preset.label} scrimEnd`);
      assert.strictEqual(preset.colors.scrimStrong, 'rgba(255, 255, 255, 0.92)', `${preset.label} scrimStrong`);
      assert.strictEqual(preset.colors.chapterOpening, '#D97706', `${preset.label} chapterOpening`);
      assert.strictEqual(preset.colors.chapterRecap, '#0284C7', `${preset.label} chapterRecap`);
      assert.strictEqual(preset.colors.chapterEnding, '#7C3AED', `${preset.label} chapterEnding`);
      assert.strictEqual(preset.colors.chapterPostCredits, '#059669', `${preset.label} chapterPostCredits`);
      assert.strictEqual(
        preset.colors.primaryTint,
        hexToRgba(preset.colors.primary!, 0.15),
        `${preset.label} primaryTint must match hexToRgba(primary, 0.15)`,
      );
      assert.strictEqual(
        preset.colors.textOnPrimary,
        getContrastTextColor(preset.colors.primary),
        `${preset.label} textOnPrimary`,
      );
    }

    // Preserve core OLED and Light invariants
    assert.strictEqual(oledTheme.colors.background, '#000000');
    assert.strictEqual(oledTheme.colors.focusRing, '#FFFFFF');
    assert.strictEqual(oledTheme.colors.focusCard, '#1C1C1C');
    assert.strictEqual(lightTheme.colors.background, '#FFFFFF');
    assert.strictEqual(lightTheme.colors.focusRing, '#000000');
    assert.strictEqual(lightTheme.colors.focusCard, '#E2E2E2');
  });

  it('should dynamically recompute primaryTint and textOnPrimary in applyCustomColors, applyThemeColors, and resetThemeToDefaults', () => {
    try {
      applyCustomColors({ primary: '#3B82F6' });
      assert.strictEqual(customTheme.colors.primaryTint, 'rgba(59, 130, 246, 0.15)');
      assert.strictEqual(customTheme.colors.textOnPrimary, '#FFFFFF');

      applyCustomColors({ primary: '#FAD61D' });
      assert.strictEqual(customTheme.colors.primaryTint, 'rgba(250, 214, 29, 0.15)');
      assert.strictEqual(customTheme.colors.textOnPrimary, '#000000');

      resetThemeToDefaults('custom');
      assert.strictEqual(customTheme.colors.primaryTint, 'rgba(229, 9, 20, 0.15)');
      assert.strictEqual(customTheme.colors.textOnPrimary, '#FFFFFF');

      applyThemeColors('oled', { primary: '#10B981' });
      assert.strictEqual(oledTheme.colors.primaryTint, 'rgba(16, 185, 129, 0.15)');
      assert.strictEqual(oledTheme.colors.textOnPrimary, '#FFFFFF');

      applyThemeColors('light', { primary: '#73FEC8' });
      assert.strictEqual(lightTheme.colors.primaryTint, 'rgba(115, 254, 200, 0.15)');
      assert.strictEqual(lightTheme.colors.textOnPrimary, '#000000');

      applyOrchidTheme('light');
      assert.strictEqual(lightTheme.colors.surfaceGlass, 'rgba(0, 0, 0, 0.04)');
      assert.strictEqual(lightTheme.colors.primaryTint, hexToRgba(ORCHID_LIGHT_COLORS.primary!, 0.15));

      applyRainbowTheme('oled');
      assert.strictEqual(oledTheme.colors.surfaceGlass, 'rgba(255, 255, 255, 0.05)');
      assert.strictEqual(oledTheme.colors.primaryTint, hexToRgba(RAINBOW_DARK_COLORS.primary!, 0.15));
    } finally {
      resetThemeToDefaults('oled');
      resetThemeToDefaults('light');
      resetThemeToDefaults('custom');
    }

    assert.strictEqual(oledTheme.colors.primaryTint, 'rgba(229, 9, 20, 0.15)');
    assert.strictEqual(lightTheme.colors.primaryTint, 'rgba(229, 9, 20, 0.15)');
    assert.strictEqual(customTheme.colors.primaryTint, 'rgba(229, 9, 20, 0.15)');
  });
});

