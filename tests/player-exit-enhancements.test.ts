import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Player Controls, Detail Cleanliness & App Exit Confirmation', () => {
  const playerIndexPath = path.resolve(process.cwd(), 'src/screens/player/index.tsx');
  const playerQuickPath = path.resolve(process.cwd(), 'src/screens/player/components/PlayerQuickControls.tsx');
  const playerOsdPath = path.resolve(process.cwd(), 'src/screens/player/components/PlayerOSDControls.tsx');
  const playerStylesPath = path.resolve(process.cwd(), 'src/screens/player/player.styles.ts');
  const detailHeroPath = path.resolve(process.cwd(), 'src/screens/detail/components/DetailHeroPanel.tsx');
  const detailIndexPath = path.resolve(process.cwd(), 'src/screens/detail/index.tsx');
  const tvSidebarPath = path.resolve(process.cwd(), 'src/screens/tv-sidebar.tsx');
  const tvSidebarComponentPath = path.resolve(process.cwd(), 'src/components/tv-sidebar.tsx');
  const tvScreenPath = path.resolve(process.cwd(), 'src/components/tv-screen.tsx');
  const exitModalPath = path.resolve(process.cwd(), 'src/components/exit-modal.tsx');

  describe('1. Player Quick Controls & OSD Visibility Isolation', () => {
    it('should verify quick controls open and close cleanly without leaking osdVisible', () => {
      const content = fs.readFileSync(playerIndexPath, 'utf8');

      // Opening quick controls with D-pad up must set osdVisible to false
      assert.ok(
        content.includes("setActiveOverlay('quickControls');\n          setOsdVisible(false);"),
        'Opening quick controls via D-pad up must ensure osdVisible is set to false',
      );

      // Closing quick controls with D-pad down must set osdVisible to false
      assert.ok(
        content.includes("activeOverlay === 'quickControls' && (eventType === 'down' || eventType === 'dpadDown')") &&
          content.includes("setActiveOverlay('none');\n          setOsdVisible(false);"),
        'Closing quick controls via D-pad down must ensure osdVisible is set to false to prevent lower OSD flash',
      );

      // Closing quick controls via rate selection must set osdVisible to false
      assert.ok(
        content.includes('handleSelectPlaybackRate') &&
          content.includes("setOsdVisible(false);"),
        'handleSelectPlaybackRate must explicitly set osdVisible to false',
      );

      // Closing quick controls via back action must set osdVisible to false
      assert.ok(
        content.includes("const wasQuick = activeOverlay === 'quickControls';") &&
          content.includes('setOsdVisible(false);'),
        'handleBackAction must set osdVisible to false when closing quick controls',
      );
    });

    it('should verify quick controls elements are centered, equispaced, equivalent in content, and monospace', () => {
      const quickContent = fs.readFileSync(playerQuickPath, 'utf8');
      const stylesContent = fs.readFileSync(playerStylesPath, 'utf8');

      // Content equivalence: all rates formatted as fixed 2 decimal places with x (0.75x, 1.00x, 1.25x, 1.50x, 2.00x)
      assert.ok(
        quickContent.includes('{rate.toFixed(2)}x'),
        'Playback rate labels must be formatted uniformly as {rate.toFixed(2)}x for identical character length',
      );
      assert.ok(
        !quickContent.includes('(Attivo)'),
        'Playback rate text must not append asymmetrical (Attivo) label',
      );

      // Centered row and equispaced with focus scaling headroom
      assert.ok(
        stylesContent.includes("quickRow: {\n    flexDirection: 'row',\n    alignItems: 'center',\n    justifyContent: 'center',\n    gap: theme.spacing.lg,\n    width: '100%',\n    minHeight: 54,\n    overflow: 'visible',"),
        'quickRow must be centered horizontally with equal spacing, minHeight 54, and overflow visible',
      );

      // Compact 960x540dp button width, glass surface, and alignment
      assert.ok(
        stylesContent.includes('quickRateBtn: {') &&
          quickContent.includes('styles.quickRateBtn') &&
          stylesContent.includes('minWidth: 104') &&
          stylesContent.includes('paddingHorizontal: 16') &&
          stylesContent.includes('paddingVertical: 10') &&
          stylesContent.includes('backgroundColor: theme.colors.surfaceGlass') &&
          quickContent.includes('theme.colors.scrimStrong') &&
          stylesContent.includes("alignItems: 'center'") &&
          stylesContent.includes("justifyContent: 'center'"),
        'quickRateBtn must specify minWidth: 104, padding 16x10, surfaceGlass/scrimStrong tokens, and center contents',
      );
      assert.ok(
        !stylesContent.includes('quickQualityBtn') &&
          !stylesContent.includes('quickActionBtn') &&
          !stylesContent.includes('quickServerBtn:'),
        'player.styles.ts must remove dead quickQualityBtn, quickActionBtn, and quickServerBtn styles',
      );

      // Monospace typography via theme.typography.fontFamily
      assert.ok(
        /quickBtnText:\s*\{[^}]*fontSize:\s*13[^}]*fontFamily:\s*theme\.typography\.fontFamily/s.test(stylesContent),
        'quickBtnText must use theme.typography.fontFamily monospace at 13pt across platforms',
      );
    });
  });

  describe('2. Player OSD - Superfluous Controls Removal', () => {
    it('should verify settings button, 10s skip buttons, and back button are omitted from visible OSD', () => {
      const indexContent = fs.readFileSync(playerIndexPath, 'utf8');
      const osdStart = indexContent.indexOf('<PlayerOSDControls');
      const osdEnd = indexContent.indexOf('/>\n\n      {/* 5. Smart Ending Banner');
      const osdBlock = indexContent.substring(osdStart, osdEnd);

      // Must not pass onRewind, onFastForward, or onOpenQuickControls
      assert.ok(!osdBlock.includes('onRewind='), 'PlayerOSDControls must not pass onRewind prop');
      assert.ok(!osdBlock.includes('onFastForward='), 'PlayerOSDControls must not pass onFastForward prop');
      assert.ok(!osdBlock.includes('onOpenQuickControls='), 'PlayerOSDControls must not pass onOpenQuickControls prop');
      assert.ok(!osdBlock.includes('showBackButton'), 'PlayerOSDControls must not enable showBackButton');

      // PlayerOSDControls component defaults showBackButton to false
      const osdContent = fs.readFileSync(playerOsdPath, 'utf8');
      assert.ok(
        osdContent.includes('showBackButton = false'),
        'PlayerOSDControls must default showBackButton to false',
      );
      assert.ok(
        osdContent.includes('{showBackButton && onBack && ('),
        'ArrowLeft in bottomControlsLeft must be gated by showBackButton && onBack',
      );
    });
  });

  describe('3. Detail Screen - Top-Left Back Button Removal', () => {
    it('should verify DetailHeroPanel removes on-screen back button and relies on remote back', () => {
      const heroContent = fs.readFileSync(detailHeroPath, 'utf8');
      const detailIndexContent = fs.readFileSync(detailIndexPath, 'utf8');

      // showBackButton defaults to false
      assert.ok(
        heroContent.includes('showBackButton = false'),
        'DetailHeroPanel must default showBackButton to false',
      );
      assert.ok(
        heroContent.includes('{showBackButton && onBack && ('),
        'On-screen Back button must be rendered only if showBackButton is true',
      );

      // DetailScreen index delegates back exclusively to remote TVScreen
      assert.ok(
        detailIndexContent.includes('<TVScreen') &&
          detailIndexContent.includes('onBack={handleBack}'),
        'DetailScreen must delegate back navigation to TVScreen onBack with remote back button',
      );

      // Detail loading state must NOT contain any on-screen back button
      assert.ok(
        detailIndexContent.includes("key=\"detail-loading\" onBack={handleBack} style={styles.centerContainer}"),
        'DetailScreen loading state must use centerContainer without on-screen back button header',
      );
      assert.ok(
        !detailIndexContent.includes('loadingHeader'),
        'DetailScreen loading state must omit loadingHeader and on-screen back button',
      );

      // DetailScreen handleBack safely falls back to / if cannot go back
      assert.ok(
        detailIndexContent.includes("if (router.canGoBack()) {\n      router.back();\n    } else {\n      router.replace('/');\n    }"),
        'DetailScreen handleBack must safely fall back to router.replace("/") if cannot go back',
      );
    });
  });

  describe('4. Exit Confirmation Modal & TVSidebar ESCI', () => {
    it('should verify TVSidebar includes ESCI item with SignOut icon and triggers onExitPress', () => {
      const sidebarContent = fs.readFileSync(tvSidebarComponentPath, 'utf8');

      // Includes SignOut and Esci item in SIDEBAR_ITEMS
      assert.ok(sidebarContent.includes('SignOut,'), 'TVSidebar must import SignOut icon');
      assert.ok(
        sidebarContent.includes("{ key: 'exit', label: 'Esci', route: '#exit', icon: SignOut }"),
        "SIDEBAR_ITEMS must include { key: 'exit', label: 'Esci', route: '#exit', icon: SignOut }",
      );

      // handleItemSelect intercepts exit route and invokes onExitPress
      assert.ok(
        sidebarContent.includes("if (route === '#exit' || route === 'exit') {\n      setFocusedIndex(null);\n      onExitPress?.();\n      return;\n    }"),
        'handleItemSelect must close sidebar and call onExitPress when selecting Esci',
      );

      // TVSidebar height optimization for 540dp screens
      assert.ok(
        sidebarContent.includes('paddingTop: theme.spacing.md') &&
          sidebarContent.includes('paddingBottom: theme.spacing.md'),
        'TVSidebar container must use spacing.md padding to ensure all 6 items fit within 540dp',
      );
    });

    it('should verify ExitModal exists with TV-first spatial navigation and exit confirmation', () => {
      assert.ok(fs.existsSync(exitModalPath), 'exit-modal.tsx must exist');
      const modalContent = fs.readFileSync(exitModalPath, 'utf8');

      // Exports ExitModal component and props
      assert.ok(modalContent.includes('export const ExitModal'), 'ExitModal must be exported');
      assert.ok(modalContent.includes('export interface ExitModalProps'), 'ExitModalProps must be exported');

      // Confines focus with SpatialNavigationRoot
      assert.ok(
        modalContent.includes('<SpatialNavigationRoot isActive={visible}>'),
        'ExitModal must encapsulate focus using SpatialNavigationRoot',
      );

      // Must not register autonomous keydown listeners (Rule 5 centralized back handling)
      assert.ok(
        !modalContent.includes('addEventListener'),
        'ExitModal must not register autonomous window keydown listeners (delegated to TVScreen)',
      );

      // Action buttons: Annulla with autoFocus and Esci with destructive/primary styling
      assert.ok(
        modalContent.includes('label="Annulla"') && modalContent.includes('autoFocus'),
        'ExitModal must provide Annulla button with autoFocus for safe TV leanback default',
      );
      assert.ok(
        modalContent.includes('label="Esci"') && modalContent.includes('onSelect={onConfirm}'),
        'ExitModal must provide Esci button wired to onConfirm',
      );
    });

    it('should verify TVScreen intercepts Back on Home to display ExitModal confirmation and deactivates background spatial navigation', () => {
      const screenContent = fs.readFileSync(tvScreenPath, 'utf8');

      // TVScreen deactivates screen spatial navigation when ExitModal or profile modal is visible
      assert.ok(
        screenContent.includes('isActive={isFocused !== false && !showExitModal && !activeProfileModal}'),
        'TVScreen must deactivate its spatial root when ExitModal or profile modal is active to prevent focus leaks',
      );

      // ExitModal rendered in TVScreen
      assert.ok(
        screenContent.includes('<ExitModal') &&
          screenContent.includes('visible={showExitModal}') &&
          screenContent.includes('onConfirm={handleConfirmExit}') &&
          screenContent.includes('onCancel={handleCancelExit}'),
        'TVScreen must render ExitModal with confirmation and cancellation handlers',
      );

      // TVSidebar passed onExitPress and onProfilePress
      assert.ok(
        screenContent.includes('<TVSidebar') &&
          screenContent.includes('onExitPress={() => setShowExitModal(true)}') &&
          screenContent.includes('onProfilePress={handleProfilePress}'),
        'TVScreen must wire TVSidebar onExitPress and onProfilePress',
      );

      // Back on Home prompts exit modal instead of closing the app immediately
      assert.ok(
        screenContent.includes('if (isHome) {\n        setShowExitModal(true);\n        return true;\n      }'),
        'TVScreen must intercept back press on Home and show exit confirmation modal',
      );
      assert.ok(
        screenContent.includes('if (showExitModalRef.current) {\n        setShowExitModal(false);\n        return true;\n      }'),
        'TVScreen must close exit modal if Back is pressed while exit modal is open',
      );
      assert.ok(
        screenContent.includes('BackHandler.exitApp()'),
        'handleConfirmExit must invoke BackHandler.exitApp() to cleanly terminate application',
      );
    });
  });
});
