import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Player Modular Components & TV Leanback Architecture', () => {
  it('should verify PlayerOSDControls layout, controls, and single-line title scaling', () => {
    const osdPath = path.resolve(
      process.cwd(),
      'src/screens/player/components/PlayerOSDControls.tsx',
    );
    const content = fs.readFileSync(osdPath, 'utf8');

    // Export check
    assert.ok(
      content.includes('export const PlayerOSDControls'),
      'PlayerOSDControls component must be exported',
    );
    assert.ok(
      content.includes('export interface PlayerOSDControlsProps'),
      'PlayerOSDControlsProps interface must be exported',
    );

    // Single-line title scaling per AGENTS.md rule 10
    assert.ok(
      content.includes('numberOfLines={1}'),
      'Anime title in PlayerOSDControls must have numberOfLines={1}',
    );
    assert.ok(
      content.includes('adjustsFontSizeToFit'),
      'Anime title in PlayerOSDControls must specify adjustsFontSizeToFit',
    );
    assert.ok(
      content.includes('minimumFontScale={0.5}'),
      'Anime title in PlayerOSDControls must have minimumFontScale={0.5}',
    );
    assert.ok(
      content.includes('titlesBox'),
      'PlayerOSDControls must render titlesBox container',
    );

    // Horizontal bottom controls row for D-pad navigation
    assert.ok(
      content.includes('<SpatialNavigationView direction="horizontal" style={styles.bottomControlsRow}>'),
      'PlayerOSDControls must wrap bottom controls in horizontal SpatialNavigationView',
    );

    // Bottom controls sections
    assert.ok(
      content.includes('bottomControlsLeft'),
      'PlayerOSDControls must include bottomControlsLeft',
    );
    assert.ok(
      content.includes('ArrowLeft'),
      'PlayerOSDControls must render ArrowLeft in bottomControlsLeft for back navigation',
    );
    assert.ok(
      content.includes('bottomControlsCenter'),
      'PlayerOSDControls must include bottomControlsCenter for transport buttons',
    );
    assert.ok(
      content.includes('onRewind &&') && content.includes('<Rewind'),
      'PlayerOSDControls must render Rewind button in bottomControlsCenter',
    );
    assert.ok(
      content.includes('onFastForward &&') && content.includes('<FastForward'),
      'PlayerOSDControls must render FastForward button in bottomControlsCenter',
    );
    assert.ok(
      content.includes('bottomControlsRight'),
      'PlayerOSDControls must include bottomControlsRight',
    );
    assert.ok(
      content.includes('onOpenQuickControls &&') && content.includes('Sliders'),
      'PlayerOSDControls must render Sliders button in bottomControlsRight to trigger quick controls',
    );
    assert.ok(
      content.includes('ArrowDown'),
      'PlayerOSDControls must render ArrowDown in bottomControlsRight to trigger drawer',
    );

    // Timeline and pop overlays
    assert.ok(
      content.includes('timelineRow'),
      'PlayerOSDControls must include timelineRow for progress tracking',
    );
    assert.ok(
      content.includes('centerPlayPausePop'),
      'PlayerOSDControls must include centerPlayPausePop animation',
    );
    assert.ok(
      content.includes('seekBadgeContainer'),
      'PlayerOSDControls must include seekBadgeContainer for seek increments',
    );

    // Semantic scrims and chapter tokens without hardcoded rgba
    assert.ok(!content.includes('rgba('), 'PlayerOSDControls must not contain hardcoded rgba literals');
    assert.ok(
      content.includes('theme.colors.scrimStart') &&
        content.includes('theme.colors.scrimMid') &&
        content.includes('theme.colors.scrimEnd'),
      'PlayerOSDControls must use semantic scrim* tokens for header and bottom gradients',
    );
    assert.ok(
      content.includes('theme.colors.chapterOpening') &&
        content.includes('theme.colors.chapterRecap') &&
        content.includes('theme.colors.chapterEnding') &&
        content.includes('theme.colors.chapterPostCredits'),
      'PlayerOSDControls must pass theme chapter* tokens to computeTimelineChapters',
    );
    assert.ok(
      content.includes('theme.colors.textOnPrimary'),
      'PlayerOSDControls Play/Pause icon must use theme.colors.textOnPrimary on primary background',
    );
  });

  it('should verify PlayerEpisodesDrawer dynamic LRUD order, 16:9 preview inspector, and noOuterBorderFocused', () => {
    const drawerPath = path.resolve(
      process.cwd(),
      'src/screens/player/components/PlayerEpisodesDrawer.tsx',
    );
    const content = fs.readFileSync(drawerPath, 'utf8');

    // Export check
    assert.ok(
      content.includes('export const PlayerEpisodesDrawer'),
      'PlayerEpisodesDrawer component must be exported',
    );
    assert.ok(
      content.includes('export interface PlayerEpisodesDrawerProps'),
      'PlayerEpisodesDrawerProps interface must be exported',
    );

    // Vertical container key (static per AGENTS.md rule 16 or batch key)
    assert.ok(
      content.includes('key="drawer-vertical-container"') ||
        content.includes('key={`drawer-vertical-batch-${safeDrawerBatchIndex}`}'),
      'PlayerEpisodesDrawer must use vertical container key',
    );

    // Horizontal SpatialNavigationView for drawer episodes row
    assert.ok(
      content.includes('<SpatialNavigationView direction="horizontal" style={styles.drawerEpisodesRow}>'),
      'PlayerEpisodesDrawer must wrap episodes in horizontal SpatialNavigationView',
    );

    // Close button in drawer header
    assert.ok(
      content.includes('drawerCloseIconBtn'),
      'PlayerEpisodesDrawer must include drawerCloseIconBtn in header',
    );
    assert.ok(
      content.includes('ArrowUp'),
      'PlayerEpisodesDrawer must render ArrowUp icon in close button',
    );

    // 16:9 preview showcase section
    assert.ok(
      content.includes('drawerPreviewSection'),
      'PlayerEpisodesDrawer must include drawerPreviewSection',
    );
    assert.ok(
      content.includes('drawerPreviewThumb'),
      'PlayerEpisodesDrawer must render drawerPreviewThumb',
    );
    assert.ok(
      content.includes('drawerPreviewTitle'),
      'PlayerEpisodesDrawer must render drawerPreviewTitle',
    );
    assert.ok(
      content.includes('adjustsFontSizeToFit') && content.includes('minimumFontScale={0.5}'),
      'PlayerEpisodesDrawer title must support adjustsFontSizeToFit and minimumFontScale={0.5}',
    );
    assert.ok(
      content.includes('seriesFallbackThumbnail'),
      'PlayerEpisodesDrawer must support seriesFallbackThumbnail for episode cover fallbacks',
    );
    assert.ok(
      content.includes('drawerPreviewSynopsis'),
      'PlayerEpisodesDrawer must render drawerPreviewSynopsis',
    );

    // Double focus border prevention per AGENTS.md rule 8
    assert.ok(
      content.includes('focusedStyle={styles.noOuterBorderFocused}'),
      'PlayerEpisodesDrawer must pass noOuterBorderFocused to TVFocusable episode cards',
    );

    // Continuous carousel replaces batch pagination per AGENTS.md rule 12
    assert.ok(
      content.includes('SpatialNavigationScrollView') &&
        content.includes('export const CARD_SLOT = 196;'),
      'PlayerEpisodesDrawer must export CARD_SLOT = 196 for continuous 184px card + 12px gap carousel',
    );
  });

  it('should verify PlayerQuickControls single-row playback speed selector and down-arrow close hint', () => {
    const quickPath = path.resolve(
      process.cwd(),
      'src/screens/player/components/PlayerQuickControls.tsx',
    );
    const content = fs.readFileSync(quickPath, 'utf8');

    // Export check
    assert.ok(
      content.includes('export const PlayerQuickControls'),
      'PlayerQuickControls component must be exported',
    );
    assert.ok(
      content.includes('export interface PlayerQuickControlsProps'),
      'PlayerQuickControlsProps interface must be exported',
    );

    // Playback rate selector
    assert.ok(
      content.includes('VELOCITÀ RIPRODUZIONE') && content.includes('[0.75, 1.0, 1.25, 1.5, 2.0]'),
      'PlayerQuickControls must render playback speed selector with standard rates',
    );

    // Visual indication showing pressing DOWN closes it
    assert.ok(
      content.includes('CaretDown') &&
        (content.includes('PREMI GIÙ PER CHIUDERE') || content.includes('GIÙ PER CHIUDERE')),
      'PlayerQuickControls must render down arrow symbol/icon and hint to indicate pressing DOWN closes it',
    );

    // Horizontal SpatialNavigationView single row
    assert.ok(
      content.includes('<SpatialNavigationView direction="horizontal" style={styles.quickRow}>'),
      'PlayerQuickControls must wrap action buttons in horizontal SpatialNavigationView',
    );
  });

  it('should verify PlayerEndingModal smart banner and countdown modal with horizontal actions', () => {
    const endingPath = path.resolve(
      process.cwd(),
      'src/screens/player/components/PlayerEndingModal.tsx',
    );
    const content = fs.readFileSync(endingPath, 'utf8');

    // Export check
    assert.ok(
      content.includes('export const PlayerEndingModal'),
      'PlayerEndingModal component must be exported',
    );
    assert.ok(
      content.includes('export interface PlayerEndingModalProps'),
      'PlayerEndingModalProps interface must be exported',
    );

    // Smart ending banner
    assert.ok(
      content.includes('showSmartEndingBanner && nextEpisode'),
      'PlayerEndingModal must conditionally display smart ending banner',
    );
    assert.ok(
      content.includes('<SpatialNavigationView direction="horizontal" style={styles.endingBannerActions}>'),
      'PlayerEndingModal banner actions must be wrapped in horizontal SpatialNavigationView',
    );
    assert.ok(
      content.includes('Riproduci Ora'),
      'PlayerEndingModal banner must have Riproduci Ora action',
    );

    // Auto-countdown modal
    assert.ok(
      content.includes('autoCountdown !== null && nextEpisode'),
      'PlayerEndingModal must conditionally display auto-countdown modal',
    );
    assert.ok(
      content.includes('<SpatialNavigationView direction="horizontal" style={styles.countdownActions}>'),
      'PlayerEndingModal countdown actions must be wrapped in horizontal SpatialNavigationView',
    );
    assert.ok(
      content.includes('Riproduci Subito'),
      'PlayerEndingModal countdown must have Riproduci Subito action',
    );
    assert.ok(
      content.includes('Annulla'),
      'PlayerEndingModal countdown must have Annulla action',
    );
  });

  it('should verify PlayerErrorOverlay vertical wrap, handleRetry, and conditional server retry', () => {
    const errorPath = path.resolve(
      process.cwd(),
      'src/screens/player/components/PlayerErrorOverlay.tsx',
    );
    const content = fs.readFileSync(errorPath, 'utf8');

    // Export check
    assert.ok(
      content.includes('export const PlayerErrorOverlay'),
      'PlayerErrorOverlay component must be exported',
    );
    assert.ok(
      content.includes('export interface PlayerErrorOverlayProps'),
      'PlayerErrorOverlayProps interface must be exported',
    );

    // Vertical spatial navigation container per AGENTS.md rule 13
    assert.ok(
      content.includes('<SpatialNavigationView direction="vertical" style={styles.errorOverlay}>'),
      'PlayerErrorOverlay must be wrapped in vertical SpatialNavigationView',
    );

    // Horizontal actions row
    assert.ok(
      content.includes('<SpatialNavigationView direction="horizontal" style={styles.errorActionsRow}>'),
      'PlayerErrorOverlay actions must be wrapped in horizontal SpatialNavigationView',
    );

    // Retry button with handleRetry
    assert.ok(
      content.includes('onSelect={handleRetry}'),
      'PlayerErrorOverlay retry button must invoke handleRetry',
    );

    // Conditional alternative server button (AGENTS.md rule 14)
    assert.ok(
      content.includes('detailServers.length > 1'),
      'PlayerErrorOverlay alternative server button rendered only if detailServers.length > 1',
    );

    // Back button
    assert.ok(
      content.includes('onSelect={onBack}'),
      'PlayerErrorOverlay must include back button invoking onBack',
    );
  });

  it('should verify player.styles.ts headroom formulas, 2px borders, noOuterBorderFocused, and Step 8 960x540dp rework', () => {
    const stylesPath = path.resolve(
      process.cwd(),
      'src/screens/player/player.styles.ts',
    );
    const content = fs.readFileSync(stylesPath, 'utf8');

    // Headroom check per AGENTS.md rule 4: minHeight >= itemHeight * 1.05 + 6px
    // drawerEpCard: height: 104 -> 104 * 1.05 + 6 = 115.2 -> drawerEpisodesRow minHeight must be >= 115.2
    const cardHeightMatch = content.match(/drawerEpCard:\s*\{[^}]*height:\s*(\d+)/s);
    assert.ok(cardHeightMatch, 'drawerEpCard must specify a numeric height');
    const cardHeight = parseInt(cardHeightMatch[1], 10);
    assert.strictEqual(cardHeight, 104, 'drawerEpCard height must be 104 for 960x540dp rework');

    const rowMinHeightMatch = content.match(/drawerEpisodesRow:\s*\{[^}]*minHeight:\s*(\d+)/s);
    assert.ok(rowMinHeightMatch, 'drawerEpisodesRow must specify a numeric minHeight');
    const rowMinHeight = parseInt(rowMinHeightMatch[1], 10);
    assert.strictEqual(rowMinHeight, 116, 'drawerEpisodesRow minHeight must be 116');

    const requiredMinHeight = cardHeight * 1.05 + 6;
    assert.ok(
      rowMinHeight >= requiredMinHeight,
      `drawerEpisodesRow minHeight (${rowMinHeight}) must be >= required headroom (${requiredMinHeight}) for item height ${cardHeight}`,
    );

    // ScrollView overflow visible and compact height
    assert.ok(
      content.includes("drawerScrollView: {\n    height: 122,\n    overflow: 'visible',"),
      'drawerScrollView must have height: 122 and overflow visible',
    );

    // noOuterBorderFocused definition
    assert.ok(
      content.includes("noOuterBorderFocused: {\n    borderWidth: 0,\n    backgroundColor: 'transparent',"),
      'player.styles.ts must define noOuterBorderFocused with borderWidth 0 and transparent background',
    );

    // Zero border on drawerEpCard to prevent box model jitter with noOuterBorderFocused
    assert.ok(
      content.includes("drawerEpCard: {\n    width: 184,\n    height: 104,\n    borderWidth: 0,\n    borderColor: 'transparent',"),
      'drawerEpCard must be 184x104 with borderWidth 0 on outer container',
    );

    // 2px border on inner card
    assert.ok(
      content.includes("drawerEpInner: {\n    flex: 1,\n    borderRadius: theme.radius.md,\n    overflow: 'hidden',\n    backgroundColor: theme.colors.surface,\n    borderWidth: 2,\n    borderColor: 'transparent',"),
      'drawerEpInner must have constant borderWidth 2 to prevent sub-pixel jitter on focus',
    );

    // OSD, Drawer, Quick Controls & Modals 960x540dp rework dimensions
    assert.ok(
      /topHeaderGradient:\s*\{[^}]*height:\s*84/s.test(content),
      'topHeaderGradient must compact to height: 84',
    );
    assert.ok(
      /animeTitleText:\s*\{[^}]*fontSize:\s*20/s.test(content),
      'animeTitleText base fontSize must be 20',
    );
    assert.ok(
      /episodeSubtitleText:\s*\{[^}]*fontSize:\s*12/s.test(content),
      'episodeSubtitleText fontSize must be 12',
    );
    assert.ok(
      /playPauseButton:\s*\{[^}]*width:\s*44,\s*height:\s*44/s.test(content),
      'playPauseButton must be 44x44',
    );
    assert.ok(
      /iconButton:\s*\{[^}]*width:\s*36,\s*height:\s*36/s.test(content),
      'iconButton must be 36x36',
    );
    assert.ok(
      /drawerInner:\s*\{[^}]*minHeight:\s*315/s.test(content),
      'drawerInner minHeight must be 315 (~58% viewport)',
    );
    assert.ok(
      /drawerPreviewSection:\s*\{[^}]*height:\s*88/s.test(content),
      'drawerPreviewSection height must be 88',
    );
    assert.ok(
      /drawerPreviewThumbContainer:\s*\{[^}]*width:\s*152,\s*height:\s*86/s.test(content),
      'drawerPreviewThumbContainer must be 152x86',
    );
    assert.ok(
      /countdownModal:\s*\{[^}]*borderColor:\s*theme\.colors\.borderSubtle[^}]*padding:\s*24[^}]*minWidth:\s*380/s.test(content),
      'countdownModal must have minWidth: 380, padding: 24, borderColor: borderSubtle',
    );
    assert.ok(
      /smartEndingBanner:\s*\{[^}]*borderColor:\s*theme\.colors\.borderSubtle[^}]*padding:\s*16[^}]*maxWidth:\s*360/s.test(content),
      'smartEndingBanner must have maxWidth: 360, padding: 16, borderColor: borderSubtle',
    );
    assert.ok(
      /skipPromptPill:\s*\{[^}]*backgroundColor:\s*theme\.colors\.scrimStrong/s.test(content) &&
        /skipPromptText:\s*\{[^}]*color:\s*theme\.colors\.text/s.test(content),
      'skipPromptPill and skipPromptText must use semantic scrimStrong and theme.colors.text tokens',
    );

    // Monospace + CAPS LOCK compliance across player text styles
    const textStyles = [
      'bufferingText',
      'errorTitle',
      'errorSubtitle',
      'seekBadgeText',
      'seekChapterBadgeText',
      'resumeToastText',
      'animeTitleText',
      'episodeSubtitleText',
      'timeLabel',
      'keyText',
      'hintText',
      'endingBannerTitle',
      'endingBannerSubtitle',
      'endingPlayNextText',
      'endingDismissText',
      'countdownTitle',
      'countdownSubtitle',
      'countdownPrimaryBtnText',
      'countdownBtnText',
      'drawerPreviewTitle',
      'drawerPreviewSynopsis',
      'drawerTitle',
      'drawerEpNumber',
      'drawerEpCurrentText',
      'quickCloseHintText',
      'quickBtnText',
      'actionText',
      'skipPromptText',
    ];
    for (const styleName of textStyles) {
      const match = content.match(new RegExp(`  ${styleName}: \\{[\\s\\S]*?\\n  \\},`));
      assert.ok(match, `Style ${styleName} must exist in player.styles.ts`);
      assert.ok(
        match[0].includes('fontFamily: theme.typography.fontFamily'),
        `${styleName} must propagate fontFamily: theme.typography.fontFamily`,
      );
      assert.ok(
        match[0].includes("textTransform: 'uppercase'"),
        `${styleName} must enforce textTransform: 'uppercase'`,
      );
    }

    // Unistyles theme tokens & zero hardcoded rgba/hex check across src/
    assert.ok(
      content.includes('backgroundColor: theme.colors.success'),
      'player.styles.ts must use theme.colors.success for resumeToast',
    );
    assert.ok(!content.includes('rgba('), 'player.styles.ts must not contain hardcoded rgba literals');
    assert.ok(!content.includes('#FFFFFF'), 'player.styles.ts must not contain hardcoded #FFFFFF');

    const srcDir = path.resolve(process.cwd(), 'src');
    const collectTsFiles = (dir: string): string[] => {
      const files: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...collectTsFiles(full));
        } else if (/\.(ts|tsx)$/.test(entry.name)) {
          files.push(full);
        }
      }
      return files;
    };
    const unistylesPath = path.resolve(srcDir, 'theme/unistyles.ts');
    const playerDir = path.resolve(srcDir, 'screens/player');
    for (const file of collectTsFiles(srcDir)) {
      if (file === unistylesPath) continue;
      const src = fs.readFileSync(file, 'utf8');
      assert.ok(
        !src.includes('rgba('),
        `Found disallowed hardcoded rgba( outside unistyles.ts in ${path.relative(process.cwd(), file)}`,
      );
      if (file.startsWith(playerDir)) {
        const withoutShadowBlack = src.replace(/shadowColor:\s*'#000000'/g, '');
        const hexMatches = withoutShadowBlack.match(/#[0-9A-Fa-f]{3,8}\b/g);
        assert.ok(
          !hexMatches,
          `Found disallowed hex literal(s) ${hexMatches?.join(', ')} in ${path.relative(process.cwd(), file)}`,
        );
      }
    }
  });

  it('should verify barrel exports from components/index.ts', () => {
    const indexPath = path.resolve(
      process.cwd(),
      'src/screens/player/components/index.ts',
    );
    const content = fs.readFileSync(indexPath, 'utf8');

    const expectedExports = [
      'PlayerOSDControls',
      'PlayerEpisodesDrawer',
      'PlayerQuickControls',
      'PlayerEndingModal',
      'PlayerErrorOverlay',
    ];

    for (const exp of expectedExports) {
      assert.ok(
        content.includes(`./${exp}`),
        `components/index.ts must export ./${exp}`,
      );
    }
  });
});

