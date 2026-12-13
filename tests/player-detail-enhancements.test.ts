import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Player Restart & Detail Enhancements (Task Requirements)', () => {
  const playerOSDPath = path.resolve(
    process.cwd(),
    'src/screens/player/components/PlayerOSDControls.tsx',
  );
  const playerIndexPath = path.resolve(
    process.cwd(),
    'src/screens/player/index.tsx',
  );
  const playerStylesPath = path.resolve(
    process.cwd(),
    'src/screens/player/player.styles.ts',
  );
  const heroPanelPath = path.resolve(
    process.cwd(),
    'src/screens/detail/components/DetailHeroPanel.tsx',
  );
  const coverModalPath = path.resolve(
    process.cwd(),
    'src/screens/detail/components/DetailCoverModal.tsx',
  );
  const detailIndexPath = path.resolve(
    process.cwd(),
    'src/screens/detail/index.tsx',
  );
  const detailStylesPath = path.resolve(
    process.cwd(),
    'src/screens/detail/detail.styles.ts',
  );

  describe('1. Player Episode Restart Button', () => {
    it('should include onRestart in PlayerOSDControlsProps interface', () => {
      assert.ok(fs.existsSync(playerOSDPath), 'PlayerOSDControls.tsx must exist');
      const content = fs.readFileSync(playerOSDPath, 'utf8');

      assert.ok(
        content.includes('onRestart?: () => void;'),
        'PlayerOSDControlsProps must declare onRestart?: () => void;',
      );
    });

    it('should render ArrowCounterClockwise button inside bottomControlsLeft on the left', () => {
      const content = fs.readFileSync(playerOSDPath, 'utf8');
      const leftControlsStart = content.indexOf('styles.bottomControlsLeft');
      const centerControlsStart = content.indexOf('styles.bottomControlsCenter');
      assert.ok(leftControlsStart !== -1, 'Must find bottomControlsLeft');
      assert.ok(centerControlsStart !== -1, 'Must find bottomControlsCenter');

      const leftSection = content.substring(leftControlsStart, centerControlsStart);
      assert.ok(
        leftSection.includes('onRestart && ('),
        'bottomControlsLeft must conditionally render restart button when onRestart is provided',
      );
      assert.ok(
        leftSection.includes('<ArrowCounterClockwise'),
        'Restart button must use ArrowCounterClockwise icon from phosphor-react-native',
      );
      assert.ok(
        leftSection.includes('onSelect={onRestart}'),
        'Restart button must wire onSelect to onRestart',
      );
      assert.ok(
        leftSection.includes('style={styles.iconButton}'),
        'Restart button must use styles.iconButton',
      );
      assert.ok(
        leftSection.includes('focusedStyle={styles.iconButtonFocused}'),
        'Restart button must use styles.iconButtonFocused for TV focus highlight',
      );
    });

    it('should define gap in bottomControlsLeft in player.styles.ts', () => {
      assert.ok(fs.existsSync(playerStylesPath), 'player.styles.ts must exist');
      const content = fs.readFileSync(playerStylesPath, 'utf8');
      const leftMatch = content.match(/bottomControlsLeft:\s*\{[\s\S]*?\}/);
      assert.ok(leftMatch, 'Should find bottomControlsLeft in player.styles.ts');
      assert.ok(
        leftMatch[0].includes('gap: theme.spacing.sm'),
        'bottomControlsLeft must define gap: theme.spacing.sm',
      );
    });

    it('should implement handleRestartEpisode in PlayerScreen and bind it to PlayerOSDControls', () => {
      assert.ok(fs.existsSync(playerIndexPath), 'player/index.tsx must exist');
      const content = fs.readFileSync(playerIndexPath, 'utf8');

      assert.ok(
        content.includes('const handleRestartEpisode = useCallback('),
        'PlayerScreen must define handleRestartEpisode handler',
      );
      assert.ok(
        content.includes("videoRef.current?.seek(0)"),
        'handleRestartEpisode must seek video to 0',
      );
      assert.ok(
        content.includes("setCurrentTime(0)"),
        'handleRestartEpisode must set currentTime to 0',
      );
      assert.ok(
        content.includes("showNotice('Riavvio dall’inizio')"),
        'handleRestartEpisode must display restart notice',
      );
      assert.ok(
        content.includes('onRestart={handleRestartEpisode}'),
        'PlayerOSDControls must receive onRestart={handleRestartEpisode}',
      );
    });
  });

  describe('2. Detail Synopsis Focusability & LRUD Vertical Container', () => {
    it('should wrap left scroll content in a vertical SpatialNavigationView and keep overview persistently mounted for stable LRUD hierarchy', () => {
      assert.ok(fs.existsSync(heroPanelPath), 'DetailHeroPanel.tsx must exist');
      const content = fs.readFileSync(heroPanelPath, 'utf8');

      assert.ok(
        content.includes('<SpatialNavigationView direction="vertical">') ||
          (content.includes('<SpatialNavigationView') && content.includes('direction="vertical"')),
        'Left scroll content must be wrapped in vertical SpatialNavigationView',
      );
      assert.ok(
        content.includes('style={focusedEpisode ? { display: \'none\' } : undefined}'),
        'Overview must be persistently mounted with display toggle to prevent unregistering LRUD nodes and focus bouncing',
      );
    });

    it('should retain synopsis toggle button and support long descriptions', () => {
      const content = fs.readFileSync(heroPanelPath, 'utf8');

      assert.ok(
        content.includes('styles.synopsisToggleButton'),
        'DetailHeroPanel must render synopsisToggleButton',
      );
      assert.ok(
        content.includes('Leggi tutta la trama') && content.includes('Mostra meno'),
        'DetailHeroPanel must preserve "Leggi tutta la trama" and "Mostra meno"',
      );
      assert.ok(
        content.includes('synopsis.length > 120') || content.includes('synopsis.includes(\'\\n\')'),
        'Synopsis condition must support descriptions exceeding 120 chars or containing line breaks',
      );
    });
  });

  describe('3. Detail Series/Anime Cover Focusable & Fullscreen Modal', () => {
    it('should make series poster in DetailHeroPanel focusable and pressable', () => {
      const content = fs.readFileSync(heroPanelPath, 'utf8');
      const posterRowStart = content.indexOf('styles.posterRow');
      const titleStart = content.indexOf('styles.mainTitle');
      assert.ok(posterRowStart !== -1, 'Must find posterRow');
      assert.ok(titleStart !== -1, 'Must find mainTitle');

      const posterSection = content.substring(posterRowStart, titleStart);
      assert.ok(
        posterSection.includes('<TVFocusable'),
        'Poster in DetailHeroPanel must be wrapped in TVFocusable',
      );
      assert.ok(
        posterSection.includes('onSelect={onOpenCover}'),
        'Poster TVFocusable must bind onSelect to onOpenCover',
      );
      assert.ok(
        posterSection.includes('style={styles.posterContainer}'),
        'Poster TVFocusable must use styles.posterContainer',
      );
      assert.ok(
        posterSection.includes('focusedStyle={styles.posterContainerFocused}'),
        'Poster TVFocusable must use styles.posterContainerFocused',
      );
    });

    it('should define constant 2px border and focus ring for posterContainer in detail.styles.ts', () => {
      assert.ok(fs.existsSync(detailStylesPath), 'detail.styles.ts must exist');
      const content = fs.readFileSync(detailStylesPath, 'utf8');

      const posterMatch = content.match(/posterContainer:\s*\{[\s\S]*?\}/);
      assert.ok(posterMatch, 'Should find posterContainer in detail.styles.ts');
      assert.ok(
        posterMatch[0].includes('borderWidth: 2') &&
          posterMatch[0].includes("borderColor: 'transparent'"),
        'posterContainer must define constant 2px transparent border in idle (Rule 8)',
      );
      assert.ok(
        !posterMatch[0].includes('elevation:'),
        'posterContainer must not use elevation (prevent RenderNode clipping leaks)',
      );

      const focusedMatch = content.match(/posterContainerFocused:\s*\{[\s\S]*?\}/);
      assert.ok(focusedMatch, 'Should find posterContainerFocused');
      assert.ok(
        focusedMatch[0].includes('borderColor: theme.colors.focusRing'),
        'posterContainerFocused must use theme.colors.focusRing',
      );
    });

    it('should export DetailCoverModal component and props', () => {
      assert.ok(fs.existsSync(coverModalPath), 'DetailCoverModal.tsx must exist');
      const content = fs.readFileSync(coverModalPath, 'utf8');

      assert.ok(
        content.includes('export const DetailCoverModal'),
        'DetailCoverModal must be exported',
      );
      assert.ok(
        content.includes('export interface DetailCoverModalProps'),
        'DetailCoverModalProps must be exported',
      );
      assert.ok(
        content.includes('<Modal') && content.includes('transparent'),
        'DetailCoverModal must render transparent Modal',
      );
      assert.ok(
        content.includes('<SpatialNavigationRoot isActive={visible}>'),
        'DetailCoverModal must isolate spatial navigation graph with SpatialNavigationRoot',
      );
      assert.ok(
        content.includes('contentFit="contain"'),
        'DetailCoverModal must render image with contentFit="contain" for complete display',
      );
      assert.ok(
        content.includes('onRequestClose={onClose}'),
        'DetailCoverModal must support hardware back press via onRequestClose',
      );
    });

    it('should integrate DetailCoverModal in DetailScreen with centralized back handling and line budget (<500 lines)', () => {
      assert.ok(fs.existsSync(detailIndexPath), 'detail/index.tsx must exist');
      const content = fs.readFileSync(detailIndexPath, 'utf8');
      const lineCount = content.split('\n').length;

      assert.ok(
        lineCount < 500,
        `detail/index.tsx must stay under 500 lines per project constraints (currently ${lineCount})`,
      );
      assert.ok(
        content.includes('<DetailCoverModal'),
        'DetailScreen must render DetailCoverModal',
      );
      assert.ok(
        content.includes('onOpenCover={() => setIsCoverModalOpen(true)}'),
        'DetailScreen must pass onOpenCover to DetailHeroPanel',
      );
      assert.ok(
        content.includes('if (isCoverModalOpen) {'),
        'handleBack must check isCoverModalOpen to close modal first (Rule 5)',
      );
    });
  });
});
