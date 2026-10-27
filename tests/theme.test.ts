import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  oledTheme,
  lightTheme,
  customTheme,
  applyCustomColors,
  applyThemeColors,
  resetThemeToDefaults,
  applyPikachuTheme,
  DEFAULT_OLED_COLORS,
  DEFAULT_LIGHT_COLORS,
  PIKACHU_DARK_COLORS,
  PIKACHU_LIGHT_COLORS,
  MATERIAL_YOU_PALETTES,
} from '../src/theme';
import { Lrud } from '@bam.tech/lrud';

const readSettingsContent = () => {
  const dir = path.resolve(process.cwd(), 'src/screens/settings');
  const files = [
    'index.tsx',
    'settings.styles.ts',
    'components/AppearanceSection.tsx',
    'components/QualitySection.tsx',
    'components/MirrorSection.tsx',
    'components/SearchSection.tsx',
    'components/RetentionSection.tsx',
    'components/StorageSection.tsx',
    'components/UpdaterSection.tsx',
  ];
  return files.map((f) => fs.readFileSync(path.resolve(dir, f), 'utf8')).join('\n');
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

  it('should verify SettingsScreen TVScreen registers onBack to handle exit safely', () => {
    const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
    assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
    const content = fs.readFileSync(settingsPath, 'utf8');

    // Must pass onBack to TVScreen
    assert.ok(
      content.includes('<TVScreen withSidebar onBack={handleBack}>'),
      'SettingsScreen must pass onBack={handleBack} to TVScreen to intercept remote Back button',
    );
    assert.ok(
      content.includes('if (showUpdateModal)'),
      'handleBack in SettingsScreen must dismiss showUpdateModal without leaving settings',
    );
    assert.ok(
      content.includes('if (isCustomizing)'),
      'handleBack in SettingsScreen must dismiss customization mode before leaving settings',
    );
    assert.ok(
      content.includes('if (editingColor)'),
      'handleBack in SettingsScreen must dismiss editingColor without leaving settings',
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

    // Must satisfy AGENTS.md Rule 4 headroom (minHeight >= 52 * 1.05 + 6 = 60.6px -> 64)
    assert.ok(
      content.includes('themeToggleRow: {\n    flexDirection: \'row\',\n    alignItems: \'center\',\n    gap: theme.spacing.md,\n    minHeight: 64,'),
      'themeToggleRow must satisfy AGENTS.md Rule 4 headroom with minHeight: 64',
    );
    assert.ok(
      content.includes('hexActionsRow: {\n    flexDirection: \'row\',\n    gap: theme.spacing.md,\n    alignItems: \'center\',\n    minHeight: 64,'),
      'hexActionsRow must satisfy AGENTS.md Rule 4 headroom with minHeight: 64',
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

  it('should verify LRUD spatial navigation transitions through Theme Invert -> Wrench -> Color Roles -> Hex/Reset -> Quality Section', () => {
    const lrud = new Lrud();

    lrud.registerNode('root', { orientation: 'horizontal' });
    lrud.registerNode('sidebar', { parent: 'root', orientation: 'vertical' });
    lrud.registerNode('nav-home', { parent: 'sidebar', isFocusable: true });

    lrud.registerNode('content', { parent: 'root', orientation: 'vertical' });
    lrud.registerNode('sections', { parent: 'content', orientation: 'vertical' });

    // Appearance Card Section (Vertical)
    lrud.registerNode('cardSection', { parent: 'sections', orientation: 'vertical' });

    // 1. Theme toggle row (Invert Theme + Pikachu + Wrench)
    lrud.registerNode('themeToggleRow', { parent: 'cardSection', orientation: 'horizontal' });
    lrud.registerNode('btn-invert-theme', { parent: 'themeToggleRow', isFocusable: true });
    lrud.registerNode('btn-pikachu', { parent: 'themeToggleRow', isFocusable: true });
    lrud.registerNode('btn-wrench', { parent: 'themeToggleRow', isFocusable: true });

    // 2. Next section: Quality section (next card)
    lrud.registerNode('qualityRow', { parent: 'sections', orientation: 'horizontal' });
    lrud.registerNode('q-auto', { parent: 'qualityRow', isFocusable: true });

    // Start on Invert Theme button
    lrud.assignFocus('btn-invert-theme');
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-invert-theme');

    // Move RIGHT to Pikachu button
    lrud.handleKeyEvent({ direction: 'right' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-pikachu');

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

    // 5. D-Pad DOWN from hexActionsRow -> moves down to next section (qualityRow)
    lrud.handleKeyEvent({ direction: 'down' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'q-auto');

    // 6. D-Pad UP from qualityRow -> returns to active button in hexActionsRow (btn-reset-theme)
    lrud.handleKeyEvent({ direction: 'up' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-reset-theme');

    // 7. D-Pad UP from hexActionsRow -> returns to active role in rolesRow (role-focusCard)
    lrud.handleKeyEvent({ direction: 'up' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'role-focusCard');

    // 8. D-Pad UP from rolesRow -> returns to theme toggle row (btn-wrench)
    lrud.handleKeyEvent({ direction: 'up' });
    assert.strictEqual(lrud.currentFocusNode?.id, 'btn-wrench');

    // 9. Move LEFT back to Pikachu button, then to Invert Theme button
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
    // Dark mode: electric Pikachu yellow, OLED black, red cheek accents, focusCard glow
    assert.strictEqual(PIKACHU_DARK_COLORS.primary, '#FFCC00');
    assert.strictEqual(PIKACHU_DARK_COLORS.accent, '#FFCC00');
    assert.strictEqual(PIKACHU_DARK_COLORS.focusRing, '#FFCC00');
    assert.strictEqual(PIKACHU_DARK_COLORS.focusCard, '#241E00');
    assert.strictEqual(PIKACHU_DARK_COLORS.error, '#EE1515');
    assert.strictEqual(PIKACHU_DARK_COLORS.warning, '#FEE101');
    assert.strictEqual(PIKACHU_DARK_COLORS.background, '#000000');

    // Light mode: high contrast Pikachu cheek red, pure white background, warm yellow surfaces and focus card
    assert.strictEqual(PIKACHU_LIGHT_COLORS.primary, '#EE1515');
    assert.strictEqual(PIKACHU_LIGHT_COLORS.accent, '#EE1515');
    assert.strictEqual(PIKACHU_LIGHT_COLORS.focusRing, '#B45309');
    assert.strictEqual(PIKACHU_LIGHT_COLORS.focusCard, '#FEF3C7');
    assert.strictEqual(PIKACHU_LIGHT_COLORS.background, '#FFFFFF');

    // Verify applyPikachuTheme applies colors
    applyPikachuTheme('oled');
    assert.strictEqual(oledTheme.colors.primary, '#FFCC00');
    assert.strictEqual(oledTheme.colors.focusRing, '#FFCC00');
    assert.strictEqual(customTheme.colors.primary, '#FFCC00');

    applyPikachuTheme('light');
    assert.strictEqual(lightTheme.colors.primary, '#EE1515');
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

    // Must have symmetrical rolesRow with minWidth: 0 to prevent blowout and right clipping
    assert.ok(
      content.includes('rolesRow: {\n    flexDirection: \'row\',\n    gap: 8,\n    width: \'100%\',\n    alignSelf: \'stretch\',\n    minHeight: 88,\n    overflow: \'visible\','),
      'rolesRow must have gap: 8, minHeight: 88, overflow: visible',
    );
    assert.ok(
      content.includes('minWidth: 0'),
      'roleCard must use minWidth: 0 to enable flex distribution without clipping on right',
    );

    // Must use borderWidth: 2 consistently across focusable items in settings
    const border2Items = [
      'invertThemeButtonInner',
      'pikachuButtonInner',
      'wrenchButtonInner',
      'buttonInnerFocused',
      'roleCardInner',
      'roleCardInnerFocused',
      'hexInputInner',
      'resetThemeButtonInner',
      'pillButton',
      'actionButtonPrimary',
      'actionButtonSecondary',
      'actionButtonDanger',
    ];
    for (const item of border2Items) {
      const regex = new RegExp(`${item}:\\s*\\{[^\\}]*borderWidth:\\s*2`, 's');
      assert.ok(
        regex.test(content),
        `SettingsScreen style ${item} must have borderWidth: 2 for crisp focus feedback`,
      );
    }
  });

  it('should verify SettingsScreen stepped slider bars for video quality and history retention', () => {
    const settingsPath = path.resolve(process.cwd(), 'src/screens/settings/index.tsx');
    assert.ok(fs.existsSync(settingsPath), 'settings/index.tsx must exist');
    const content = readSettingsContent();

    // Stepped slider container and track styles
    assert.ok(content.includes('stepperContainer: {'), 'Must define stepperContainer');
    assert.ok(content.includes('stepperTrackBackground: {'), 'Must define stepperTrackBackground');
    assert.ok(content.includes('stepperTrackFill: {'), 'Must define stepperTrackFill');
    assert.ok(content.includes('stepperRow: {'), 'Must define stepperRow');
    assert.ok(content.includes('stepperIndicator: {'), 'Must define stepperIndicator');

    // Quality steps matching spec
    assert.ok(content.includes("title: 'AUTO'"), 'Must include AUTO quality step');
    assert.ok(content.includes("title: '480P'"), 'Must include 480P quality step');
    assert.ok(content.includes("title: '720P'"), 'Must include 720P quality step');
    assert.ok(content.includes("title: '1080P...MASSIMA'"), 'Must include 1080P...MASSIMA quality step');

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
});

