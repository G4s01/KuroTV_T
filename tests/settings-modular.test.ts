import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { AppStorage } from '../src/services/storage';

describe('Settings Modular Components & Leanback Precision', () => {
  it('should verify QualitySection has been removed from settings components', () => {
    const qualityPath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/QualitySection.tsx',
    );
    assert.strictEqual(
      fs.existsSync(qualityPath),
      false,
      'QualitySection.tsx must be removed',
    );

    const settingsIndexPath = path.resolve(
      process.cwd(),
      'src/screens/settings/index.tsx',
    );
    const settingsContent = fs.readFileSync(settingsIndexPath, 'utf8');
    assert.ok(
      !settingsContent.includes('QualitySection') && !settingsContent.includes('handleSelectQuality'),
      'SettingsScreen must not import or render QualitySection',
    );
  });

  it('should verify RetentionSection provides two separate card sections for watch and search history with left-aligned steppers and standalone trash buttons', () => {
    const retentionPath = path.resolve(
      process.cwd(),
      'src/screens/settings/components/RetentionSection.tsx',
    );
    const content = fs.readFileSync(retentionPath, 'utf8');
    const historyPagePath = path.resolve(
      process.cwd(),
      'src/screens/settings/pages/HistoryPage.tsx',
    );
    const historyPageContent = fs.readFileSync(historyPagePath, 'utf8');

    // Two separate cardSection parts rendered by RetentionSection (not wrapped in a single cardSection in HistoryPage)
    assert.ok(
      !historyPageContent.includes('styles.cardSection'),
      'HistoryPage must not wrap both histories inside a single cardSection',
    );
    assert.ok(
      content.includes('style={styles.cardSection}') &&
        content.includes('key="watch-history-card"') &&
        content.includes('key="search-history-card"'),
      'RetentionSection must render two separate cardSection cards for watch and search history',
    );

    // History and Search History clearing trash buttons
    assert.ok(content.includes('onClearHistory'), 'RetentionSection must expose onClearHistory prop');
    assert.ok(content.includes('onClearSearchHistory'), 'RetentionSection must expose onClearSearchHistory prop');
    assert.ok(content.includes('title="CRONOLOGIA VISIONI"'), 'RetentionSection must title first card CRONOLOGIA VISIONI');
    assert.ok(content.includes('title="CRONOLOGIA RICERCHE"'), 'RetentionSection must title second card CRONOLOGIA RICERCHE');
    assert.ok(content.includes('<SettingsStepper'), 'RetentionSection must use shared left-aligned SettingsStepper');
    assert.ok(content.includes('Trash'), 'RetentionSection must render Trash icon');
    assert.ok(content.includes('retentionTrashButton'), 'RetentionSection must use retentionTrashButton style');

    const expectedSteps = [
      "{ days: -1, title: 'OFF', subLabel: 'DISATTIVATA' }",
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

    assert.ok(
      content.includes('searchRetentionSteps'),
      'RetentionSection must export searchRetentionSteps for CRONOLOGIA RICERCHE',
    );
    assert.ok(
      content.includes('onSelectSearchRetention'),
      'RetentionSection must expose onSelectSearchRetention callback',
    );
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

    // Multi-row section must be enclosed in vertical SpatialNavigationView inside Group 4
    assert.ok(
      content.includes('<SpatialNavigationView direction="vertical" style={styles.groupSubSection}>'),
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

  it('should verify SearchSection, SearchSettingsPage, and settings/search route have been removed', () => {
    const root = process.cwd();
    assert.strictEqual(
      fs.existsSync(path.resolve(root, 'src/screens/settings/components/SearchSection.tsx')),
      false,
      'SearchSection.tsx must be removed',
    );
    assert.strictEqual(
      fs.existsSync(path.resolve(root, 'src/screens/settings/pages/SearchSettingsPage.tsx')),
      false,
      'SearchSettingsPage.tsx must be removed',
    );
    assert.strictEqual(
      fs.existsSync(path.resolve(root, 'src/app/settings/search.tsx')),
      false,
      'src/app/settings/search.tsx must be removed',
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
      'pillButton',
      'customPillSelect',
      'customPillEdit',
      'actionButtonSecondary',
      'actionButtonDanger',
      'updateButton',
      'retentionTrashButton',
    ];

    for (const item of zeroBorderItems) {
      const regex = new RegExp(`${item}:\\s*\\{[^\\}]*borderWidth:\\s*0`, 's');
      assert.ok(
        regex.test(content),
        `settings.styles.ts ${item} must have borderWidth: 0 on outer container to prevent box-model jitter with noOuterBorderFocused`,
      );
    }

    // Dead manifestUrl* and bulky iconCircle styles must be removed
    assert.ok(!content.includes('manifestUrl'), 'settings.styles.ts must remove dead manifestUrl* styles');
    assert.ok(!content.includes('iconCircle'), 'settings.styles.ts must remove bulky iconCircle style');

    // Glass surfaces, borderSubtle, and fontFamily propagation
    assert.ok(content.includes('theme.colors.surfaceGlass'), 'settings.styles.ts must use theme.colors.surfaceGlass');
    assert.ok(content.includes('theme.colors.borderSubtle'), 'settings.styles.ts must use theme.colors.borderSubtle');
    assert.ok(content.includes('theme.typography.fontFamily'), 'settings.styles.ts must propagate theme.typography.fontFamily');

    // Text styles missing uppercase previously must now include textTransform: "uppercase"
    for (const textStyle of [
      'versionAppTitle',
      'versionStatusText',
      'changelogText',
      'kuroSyncInfoValue',
      'kuroSyncCountdownText',
      'kuroSyncVerifyUrlText',
    ]) {
      const regex = new RegExp(`${textStyle}:\\s*\\{[^\\}]*textTransform:\\s*["']uppercase["']`, 's');
      assert.ok(regex.test(content), `${textStyle} must define textTransform: "uppercase"`);
    }

    // TextInput styles must preserve free case (AGENTS.md Rule 2.5)
    for (const inputStyle of ['customDomainTextInput', 'kuroSyncTextInput', 'hexTextInput']) {
      const block = content.match(new RegExp(`${inputStyle}:\\s*\\{[^\\}]*\\}`, 's'))?.[0] ?? '';
      assert.ok(!block.includes('textTransform'), `${inputStyle} must not force textTransform`);
    }

    // Action button rows (40px height) must satisfy strict headroom >= 50 (> 40 * 1.05 + 6 = 48)
    for (const rowStyle of ['row', 'rowSpaced', 'versionCardHeader', 'versionHeaderRight']) {
      const match = content.match(new RegExp(`${rowStyle}:\\s*\\{[^\\}]*minHeight:\\s*(\\d+)`, 's'));
      assert.ok(match, `${rowStyle} must define minHeight`);
      assert.ok(Number(match[1]) >= 50, `${rowStyle} minHeight (${match[1]}) must be >= 50 for 40px button headroom`);
    }

    // All 4 settings modals must avoid bulky iconCircle and propagate fontFamily/borderSubtle
    for (const modalRel of [
      'src/screens/settings/color-customizer-modal.tsx',
      'src/screens/settings/components/TvPairingModal.tsx',
      'src/screens/settings/components/SyncMasterLoginModal.tsx',
      'src/screens/settings/components/SyncProfileSwitcherModal.tsx',
    ]) {
      const modalSrc = fs.readFileSync(path.resolve(process.cwd(), modalRel), 'utf8');
      assert.ok(!modalSrc.includes('iconCircle'), `${modalRel} must not use bulky iconCircle`);
      assert.ok(modalSrc.includes('noOuterBorderFocused'), `${modalRel} must pass noOuterBorderFocused to TVFocusable`);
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

    // Settings steppers/sliders must be left-aligned instead of centered
    const stepperRowBlock = content.match(/stepperRow:\s*\{[^}]*\}/s)?.[0] ?? '';
    const stepperItemInnerBlock = content.match(/stepperItemInner:\s*\{[^}]*\}/s)?.[0] ?? '';
    const stepperTitleBlock = content.match(/stepperTitle:\s*\{[^}]*\}/s)?.[0] ?? '';
    const stepperSubLabelBlock = content.match(/stepperSubLabel:\s*\{[^}]*\}/s)?.[0] ?? '';
    assert.ok(
      stepperRowBlock.includes('justifyContent: "flex-start"'),
      'stepperRow must left-align steps via justifyContent: "flex-start"',
    );
    assert.ok(
      stepperItemInnerBlock.includes('alignItems: "flex-start"'),
      'stepperItemInner must left-align step indicator and labels via alignItems: "flex-start"',
    );
    assert.ok(
      stepperTitleBlock.includes('textAlign: "left"') && stepperSubLabelBlock.includes('textAlign: "left"'),
      'stepperTitle and stepperSubLabel must use textAlign: "left"',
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
      'KuroSyncSection',
      'MalSection',
      'MalSyncSummaryCard',
      'SettingsHeader',
      'SettingsCategoryRow',
      'SettingsStepper',
      'SettingsSubPageShell',
      'AniSkipSection',
      'MirrorSection',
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
    assert.ok(
      !content.includes('QualitySection'),
      'components/index.ts must not export QualitySection',
    );
    assert.ok(
      !content.includes('SearchSection'),
      'components/index.ts must not export SearchSection',
    );
  });

  it('should verify Hub & Spoke Settings architecture, Expo Router stack, live previews, and TV adaptation rules', () => {
    const root = process.cwd();
    const settingsHubPath = path.resolve(root, 'src/screens/settings/index.tsx');
    const hubContent = fs.readFileSync(settingsHubPath, 'utf8');

    // 1. Expo Router settings stack & Spoke routes
    const appSettingsDir = path.resolve(root, 'src/app/settings');
    assert.ok(fs.existsSync(appSettingsDir), 'src/app/settings/ stack directory must exist');
    for (const routeFile of [
      '_layout.tsx',
      'index.tsx',
      'appearance.tsx',
      'playback.tsx',
      'sync.tsx',
      'mal.tsx',
      'source.tsx',
      'history.tsx',
      'about.tsx',
    ]) {
      assert.ok(
        fs.existsSync(path.join(appSettingsDir, routeFile)),
        `src/app/settings/${routeFile} must exist`,
      );
    }
    assert.ok(
      !fs.existsSync(path.join(appSettingsDir, 'search.tsx')),
      'search.tsx must be removed (manual search is the sole mode)',
    );
    assert.ok(
      !fs.existsSync(path.join(appSettingsDir, 'downloads.tsx')),
      'downloads.tsx must be omitted on TV (no offline downloads)',
    );
    assert.ok(
      !fs.existsSync(path.resolve(root, 'src/app/settings.tsx')),
      'Legacy monolithic src/app/settings.tsx must be removed',
    );

    // 2. Hub Hero Card, Section Header, 7 Category Rows & Live Previews
    assert.ok(hubContent.includes('hubHeroWrapper'), 'Hub must render hubHeroWrapper');
    assert.ok(hubContent.includes('hubHeroAvatarInner'), 'Hub hero must render circular avatar');
    assert.ok(hubContent.includes('SINCRONIZZATO') && hubContent.includes('OFFLINE'), 'Hub hero must display sync status');
    assert.ok(hubContent.includes('CAMBIA') && hubContent.includes('ACCEDI'), 'Hub hero must render CAMBIA/ACCEDI quick action');
    assert.ok(hubContent.includes('NUOVO AGGIORNAMENTO DISPONIBILE: V'), 'Hub hero must render conditional update alert banner');
    assert.ok(hubContent.includes('CONFIGURAZIONI &amp; PREFERENZE') || hubContent.includes('CONFIGURAZIONI & PREFERENZE'), 'Hub must display CONFIGURAZIONI & PREFERENZE section header');
    assert.ok(hubContent.includes('useFocusEffect') && hubContent.includes('usePendingUpdate'), 'Hub must refresh previews on focus and pending update');

    for (const catTitle of [
      'APPARENZA',
      'PLAYER',
      'SINCRONIA',
      'MYANIMELIST',
      'SORGENTE',
      'CRONOLOGIA',
      'APPLICAZIONE',
    ]) {
      assert.ok(
        hubContent.includes(`title="${catTitle}"`),
        `Hub must render SettingsCategoryRow for ${catTitle}`,
      );
    }
    assert.ok(
      !hubContent.includes('title="RICERCA"'),
      'Hub must not render RICERCA category row after removing search settings',
    );

    // 3. New Hub & Spoke components adhere to Unistyles-only & noOuterBorderFocused rules
    const stylesContent = fs.readFileSync(
      path.resolve(root, 'src/screens/settings/settings.styles.ts'),
      'utf8',
    );
    for (const compFile of [
      'SettingsHeader.tsx',
      'SettingsCategoryRow.tsx',
      'SettingsSubPageShell.tsx',
      'MalSyncSummaryCard.tsx',
    ]) {
      const compContent = fs.readFileSync(
        path.resolve(root, 'src/screens/settings/components', compFile),
        'utf8',
      );
      assert.ok(!compContent.includes('StyleSheet.create'), `${compFile} must not use StyleSheet.create`);
      assert.ok(!/['"]#[0-9a-fA-F]{3,8}['"]|rgba?\(/.test(compContent), `${compFile} must not hardcode hex or rgba colors`);
    }

    // 4. TV adaptation & safety rules across all settings files
    const allSettingsFiles = [
      settingsHubPath,
      ...fs.readdirSync(path.resolve(root, 'src/screens/settings/pages')).map((f) =>
        path.resolve(root, 'src/screens/settings/pages', f),
      ),
      ...fs.readdirSync(path.resolve(root, 'src/screens/settings/components')).map((f) =>
        path.resolve(root, 'src/screens/settings/components', f),
      ),
    ];
    for (const fpath of allSettingsFiles) {
      const src = fs.readFileSync(fpath, 'utf8');
      assert.ok(!src.includes('Alert.alert'), `${path.basename(fpath)} must never use Alert.alert`);
      assert.ok(!src.includes('NAVBAR DI SISTEMA'), `${path.basename(fpath)} must omit mobile NAVBAR DI SISTEMA`);
      assert.ok(!src.includes('BatterySettingsCard'), `${path.basename(fpath)} must omit mobile BatterySettingsCard`);
      assert.ok(!src.includes('PlayerTapDelay'), `${path.basename(fpath)} must omit mobile PlayerTapDelay`);
      assert.ok(!src.includes('QrScannerModal'), `${path.basename(fpath)} must omit mobile camera QrScannerModal`);
    }

    // 5. HistoryPage & AboutPage TVConfirmModal + AniSkip conditional rules + Updater inline states
    const historyPageContent = fs.readFileSync(
      path.resolve(root, 'src/screens/settings/pages/HistoryPage.tsx'),
      'utf8',
    );
    assert.ok(historyPageContent.includes('clearHistory') && historyPageContent.includes('clearSearchHistory'));
    assert.ok(historyPageContent.includes('<TVConfirmModal'));

    const playbackPageContent = fs.readFileSync(
      path.resolve(root, 'src/screens/settings/pages/PlaybackPage.tsx'),
      'utf8',
    );
    assert.ok(playbackPageContent.includes('AUTOPLAY PROSSIMO'));

    const aniSkipContent = fs.readFileSync(
      path.resolve(root, 'src/screens/settings/components/AniSkipSection.tsx'),
      'utf8',
    );
    assert.ok(aniSkipContent.includes("settings.mode === 'manual'"), 'AniSkipSection must hide duration when mode !== manual');
    assert.ok(aniSkipContent.includes("settings.mode !== 'disabled'"), 'AniSkipSection must hide intervals when mode === disabled');
    assert.ok(aniSkipContent.includes("mode: 'disabled'"), 'AniSkipSection must reset mode to disabled when all intervals are toggled off');

    const updaterContent = fs.readFileSync(
      path.resolve(root, 'src/screens/settings/components/UpdaterSection.tsx'),
      'utf8',
    );
    assert.ok(updaterContent.includes('ARCHITETTURA') && updaterContent.includes('com.kurotv.app'));
    assert.ok(updaterContent.includes('CHANGELOG') || updaterContent.includes('NOTE DI RILASCIO'));
    assert.ok(updaterContent.includes('INSTALLA ORA') && updaterContent.includes('RIPROVA'));
    assert.ok(
      /hubHeroInfo:\s*\{[^}]*minWidth:\s*0/s.test(stylesContent) &&
        /hubHeroProfileName:\s*\{[^}]*flexShrink:\s*1/s.test(stylesContent) &&
        /updateButtonTextAvailable:\s*\{[^}]*theme\.colors\.textOnPrimary/s.test(stylesContent) &&
        updaterContent.includes('theme.colors.textOnPrimary'),
      'Hub hero text truncation and Updater textOnPrimary contrast must be preserved',
    );
  });

  it('should persist and clear searchHistoryRetentionDays via AppStorage for RetentionSection dual timeline', () => {
    AppStorage.clearAll();
    try {
      AppStorage.addSearchHistory('Attack on Titan');
      assert.strictEqual(AppStorage.getSearchHistory().length, 1);

      for (const days of [-1, 30, 60, 90, 0] as const) {
        AppStorage.setSearchHistoryRetentionDays(days);
        assert.strictEqual(AppStorage.getSearchHistoryRetentionDays(), days);
        if (days === -1) {
          assert.strictEqual(AppStorage.isSearchHistoryEnabled(), false);
          assert.strictEqual(AppStorage.getSearchHistory().length, 0);
        }
      }

      AppStorage.setSearchHistoryRetentionDays(90);
      AppStorage.addSearchHistory('Frieren');
      assert.ok(AppStorage.getSearchHistory().some((i) => i.query === 'Frieren'));

      AppStorage.clearSearchHistory();
      assert.strictEqual(AppStorage.getSearchHistory().length, 0);
    } finally {
      AppStorage.clearAll();
    }
  });
});
