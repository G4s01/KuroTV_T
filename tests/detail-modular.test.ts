import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  getEpisodeTitleFontSize,
  getDetailTitleFontSize,
} from '../src/screens/detail/helpers';

describe('Detail Modular Architecture & TV Leanback Components', () => {
  const detailDir = path.resolve(process.cwd(), 'src/screens/detail');
  const heroPath = path.resolve(detailDir, 'components/DetailHeroPanel.tsx');
  const gridPath = path.resolve(detailDir, 'components/DetailEpisodesGrid.tsx');
  const cardPath = path.resolve(detailDir, 'components/DetailEpisodeCard.tsx');
  const stylesPath = path.resolve(detailDir, 'detail.styles.ts');
  const indexPath = path.resolve(detailDir, 'index.tsx');

  describe('DetailHeroPanel Component (src/screens/detail/components/DetailHeroPanel.tsx)', () => {
    it('should export DetailHeroPanel and DetailHeroPanelProps', () => {
      assert.ok(fs.existsSync(heroPath), 'DetailHeroPanel.tsx must exist');
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('export const DetailHeroPanel'),
        'DetailHeroPanel must be exported',
      );
      assert.ok(
        content.includes('export interface DetailHeroPanelProps'),
        'DetailHeroPanelProps must be exported',
      );
    });

    it('should support dual view: episodeShowcase when focusedEpisode is truthy, general overview when null', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('focusedEpisode ? ('),
        'Must conditionally render episodeShowcase when focusedEpisode is set',
      );
      assert.ok(
        content.includes('styles.episodeShowcase'),
        'Must render styles.episodeShowcase container',
      );
      assert.ok(
        content.includes('styles.posterRow'),
        'Must render general anime overview with posterRow when no episode is focused',
      );
    });

    it('should scale episode showcase title on a single line without clamping description', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('numberOfLines={1}'),
        'Showcase title must be strictly 1 line',
      );
      assert.ok(
        content.includes('adjustsFontSizeToFit'),
        'Showcase title must specify adjustsFontSizeToFit',
      );
      assert.ok(
        content.includes('minimumFontScale={0.4}'),
        'Showcase title must support minimumFontScale={0.4}',
      );
      assert.ok(
        !content.includes('numberOfLines={4}'),
        'Showcase synopsis must not clamp lines with numberOfLines={4}',
      );
    });

    it('should render icon-only Back button with autoFocus and scroll-to-top handler', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      const leftPanelStart = content.indexOf('styles.leftPanel');
      const scrollStart = content.indexOf('styles.panelScrollView');
      const backSection = content.substring(leftPanelStart, scrollStart);

      assert.ok(backSection.includes('autoFocus'), 'Back button must have autoFocus');
      assert.ok(backSection.includes('<ArrowLeft'), 'Back button must use ArrowLeft icon');
      assert.ok(
        !backSection.includes('Torna Indietro'),
        'Back button must be icon-only without "Torna Indietro" text',
      );
      assert.ok(
        content.includes('scrollRef.current.scrollTo({ y: 0, animated: true })'),
        'Back button onFocus must scroll left showcase back to y:0',
      );
    });

    it('should keep actionButtonsRow persistently mounted outside conditional showcase', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      const actionRowStart = content.indexOf('styles.actionButtonsRow');
      assert.ok(actionRowStart !== -1, 'actionButtonsRow must be present');
      const actionSection = content.substring(actionRowStart);

      assert.ok(
        actionSection.includes('<Heart') && actionSection.includes('<Play') && actionSection.includes('<ArrowCounterClockwise'),
        'actionButtonsRow must render Heart, Play, and ArrowCounterClockwise buttons',
      );

      const heartIdx = actionSection.indexOf('<Heart');
      const playIdx = actionSection.indexOf('<Play');
      const restartIdx = actionSection.indexOf('<ArrowCounterClockwise');
      assert.ok(heartIdx < playIdx && playIdx < restartIdx, 'Icons must be in order: Heart -> Play -> Restart');
    });

    it('should reset focusedEpisode onFocus for action buttons and Back button for LRUD navigation', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('onClearFocusedEpisode'),
        'DetailHeroPanel must call onClearFocusedEpisode to restore general overview',
      );
    });

    it('should provide expandable synopsis block with toggle button for anime description', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('isSynopsisExpanded'),
        'Must track isSynopsisExpanded state',
      );
      assert.ok(
        content.includes('Leggi tutta la trama') && content.includes('Mostra meno'),
        'Must display "Leggi tutta la trama" and "Mostra meno" labels',
      );
      assert.ok(
        content.includes('numberOfLines={isSynopsisExpanded ? undefined : 5}'),
        'Synopsis text must switch between 5 lines and unlimited lines',
      );
    });

    it('should provide focus ring visual highlight for Play action button when focused', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      assert.ok(
        content.includes('isFocused ? theme.colors.focusRing : theme.colors.text'),
        'Play button must receive isFocused and highlight icon with focusRing',
      );
    });
  });

  describe('DetailEpisodesGrid Component (src/screens/detail/components/DetailEpisodesGrid.tsx)', () => {
    it('should export DetailEpisodesGrid and DetailEpisodesGridProps', () => {
      assert.ok(fs.existsSync(gridPath), 'DetailEpisodesGrid.tsx must exist');
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('export const DetailEpisodesGrid'),
        'DetailEpisodesGrid must be exported',
      );
      assert.ok(
        content.includes('export interface DetailEpisodesGridProps'),
        'DetailEpisodesGridProps must be exported',
      );
    });

    it('should conditionally render server selector only if servers.length > 1 (Rule 14: zero ghost elements)', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('servers.length > 1 && ('),
        'Server selector must only render when more than 1 server exists',
      );
      assert.ok(
        content.includes('styles.serverSelectorContainer'),
        'Must render styles.serverSelectorContainer',
      );
    });

    it('should render horizontal 20-episode batch tabs when episodeBatches.length > 1', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('episodeBatches.length > 1 && ('),
        'Batch tabs must render when there are multiple batches',
      );
      assert.ok(
        content.includes('styles.batchTabsRow'),
        'Batch tabs must use styles.batchTabsRow',
      );
    });

    it('should compute responsive columns dynamically using useWindowDimensions and cardHeight (16:9)', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('useWindowDimensions()'),
        'Must calculate responsive grid from useWindowDimensions',
      );
      assert.ok(
        content.includes('cardHeight'),
        'Must compute cardHeight based on 16:9 aspect ratio',
      );
      assert.ok(
        content.includes('Math.round((cardWidth * 9) / 16)'),
        'cardHeight must use 16:9 ratio',
      );
    });

    it('should assign dynamic LRUD key to vertical episodes grid to prevent layout jumps', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('key={`episodes-grid-${activeBatchIndex}-${loadedBatchesCount}`}'),
        'Must re-initialize LRUD tree using dynamic key reflecting batch and count',
      );
    });

    it('should provide load earlier and load more batch buttons', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('CARICA EPISODI PRECEDENTI'),
        'Must offer button to load previous batch',
      );
      assert.ok(
        content.includes('CARICA ALTRI EPISODI'),
        'Must offer button to load next batch',
      );
    });

    it('should assign robust key to episode cards handling episode 0 without falsy collisions', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('key={episode.id || `ep-${episode.number}`}'),
        'Grid must use template fallback key for episode 0',
      );
    });
  });

  describe('DetailEpisodeCard Component (src/screens/detail/components/DetailEpisodeCard.tsx)', () => {
    it('should export DetailEpisodeCard and DetailEpisodeCardProps', () => {
      assert.ok(fs.existsSync(cardPath), 'DetailEpisodeCard.tsx must exist');
      const content = fs.readFileSync(cardPath, 'utf8');
      assert.ok(
        content.includes('export const DetailEpisodeCard'),
        'DetailEpisodeCard must be exported',
      );
      assert.ok(
        content.includes('export interface DetailEpisodeCardProps'),
        'DetailEpisodeCardProps must be exported',
      );
    });

    it('should pass noOuterBorderFocused to TVFocusable to eliminate duplicate focus rings', () => {
      const content = fs.readFileSync(cardPath, 'utf8');
      assert.ok(
        content.includes('focusedStyle={styles.noOuterBorderFocused}'),
        'TVFocusable must specify noOuterBorderFocused',
      );
      assert.ok(
        content.includes('styles.episodeCardInner') && content.includes('styles.episodeCardFocused'),
        'Inner view must receive focus styling',
      );
    });

    it('should render 16:9 image thumbnail, linear gradient scrim, and fallback icon', () => {
      const content = fs.readFileSync(cardPath, 'utf8');
      assert.ok(
        content.includes('styles.episodeCardImage'),
        'Must render styles.episodeCardImage',
      );
      assert.ok(
        content.includes('styles.episodeCardFallback'),
        'Must render styles.episodeCardFallback when thumbnail is missing',
      );
      assert.ok(
        content.includes('styles.episodeCardGradient'),
        'Must render LinearGradient overlay for contrast',
      );
    });

    it('should render episode badge, completed checkmark, and watch progress bar', () => {
      const content = fs.readFileSync(cardPath, 'utf8');
      assert.ok(
        content.includes('styles.episodeNumBadge'),
        'Must render episodeNumBadge',
      );
      assert.ok(
        content.includes('styles.progressBarContainer'),
        'Must render progressBarContainer for watch history progress',
      );
      assert.ok(
        content.includes('progressPercent >= 90'),
        'Must mark completed when progress is at or above 90%',
      );
    });
  });

  describe('DetailScreen Orchestrator (src/screens/detail/index.tsx)', () => {
    it('should be compact and decompose sub-views cleanly', () => {
      assert.ok(fs.existsSync(indexPath), 'index.tsx must exist');
      const content = fs.readFileSync(indexPath, 'utf8');
      const lineCount = content.split('\n').length;
      assert.ok(
        lineCount < 500,
        `DetailScreen index.tsx must be compact (<500 lines, currently ${lineCount})`,
      );
      assert.ok(
        content.includes('<DetailHeroPanel'),
        'DetailScreen must render DetailHeroPanel',
      );
      assert.ok(
        content.includes('<DetailEpisodesGrid'),
        'DetailScreen must render DetailEpisodesGrid',
      );
    });

    it('should preserve error state with retry CTA and back button for test contracts', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('if (isError || !detail) {'),
        'Must retain error guard',
      );
      assert.ok(
        content.includes('<Text style={styles.errorTitle}>Errore di caricamento</Text>'),
        'Must display error title',
      );
      assert.ok(
        content.includes('void refetch();') && content.includes('style={styles.retryButton}'),
        'Must offer refetch retry button',
      );
      assert.ok(
        content.includes('Riprova'),
        'Retry button must display "Riprova"',
      );
      assert.ok(
        content.includes('router.back()') && content.includes('Torna Indietro'),
        'Back button must display "Torna Indietro"',
      );
    });

    it('should wire centralized onBack handler to TVScreen per Rule 5', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        content.includes('onBack={handleBack}'),
        'DetailScreen must pass onBack={handleBack} to TVScreen',
      );
    });
  });

  describe('Detail Unistyles Stylesheet (src/screens/detail/detail.styles.ts)', () => {
    it('should define constant 2px borders on focusable components in idle', () => {
      assert.ok(fs.existsSync(stylesPath), 'detail.styles.ts must exist');
      const content = fs.readFileSync(stylesPath, 'utf8');

      // backButton
      const backMatch = content.match(/backButton:\s*\{[\s\S]*?\}/);
      assert.ok(backMatch, 'Should find backButton');
      assert.ok(
        backMatch[0].includes('borderWidth: 2') && backMatch[0].includes("borderColor: 'transparent'"),
        'backButton must have constant 2px border in idle',
      );

      // episodeCardInner
      const cardInnerMatch = content.match(/episodeCardInner:\s*\{[\s\S]*?\}/);
      assert.ok(cardInnerMatch, 'Should find episodeCardInner');
      assert.ok(
        cardInnerMatch[0].includes('borderWidth: 2') && cardInnerMatch[0].includes("borderColor: 'transparent'"),
        'episodeCardInner must have constant 2px border in idle',
      );

      // playButton & iconActionButton
      const playMatch = content.match(/playButton:\s*\{[\s\S]*?\}/);
      assert.ok(playMatch, 'Should find playButton');
      assert.ok(
        playMatch[0].includes('borderWidth: 2'),
        'playButton must have constant 2px border',
      );
    });

    it('should eliminate elevation on posterContainer and set overflow: hidden on leftPanel', () => {
      const content = fs.readFileSync(stylesPath, 'utf8');
      const posterMatch = content.match(/posterContainer:\s*\{[\s\S]*?\}/);
      assert.ok(posterMatch, 'Should find posterContainer');
      assert.ok(
        !posterMatch[0].includes('elevation:'),
        'posterContainer must not use elevation to prevent Android RenderNode clipping leaks',
      );

      const leftMatch = content.match(/leftPanel:\s*\{[\s\S]*?\}/);
      assert.ok(leftMatch, 'Should find leftPanel');
      assert.ok(
        leftMatch[0].includes("overflow: 'hidden'") || leftMatch[0].includes('overflow: "hidden"'),
        'leftPanel must have overflow: hidden',
      );
    });

    it('should avoid hardcoded RGBA colors in badges and cards', () => {
      const content = fs.readFileSync(stylesPath, 'utf8');
      assert.ok(!content.includes('backgroundColor: "rgba(245, 158, 11, 0.2)"'));
      assert.ok(!content.includes('backgroundColor: "rgba(16, 185, 129, 0.2)"'));
      assert.ok(!content.includes('backgroundColor: "rgba(255, 255, 255, 0.1)"'));
      assert.ok(!content.includes('backgroundColor: "rgba(255, 255, 255, 0.06)"'));
      assert.ok(!content.includes('backgroundColor: "rgba(0, 0, 0, 0.75)"'));
    });

    it('should enforce Rule 4 minHeight, padding, and overflow: visible on horizontal rows', () => {
      const content = fs.readFileSync(stylesPath, 'utf8');
      const serversMatch = content.match(/serversRow:\s*\{[\s\S]*?\}/);
      assert.ok(serversMatch, 'Should find serversRow');
      assert.ok(
        serversMatch[0].includes('minHeight: 48') && serversMatch[0].includes("overflow: 'visible'"),
        'serversRow must satisfy Rule 4 headroom and overflow: visible',
      );

      const batchTabsMatch = content.match(/batchTabsRow:\s*\{[\s\S]*?\}/);
      assert.ok(batchTabsMatch, 'Should find batchTabsRow');
      assert.ok(
        batchTabsMatch[0].includes('minHeight: 44') && batchTabsMatch[0].includes("overflow: 'visible'"),
        'batchTabsRow must satisfy Rule 4 headroom and overflow: visible',
      );
    });

    it('should enforce minWidth >= 180 on retryButton and errorBackButton per Rule 8', () => {
      const content = fs.readFileSync(stylesPath, 'utf8');
      const retryMatch = content.match(/retryButton:\s*\{[\s\S]*?\}/);
      assert.ok(retryMatch && retryMatch[0].includes('minWidth: 180'), 'retryButton must define minWidth: 180');
      const errorBackMatch = content.match(/errorBackButton:\s*\{[\s\S]*?\}/);
      assert.ok(errorBackMatch && errorBackMatch[0].includes('minWidth: 180'), 'errorBackButton must define minWidth: 180');
    });
  });

  describe('Font Size Responsive Calculations (src/screens/detail/helpers.ts)', () => {
    it('should calculate episode title font sizes accurately based on length brackets', () => {
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(20)), 22);
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(30)), 19);
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(45)), 17);
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(60)), 15);
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(75)), 13);
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(95)), 12);
    });

    it('should calculate anime detail title font sizes accurately based on length brackets', () => {
      assert.strictEqual(getDetailTitleFontSize('Bleach'), 36);
      assert.strictEqual(getDetailTitleFontSize('Sousou no Frieren: Beyond Journey'), 30);
      assert.strictEqual(getDetailTitleFontSize('That Time I Got Reincarnated as a Slime Season 3'), 26);
      assert.strictEqual(getDetailTitleFontSize('The Misfit of Demon King Academy: History\'s Strongest Demon King'), 22);
      assert.strictEqual(getDetailTitleFontSize('Is It Wrong to Try to Pick Up Girls in a Dungeon? Season 5: Goddess of the Harvest Arc'), 19);
      assert.strictEqual(getDetailTitleFontSize('Suppose a Kid from the Last Dungeon Boonies Moved to a Starter Town Because He Thought He Was Weak But He Is Actually Overpowered'), 16);
    });
  });
});
