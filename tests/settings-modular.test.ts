import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Settings Modular Components & Leanback Precision', () => {
  it('should verify QualitySection provides all 5 PreferredQuality steps including 360p', () => {
    const qualityPath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/QualitySection.tsx',
    );
    const content = fs.readFileSync(qualityPath, 'utf8');

    const expectedQualities = [
      "{ quality: 'auto', title: 'AUTO', subLabel: 'ADATTIVA' }",
      "{ quality: '360p', title: '360P', subLabel: 'SD' }",
      "{ quality: '480p', title: '480P', subLabel: 'SD' }",
      "{ quality: '720p', title: '720P', subLabel: 'HD' }",
      "{ quality: '1080p', title: '1080P...MASSIMA', subLabel: 'FHD' }",
    ];

    for (const step of expectedQualities) {
      assert.ok(
        content.includes(step),
        `QualitySection must define qualityStep: ${step}`,
      );
    }
  });

  it('should verify RetentionSection provides all 5 retention steps, CRONOLOGIA title, and standalone trash button for history clearing', () => {
    const retentionPath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/RetentionSection.tsx',
    );
    const content = fs.readFileSync(retentionPath, 'utf8');

    // Section title
    assert.ok(content.includes('>CRONOLOGIA<'), 'RetentionSection must have CRONOLOGIA title');

    // History clearing trash button
    assert.ok(content.includes('onClearHistory'), 'RetentionSection must expose onClearHistory prop');
    assert.ok(content.includes('Trash'), 'RetentionSection must render Trash icon');
    assert.ok(content.includes('retentionTrashButton'), 'RetentionSection must use retentionTrashButton style');

    const expectedSteps = [
      "{ days: 30, title: '30 GG', subLabel: '1 MESE' }",
      "{ days: 60, title: '60 GG', subLabel: '2 MESI' }",
      "{ days: 90, title: '90 GG', subLabel: '3 MESI' }",
      "{ days: 180, title: '180 GG', subLabel: '6 MESI' }",
      "{ days: 0, title: 'ILLIMITATA', subLabel: 'NESSUNA SCADENZA' }",
    ];

    for (const step of expectedSteps) {
      assert.ok(
        content.includes(step),
        `RetentionSection must define retentionStep: ${step}`,
      );
    }
  });

  it('should verify MirrorSection official TLDs and domain sanitization rules', () => {
    const mirrorPath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/MirrorSection.tsx',
    );
    const content = fs.readFileSync(mirrorPath, 'utf8');

    assert.ok(
      content.includes("defaultTldList = ['ac', 'so', 'tv']"),
      'MirrorSection must export defaultTldList = [\'ac\', \'so\', \'tv\']',
    );

    // Multi-row section must be enclosed in vertical SpatialNavigationView
    assert.ok(
      content.includes('<SpatialNavigationView direction="vertical" style={styles.cardSection}>'),
      'MirrorSection must wrap rows in vertical SpatialNavigationView for LRUD order',
    );

    // Must strip protocol and path
    assert.ok(
      content.includes('.split("/")[0]') || content.includes(".split('/')[0]"),
      'MirrorSection must strip path segments from custom domain input',
    );

    // Must clear input when removeDomain is invoked
    assert.ok(
      content.includes('setCustomDomainInput("")') || content.includes("setCustomDomainInput('')"),
      'MirrorSection must clear customDomainInput when removing domain',
    );

    // Concise title and subtitle
    assert.ok(
      content.includes('>MIRROR<'),
      'MirrorSection must display concise MIRROR title',
    );
    assert.ok(
      content.includes('>SELEZIONA O INSERISCI MIRROR<') ||
        content.includes('SELEZIONA O INSERISCI MIRROR'),
      'MirrorSection must display concise SELEZIONA O INSERISCI MIRROR subtitle',
    );

    // Extended domain names
    assert.ok(
      content.includes('ANIMEWORLD.AC') &&
        content.includes('ANIMEWORLD.SO') &&
        content.includes('ANIMEWORLD.TV'),
      'MirrorSection buttons must display extended domain names ANIMEWORLD.AC, ANIMEWORLD.SO, ANIMEWORLD.TV',
    );

    // Stylistically integrated edit icon and segmented custom option
    assert.ok(
      content.includes('customSegmentedWrapper') &&
        content.includes('customPillSelect') &&
        content.includes('customPillEdit'),
      'MirrorSection must render segmented custom pill with integrated edit button',
    );
    assert.ok(
      content.includes('PencilSimple'),
      'MirrorSection must render integrated edit pencil icon',
    );
    assert.ok(
      content.includes('onSubmitEditing={handleSaveCustomDomain}'),
      'MirrorSection must submit custom domain directly from software keyboard without redundant action buttons',
    );
  });

  it('should verify SearchSection implements 3-row slider stepper GUI with conditional rows', () => {
    const searchPath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/SearchSection.tsx',
    );
    const content = fs.readFileSync(searchPath, 'utf8');

    assert.ok(
      content.includes('<SpatialNavigationView direction="vertical" style={styles.cardSection}>'),
      'SearchSection must wrap rows in vertical SpatialNavigationView per AGENTS.md Rule 3',
    );

    // Concise title and subtitle
    assert.ok(
      content.includes('>RICERCA<'),
      'SearchSection must display concise RICERCA title',
    );
    assert.ok(
      content.includes('CONFIGURA MODALITÀ E TEMPI DI RICERCA'),
      'SearchSection must display concise subtitle',
    );

    // Row 1: Slider mode steps (auto vs manual)
    assert.ok(
      content.includes('searchModeSteps'),
      'SearchSection must define searchModeSteps slider',
    );
    assert.ok(
      content.includes('title: "AUTOMATICA"') || content.includes("title: 'AUTOMATICA'"),
      'SearchSection row 1 must include AUTOMATICA slider step',
    );
    assert.ok(
      content.includes('title: "MANUALE"') || content.includes("title: 'MANUALE'"),
      'SearchSection row 1 must include MANUALE slider step',
    );

    // Row 2: Min chars slider from 1 to 5 (only if auto)
    assert.ok(
      content.includes('searchMinCharsSteps'),
      'SearchSection must define searchMinCharsSteps slider',
    );
    for (let c = 1; c <= 5; c++) {
      assert.ok(
        content.includes(`chars: ${c}`),
        `SearchSection must include char step ${c}`,
      );
    }

    // Row 3: Debounce ms slider from 250ms to 1500ms in 250ms intervals
    assert.ok(
      content.includes('searchDebounceSteps'),
      'SearchSection must define searchDebounceSteps slider',
    );
    const expectedDebounces = [250, 500, 750, 1000, 1250, 1500];
    for (const ms of expectedDebounces) {
      assert.ok(
        content.includes(`ms: ${ms}`),
        `SearchSection must include debounce step ${ms}`,
      );
    }

    // Conditional rendering: rows 2 and 3 must be gated on searchMode === 'auto'
    assert.ok(
      content.includes('searchMode === "auto"') || content.includes("searchMode === 'auto'"),
      'SearchSection rows 2 and 3 must be conditionally rendered only when searchMode is auto',
    );
  });

  it('should verify StorageSection provides SVUOTA CACHE, RESET DATI APP, and concise subtitle', () => {
    const storagePath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/StorageSection.tsx',
    );
    const content = fs.readFileSync(storagePath, 'utf8');

    assert.ok(!content.includes('CANCELLA CRONOLOGIA'), 'StorageSection must NOT include CANCELLA CRONOLOGIA (moved to RetentionSection)');
    assert.ok(content.includes('SVUOTA CACHE'), 'StorageSection must include SVUOTA CACHE');
    assert.ok(content.includes('RESET DATI APP'), 'StorageSection must include RESET DATI APP');
    assert.ok(content.includes('onResetAppData'), 'StorageSection must expose onResetAppData prop');
    assert.ok(
      content.includes('SVUOTA LA CACHE O RIPRISTINA I DATI'),
      'StorageSection must have concise subtitle',
    );
  });

  it('should verify UpdaterSection provides VERSIONE card layout, AGGIORNA transformation, changelog, and manifest URL', () => {
    const updaterPath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/UpdaterSection.tsx',
    );
    const content = fs.readFileSync(updaterPath, 'utf8');

    // Section title
    assert.ok(content.includes('VERSIONE'), 'UpdaterSection title must be VERSIONE');

    // Wrapped in a card
    assert.ok(content.includes('versionCard'), 'UpdaterSection content must be wrapped in versionCard');

    // Left: version and build
    assert.ok(content.includes('versionAppTitle'), 'Card header must display version');
    assert.ok(content.includes('versionBuildText'), 'Card header must display build');

    // Right: button verifying and transforming to AGGIORNA
    assert.ok(content.includes('VERIFICA'), 'UpdaterSection must include VERIFICA button state');
    assert.ok(content.includes('AGGIORNA'), 'UpdaterSection button must transform to AGGIORNA when update available');

    // Changelog right below header in the same card wrapper
    assert.ok(content.includes('changelogSection'), 'Card must include changelogSection inside same wrapper');
    assert.ok(content.includes('NOTE DI RILASCIO'), 'Card must include changelog title header');

    // Animation / effect for available update
    assert.ok(content.includes('pulseAnim'), 'UpdaterSection must include pulse animation for update available');
    assert.ok(content.includes('updateGlowBorder'), 'UpdaterSection must render animated glow border effect');

    // Update manifest URL is hardcoded in app, UI should not expose manual manifest URL configuration
    assert.ok(!content.includes('SALVA MANIFEST'), 'UpdaterSection must NOT render SALVA MANIFEST button');
    assert.ok(!content.includes('MANIFEST URL:'), 'UpdaterSection must NOT render MANIFEST URL input');
  });

  it('should verify AppearanceSection autoFocus stability without focus hijacking on Wrench toggle', () => {
    const appearancePath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/AppearanceSection.tsx',
    );
    const content = fs.readFileSync(appearancePath, 'utf8');

    // Invert theme button must have static autoFocus, not dynamic !isCustomizing
    assert.ok(
      !content.includes('autoFocus={!isCustomizing}'),
      'AppearanceSection must NOT dynamically toggle autoFocus on invertThemeButton',
    );
    assert.ok(
      content.includes('autoFocus\n          onSelect={handleToggleDefaultTheme}'),
      'AppearanceSection must provide static autoFocus on invertThemeButton for initial screen focus',
    );

    // Role card must not dynamically steal focus when isCustomizing becomes true
    assert.ok(
      !content.includes('autoFocus={isCustomizing && role.key === selectedRoleKey}'),
      'AppearanceSection must NOT hijack focus to role card on wrench toggle',
    );
  });

  it('should verify settings.styles.ts eliminates box-model shifts on items using noOuterBorderFocused', () => {
    const stylesPath = path.resolve(
      process.cwd(),
      'src/screens/settings/settings.styles.ts',
    );
    const content = fs.readFileSync(stylesPath, 'utf8');

    // Items whose inner containers render border must have borderWidth: 0 on outer container
    const zeroBorderItems = [
      'stepperItemFocusable',
      'customDomainInputContainer',
      'saveDomainButton',
      'removeDomainButton',
      'manifestUrlInputContainer',
    ];

    for (const item of zeroBorderItems) {
      const regex = new RegExp(`${item}:\\s*\\{[^\\}]*borderWidth:\\s*0`, 's');
      assert.ok(
        regex.test(content),
        `settings.styles.ts ${item} must have borderWidth: 0 on outer container to prevent box-model jitter with noOuterBorderFocused`,
      );
    }

    // noOuterBorderFocused must zero out shadow and elevation to prevent Android elevation ghost artifacts
    assert.ok(
      content.includes('shadowOpacity: 0') && content.includes('elevation: 0'),
      'noOuterBorderFocused must zero out shadowOpacity and elevation to prevent ghost cards below focused timeline items',
    );

    // stepperItemInner and stepperItemInnerSelected must have transparent background to keep timeline clean
    assert.ok(
      content.includes('stepperItemInnerSelected: {\n    backgroundColor: "transparent"') ||
      content.includes("stepperItemInnerSelected: {\n    backgroundColor: 'transparent'"),
      'stepperItemInnerSelected must have transparent background to prevent unwanted grey box on selected timeline step',
    );
  });

  it('should verify barrel exports from components/index.ts', () => {
    const indexPath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/index.ts',
    );
    const content = fs.readFileSync(indexPath, 'utf8');

    const expectedExports = [
      'AppearanceSection',
      'QualitySection',
      'MirrorSection',
      'SearchSection',
      'RetentionSection',
      'StorageSection',
      'UpdaterSection',
    ];

    for (const exp of expectedExports) {
      assert.ok(
        content.includes(`./${exp}`),
        `components/index.ts must export ./${exp}`,
      );
    }
  });
});
