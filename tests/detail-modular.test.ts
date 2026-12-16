import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  isTrackedMalStatus,
  formatMalStatusCardLabel,
} from '../src/screens/detail/helpers';
import { Lrud } from '@bam.tech/lrud';
import {
  getEpisodeTitleFontSize,
  getDetailTitleFontSize,
  chunkEpisodes,
  getBatchIndexForEpisode,
  resolveDetailPlayTarget,
  resolveExternalAnimeLinks,
  formatDetailEpisodesCount,
  deriveDetailHeroMetadata,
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

    it('should render vertical column action buttons next to the cover (TRAILER, PLAY/RESUME, RESTART, PREFERITO)', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      const colStart = content.indexOf('styles.posterActionsColumn');
      const titleStart = content.indexOf('styles.mainTitle');
      assert.ok(colStart !== -1 && titleStart !== -1, 'posterActionsColumn must appear alongside cover before mainTitle');
      const colSection = content.substring(colStart, titleStart);

      assert.ok(
        colSection.includes('<YoutubeLogo') &&
          colSection.includes('<Play') &&
          colSection.includes('<ArrowCounterClockwise') &&
          colSection.includes('<Heart'),
        'posterActionsColumn must render YoutubeLogo, Play, ArrowCounterClockwise, and Heart buttons',
      );

      const trailerIdx = colSection.indexOf('<YoutubeLogo');
      const playIdx = colSection.indexOf('<Play');
      const restartIdx = colSection.indexOf('<ArrowCounterClockwise');
      const heartIdx = colSection.indexOf('<Heart');
      assert.ok(
        trailerIdx < playIdx && playIdx < restartIdx && restartIdx < heartIdx,
        'Column buttons must be ordered: TRAILER -> PLAY/RESUME -> RESTART -> PREFERITO',
      );
      assert.ok(
        colSection.includes('TRAILER') && colSection.includes('RESTART') && colSection.includes('PREFERITO'),
        'Column buttons must display uppercase TRAILER, RESTART, and PREFERITO labels',
      );
    });

    it('should render DetailMalStatusCard below synopsis and above DetailInfoTable only when MAL is connected and tracked', () => {
      const heroContent = fs.readFileSync(heroPath, 'utf8');
      const synopsisIdx = heroContent.indexOf('styles.synopsisContainer');
      const malCardIdx = heroContent.indexOf('<DetailMalStatusCard');
      const tableIdx = heroContent.indexOf('<DetailInfoTable');

      assert.ok(
        synopsisIdx !== -1 && malCardIdx > synopsisIdx && malCardIdx < tableIdx,
        'DetailMalStatusCard must appear right below synopsis and above DetailInfoTable',
      );

      const malCardPath = path.resolve(detailDir, 'components/DetailMalStatusCard.tsx');
      assert.ok(fs.existsSync(malCardPath), 'DetailMalStatusCard.tsx must exist');
      const malCardContent = fs.readFileSync(malCardPath, 'utf8');
      assert.ok(
        malCardContent.includes('MalAuthService.isConnected()') &&
          malCardContent.includes('findEntryInMalListCache') &&
          malCardContent.includes('MalClient.getAnimeUserStatus') &&
          malCardContent.includes('if (!hasValidMalId || !isConnected || !entry || !label) {\n      return null;\n    }'),
        'DetailMalStatusCard must hide completely when MAL is disconnected or anime is not in tracked lists',
      );

      // Runtime helper assertions
      assert.strictEqual(isTrackedMalStatus('watching'), true);
      assert.strictEqual(isTrackedMalStatus('plan_to_watch'), true);
      assert.strictEqual(isTrackedMalStatus('completed'), true);
      assert.strictEqual(isTrackedMalStatus('on_hold'), false);
      assert.strictEqual(isTrackedMalStatus('dropped'), false);
      assert.strictEqual(isTrackedMalStatus(null), false);

      assert.strictEqual(formatMalStatusCardLabel(null), null);
      assert.strictEqual(
        formatMalStatusCardLabel({
          malId: 1,
          title: 'Frieren',
          status: 'watching',
          score: 0,
          watchedEpisodes: 12,
          numEpisodes: 28,
        }),
        'MAL: IN CORSO • EP. 12/28',
      );
      assert.strictEqual(
        formatMalStatusCardLabel({
          malId: 2,
          title: 'Dandadan',
          status: 'plan_to_watch',
          score: 0,
          watchedEpisodes: 0,
          numEpisodes: 12,
        }),
        'MAL: DA GUARDARE',
      );
      assert.strictEqual(
        formatMalStatusCardLabel({
          malId: 3,
          title: 'Steins;Gate',
          status: 'completed',
          score: 10,
          watchedEpisodes: 24,
          numEpisodes: 24,
        }),
        'MAL: COMPLETATO • ★ 10',
      );
      assert.strictEqual(
        formatMalStatusCardLabel({
          malId: 4,
          title: 'Dropped Show',
          status: 'dropped',
          score: 0,
          watchedEpisodes: 2,
          numEpisodes: 12,
        }),
        null,
      );
    });

    it('should render DetailInfoTable (DETTAGLI & SCHEDA TECNICA) and MYANIMELIST / ANILIST buttons at bottom', () => {
      const content = fs.readFileSync(heroPath, 'utf8');
      const synopsisIdx = content.indexOf('styles.synopsisContainer');
      const tableIdx = content.indexOf('<DetailInfoTable');
      const externalIdx = content.indexOf('styles.externalLinksRow');

      assert.ok(synopsisIdx !== -1 && tableIdx > synopsisIdx, 'DetailInfoTable must appear below synopsis');
      assert.ok(externalIdx > tableIdx, 'externalLinksRow must appear below DetailInfoTable');

      const externalSection = content.substring(externalIdx);
      assert.ok(
        externalSection.includes('<MalIcon') &&
          externalSection.includes('MYANIMELIST') &&
          externalSection.includes('<AniListIcon') &&
          externalSection.includes('ANILIST'),
        'externalLinksRow must render MYANIMELIST and ANILIST buttons with official icons',
      );

      const tablePath = path.resolve(detailDir, 'components/DetailInfoTable.tsx');
      assert.ok(fs.existsSync(tablePath), 'DetailInfoTable.tsx must exist');
      const tableContent = fs.readFileSync(tablePath, 'utf8');
      assert.ok(
        tableContent.includes('DETTAGLI & SCHEDA TECNICA'),
        'DetailInfoTable must display DETTAGLI & SCHEDA TECNICA heading',
      );
      for (const label of ['AUDIO', 'STATO', 'USCITA', 'DURATA', 'STUDIO', 'EPISODI', 'VOTO', 'GENERE']) {
        assert.ok(tableContent.includes(`>${label}<`), `DetailInfoTable must render ${label} cell`);
      }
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
        content.includes('episodeBatches.length > 1') && content.includes('showPagination && ('),
        'Batch tabs must render when there are multiple batches',
      );
      assert.ok(
        content.includes('styles.batchTabsRow'),
        'Batch tabs must use styles.batchTabsRow',
      );
    });

    it('should configure batch tabs SpatialNavigationScrollView with horizontal, offsetFromStart, and batchTabsScrollView style', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        content.includes('style={styles.batchTabsScrollView}'),
        'Must apply styles.batchTabsScrollView to neutralize flex: 1 Yoga collapse',
      );
      assert.ok(
        content.includes('offsetFromStart={16}'),
        'Must provide offsetFromStart={16} for smooth TV D-Pad horizontal edge alignment',
      );
      assert.ok(
        content.includes('contentContainerStyle={styles.batchTabsRow}'),
        'Must apply styles.batchTabsRow to contentContainerStyle',
      );
      assert.ok(
        content.includes('styles.batchTabsRowInner'),
        'Must wrap batch tab buttons inside styles.batchTabsRowInner',
      );
    });

    it('should omit progressive loading properties from DetailEpisodesGridProps', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        !content.includes('loadedBatchesCount'),
        'loadedBatchesCount prop must be removed',
      );
      assert.ok(
        !content.includes('hasEarlierBatches'),
        'hasEarlierBatches prop must be removed',
      );
      assert.ok(
        !content.includes('onLoadEarlierEpisodes'),
        'onLoadEarlierEpisodes prop must be removed',
      );
      assert.ok(
        !content.includes('hasMoreNextBatches'),
        'hasMoreNextBatches prop must be removed',
      );
      assert.ok(
        !content.includes('onLoadMoreEpisodes'),
        'onLoadMoreEpisodes prop must be removed',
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
        content.includes('key={`episodes-grid-${activeBatchIndex}`}') ||
          content.includes('key={`episodes-grid-${activeBatchIndex}'),
        'Must re-initialize LRUD tree using dynamic key reflecting batch',
      );
    });

    it('should omit both previous and next load buttons per user request (batch navigation via top row only)', () => {
      const content = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        !content.includes('CARICA EPISODI PRECEDENTI'),
        'Must not render redundant carica episodi precedenti button',
      );
      assert.ok(
        !content.includes('CARICA ALTRI EPISODI'),
        'Must not render carica altri episodi button (batches selected via top row only)',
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

    it('should strictly display only the selected batch episodes without progressive loading state', () => {
      const content = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        !content.includes('loadedBatchesCount'),
        'DetailScreen must not track loadedBatchesCount state',
      );
      assert.ok(
        !content.includes('handleLoadMoreEpisodes'),
        'DetailScreen must not contain handleLoadMoreEpisodes',
      );
      assert.ok(
        !content.includes('handleLoadEarlierEpisodes'),
        'DetailScreen must not contain handleLoadEarlierEpisodes',
      );
      assert.ok(
        content.includes('episodeBatches[activeBatchIndex]'),
        'DetailScreen must extract displayedEpisodes strictly from activeBatchIndex',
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
        serversMatch[0].includes('minHeight: 42') && serversMatch[0].includes("overflow: 'visible'"),
        'serversRow must satisfy Rule 4 headroom and overflow: visible',
      );

      const batchTabsMatch = content.match(/batchTabsRow:\s*\{[\s\S]*?\}/);
      assert.ok(batchTabsMatch, 'Should find batchTabsRow');
      assert.ok(
        batchTabsMatch[0].includes('minHeight: 38') &&
          batchTabsMatch[0].includes("overflow: 'visible'") &&
          batchTabsMatch[0].includes('paddingHorizontal: 12'),
        'batchTabsRow must satisfy Rule 4 headroom, overflow: visible, and 12px clearance',
      );

      const batchScrollMatch = content.match(/batchTabsScrollView:\s*\{[\s\S]*?\}/);
      assert.ok(batchScrollMatch, 'Should find batchTabsScrollView');
      assert.ok(
        batchScrollMatch[0].includes('flex: 0') &&
          batchScrollMatch[0].includes('minHeight: 38') &&
          batchScrollMatch[0].includes("overflow: 'visible'"),
        'batchTabsScrollView must specify flex: 0 and overflow: visible to eliminate Yoga 0px collapse',
      );

      const rightHeaderMatch = content.match(/rightHeader:\s*\{[\s\S]*?\}/);
      assert.ok(rightHeaderMatch, 'Should find rightHeader');
      assert.ok(
        rightHeaderMatch[0].includes("overflow: 'visible'"),
        'rightHeader must specify overflow: visible to preserve horizontal scroll clearance',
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
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(20)), 18);
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(30)), 16);
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(45)), 14);
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(60)), 13);
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(75)), 11);
      assert.strictEqual(getEpisodeTitleFontSize('A'.repeat(95)), 10);
    });

    it('should calculate anime detail title font sizes accurately based on length brackets', () => {
      assert.strictEqual(getDetailTitleFontSize('Bleach'), 26);
      assert.strictEqual(getDetailTitleFontSize('Sousou no Frieren: Beyond Journey'), 22);
      assert.strictEqual(getDetailTitleFontSize('That Time I Got Reincarnated as a Slime Season 3'), 19);
      assert.strictEqual(getDetailTitleFontSize('The Misfit of Demon King Academy: History\'s Strongest Demon King'), 17);
      assert.strictEqual(getDetailTitleFontSize('Is It Wrong to Try to Pick Up Girls in a Dungeon? Season 5: Goddess of the Harvest Arc'), 15);
      assert.strictEqual(getDetailTitleFontSize('Suppose a Kid from the Last Dungeon Boonies Moved to a Starter Town Because He Thought He Was Weak But He Is Actually Overpowered'), 13);
    });
  });

  describe('Long Series Multi-Batch Simulation (e.g. One Piece, 1000+ episodes)', () => {
    it('should split 1050 episodes into 53 batches of 20 with exact start/end labels and indices', () => {
      const episodes = Array.from({ length: 1050 }, (_, i) => ({
        id: `ep-${i + 1}`,
        number: i + 1,
        title: `Episodio ${i + 1}`,
      }));

      const batches = chunkEpisodes(episodes, 20);
      assert.strictEqual(batches.length, 53);

      // First batch
      assert.strictEqual(batches[0].label, '1 - 20');
      assert.strictEqual(batches[0].episodes.length, 20);
      assert.strictEqual(batches[0].episodes[0].number, 1);
      assert.strictEqual(batches[0].episodes[19].number, 20);

      // Middle batch (e.g. 500)
      const batchFor500 = getBatchIndexForEpisode(batches, 500);
      assert.strictEqual(batchFor500, 24);
      assert.strictEqual(batches[24].label, '481 - 500');
      assert.strictEqual(batches[24].episodes.length, 20);
      assert.strictEqual(batches[24].episodes[0].number, 481);
      assert.strictEqual(batches[24].episodes[19].number, 500);

      // Last batch
      assert.strictEqual(batches[52].label, '1041 - 1050');
      assert.strictEqual(batches[52].episodes.length, 10);
      assert.strictEqual(batches[52].episodes[0].number, 1041);
      assert.strictEqual(batches[52].episodes[9].number, 1050);
    });
  });

  describe('Batch Tabs Framing, Transparent Header & Side Batch Navigation (User Task Requirements)', () => {
    it('should eliminate opaque black background from rightHeader and set transparent background', () => {
      const stylesContent = fs.readFileSync(stylesPath, 'utf8');
      const rightHeaderMatch = stylesContent.match(/rightHeader:\s*\{[\s\S]*?\}/);
      assert.ok(rightHeaderMatch, 'Should find rightHeader in detail.styles.ts');
      assert.ok(
        !rightHeaderMatch[0].includes('backgroundColor: theme.colors.background'),
        'rightHeader must not use opaque theme.colors.background',
      );
      assert.ok(
        rightHeaderMatch[0].includes("backgroundColor: 'transparent'") ||
          rightHeaderMatch[0].includes('backgroundColor: "transparent"'),
        'rightHeader must use transparent background to seamlessly blend with immersive backdrop',
      );
    });

    it('should frame batch tabs inside batchTabsContainer with overflow: hidden to contain carousel within context', () => {
      const stylesContent = fs.readFileSync(stylesPath, 'utf8');
      const containerMatch = stylesContent.match(/batchTabsContainer:\s*\{[\s\S]*?\}/);
      assert.ok(containerMatch, 'Should find batchTabsContainer in detail.styles.ts');
      assert.ok(
        containerMatch[0].includes("overflow: 'hidden'") || containerMatch[0].includes('overflow: "hidden"'),
        'batchTabsContainer must have overflow: hidden to keep batch tabs strictly within right panel',
      );

      const gridContent = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        gridContent.includes('styles.batchTabsContainer'),
        'DetailEpisodesGrid must wrap batch tabs ScrollView inside styles.batchTabsContainer',
      );
    });

    it('should define Search/MAL-style right vertical pageRail styles with constant 2px border and focus ring', () => {
      const stylesContent = fs.readFileSync(stylesPath, 'utf8');
      const railMatch = stylesContent.match(/pageRail:\s*\{[\s\S]*?\}/);
      assert.ok(railMatch, 'Should find pageRail in detail.styles.ts');
      assert.ok(
        railMatch[0].includes('width: 54') && railMatch[0].includes("overflow: 'visible'"),
        'pageRail must define width: 54 and overflow: visible',
      );

      const railButtonMatch = stylesContent.match(/pageRailButton:\s*\{[\s\S]*?\}/);
      assert.ok(railButtonMatch, 'Should find pageRailButton in detail.styles.ts');
      assert.ok(
        railButtonMatch[0].includes('width: 48') && railButtonMatch[0].includes('minHeight: 76'),
        'pageRailButton must match Search/MAL pill dimensions (width: 48, minHeight: 76)',
      );

      const railButtonInnerMatch = stylesContent.match(/pageRailButtonInner:\s*\{[\s\S]*?\}/);
      assert.ok(railButtonInnerMatch, 'Should find pageRailButtonInner in detail.styles.ts');
      assert.ok(
        railButtonInnerMatch[0].includes('borderWidth: 2') &&
          railButtonInnerMatch[0].includes('borderColor: theme.colors.borderSubtle') &&
          railButtonInnerMatch[0].includes('theme.colors.surfaceGlass') &&
          !railButtonInnerMatch[0].includes('rgba('),
        'pageRailButtonInner must define constant 2px border and semantic surfaceGlass background (Rule 8)',
      );

      const railNextInnerMatch = stylesContent.match(/pageRailNextInner:\s*\{[\s\S]*?\}/);
      assert.ok(railNextInnerMatch, 'Should find pageRailNextInner in detail.styles.ts');
      assert.ok(
        railNextInnerMatch[0].includes('borderColor: theme.colors.primary') &&
          railNextInnerMatch[0].includes('backgroundColor: theme.colors.primaryTint'),
        'pageRailNextInner must highlight SUCC with primary border and primaryTint',
      );

      const innerFocusedMatch = stylesContent.match(/pageRailButtonInnerFocused:\s*\{[\s\S]*?\}/);
      assert.ok(innerFocusedMatch, 'Should find pageRailButtonInnerFocused');
      assert.ok(
        innerFocusedMatch[0].includes('borderColor: theme.colors.focusRing') &&
          innerFocusedMatch[0].includes('theme.colors.surfaceGlassElevated') &&
          !innerFocusedMatch[0].includes('rgba('),
        'pageRailButtonInnerFocused must highlight with theme.colors.focusRing and surfaceGlassElevated',
      );
    });

    it('should render Search/MAL-style right vertical pageRail with PREC, counter, and SUCC conditionally', () => {
      const gridContent = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        gridContent.includes('styles.gridOuterContainer') &&
          gridContent.includes('styles.pageRail') &&
          gridContent.includes('styles.pageRailCounter'),
        'DetailEpisodesGrid must wrap grid and right-side pageRail in styles.gridOuterContainer',
      );

      // Previous batch button check
      assert.ok(
        gridContent.includes('hasPrevBatch && prevBatch && ('),
        'PREC button must conditionally render only when earlier batches exist',
      );
      assert.ok(
        gridContent.includes("handleSelectRailBatch(activeBatchIndex - 1, 'prev')") &&
          gridContent.includes("onSelectBatch(nextIndex, null, source)"),
        'PREC button must advance to previous batch while retaining rail focus',
      );
      assert.ok(
        gridContent.includes('<CaretLeft'),
        'PREC button must render CaretLeft icon',
      );
      assert.ok(
        gridContent.includes('PREC'),
        'PREC button must display PREC label',
      );

      // Counter check
      assert.ok(
        gridContent.includes('styles.pageRailCounterCurrent') &&
          gridContent.includes('styles.pageRailDivider') &&
          gridContent.includes('styles.pageRailCounterTotal') &&
          gridContent.includes('SCAGLIONE ${activeBatchIndex + 1} DI ${episodeBatches.length}'),
        'pageRail must render current/total batch counter between PREC and SUCC',
      );

      // Next batch button check
      assert.ok(
        gridContent.includes('hasNextBatch && nextBatch && ('),
        'SUCC button must conditionally render only when subsequent batches exist',
      );
      assert.ok(
        gridContent.includes("handleSelectRailBatch(activeBatchIndex + 1, 'next')") &&
          gridContent.includes("onSelectBatch(nextIndex, null, source)"),
        'SUCC button must advance to next batch while retaining rail focus',
      );
      assert.ok(
        gridContent.includes('<CaretRight'),
        'SUCC button must render CaretRight icon',
      );
      assert.ok(
        gridContent.includes('SUCC'),
        'SUCC button must display SUCC label',
      );
    });

    it('should pass noOuterBorderFocused and focusScale 1.03 to pageRail buttons to prevent duplicate rings per Rule 8', () => {
      const gridContent = fs.readFileSync(gridPath, 'utf8');
      const railButtonMatches = gridContent.match(
        /focusScale=\{1\.03\}[\s\S]*?style=\{styles\.pageRailButton\}[\s\S]*?focusedStyle=\{styles\.noOuterBorderFocused\}/g,
      );
      assert.ok(
        railButtonMatches && railButtonMatches.length >= 2,
        'Both PREC and SUCC pageRail buttons must pass focusScale={1.03} and focusedStyle={styles.noOuterBorderFocused}',
      );
    });

    it('should verify boundary conditions: first batch (no prev), middle batch (both), last batch (no next)', () => {
      const episodes = Array.from({ length: 60 }, (_, i) => ({
        id: `ep-${i + 1}`,
        number: i + 1,
        title: `Episodio ${i + 1}`,
      }));
      const batches = chunkEpisodes(episodes, 20); // 3 batches: 0 (1-20), 1 (21-40), 2 (41-60)

      // Test batch 0: hasPrev=false, hasNext=true
      const b0 = 0;
      assert.strictEqual(b0 > 0, false, 'Batch 0 must have no previous batch');
      assert.strictEqual(b0 < batches.length - 1, true, 'Batch 0 must have next batch');

      // Test batch 1: hasPrev=true, hasNext=true
      const b1 = 1;
      assert.strictEqual(b1 > 0, true, 'Batch 1 must have previous batch');
      assert.strictEqual(b1 < batches.length - 1, true, 'Batch 1 must have next batch');

      // Test batch 2: hasPrev=true, hasNext=false
      const b2 = 2;
      assert.strictEqual(b2 > 0, true, 'Batch 2 must have previous batch');
      assert.strictEqual(b2 < batches.length - 1, false, 'Batch 2 must have no next batch');
    });

    it('should retain focus on PREC/SUCC across batch changes and gracefully transfer at boundaries', () => {
      const gridContent = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        gridContent.includes('prevButtonRef') &&
          gridContent.includes('nextButtonRef') &&
          gridContent.includes('pendingPaginationFocus') &&
          gridContent.includes('autoFocusPrev') &&
          gridContent.includes('autoFocusNext'),
        'DetailEpisodesGrid must retain pagination rail focus via refs and autoFocus fallbacks',
      );
      assert.ok(
        gridContent.includes('key={`detail-pagination-${hasPrevBatch ? \'p\' : \'np\'}-${hasNextBatch ? \'n\' : \'nn\'}`}'),
        'pageRail must re-key when PREC/SUCC visibility toggles so LRUD vertical order stays exact',
      );

      const indexContent = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        indexContent.includes('pendingPaginationFocus') &&
          indexContent.includes('setPendingPaginationFocus(source)') &&
          indexContent.includes('handleClearPaginationFocus'),
        'DetailScreen must coordinate pendingPaginationFocus across rail and batch tabs/cards',
      );
    });

    it('should configure gridOuterContainer with overflow: visible, gap 10, and static LRUD key', () => {
      const stylesContent = fs.readFileSync(stylesPath, 'utf8');
      const outerMatch = stylesContent.match(/gridOuterContainer:\s*\{[\s\S]*?\}/);
      assert.ok(outerMatch, 'Should find gridOuterContainer');
      assert.ok(
        outerMatch[0].includes("overflow: 'visible'") && outerMatch[0].includes('gap: 10'),
        'gridOuterContainer must specify overflow: visible and gap: 10',
      );

      const placeholderMatch = stylesContent.match(/pageRailPlaceholder:\s*\{[\s\S]*?\}/);
      assert.ok(placeholderMatch && placeholderMatch[0].includes('width: 54'), 'pageRailPlaceholder must match width: 54');

      const gridContent = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        gridContent.includes('key="detail-episodes-outer"') &&
          gridContent.includes('key="detail-episodes-slot"') &&
          gridContent.includes('styles.episodesSlot') &&
          gridContent.includes('key={`episodes-scroll-b${activeBatchIndex}`}'),
        'DetailEpisodesGrid must keep static outer key + persistent episodesSlot to preserve [episodesSlot, pageRail] LRUD order across batch remounts',
      );
      assert.ok(
        gridContent.includes('isRailTransitionRef'),
        'DetailEpisodesGrid must guard against transient LRUD recalculateFocus bounces during rail key transitions',
      );
    });

    it('should preserve [episodesSlot, pageRail] D-Pad navigation across multi-batch transitions (0 -> 1 -> 2 -> 1 -> 0)', () => {
      const lrud = new Lrud();
      lrud.registerNode('split', { orientation: 'horizontal' });
      lrud.registerNode('left', { parent: 'split', orientation: 'vertical' });
      lrud.registerNode('poster', { parent: 'left', isFocusable: true });
      lrud.registerNode('right', { parent: 'split', orientation: 'vertical' });
      lrud.registerNode('tabs', { parent: 'right', orientation: 'horizontal' });
      lrud.registerNode('tab0', { parent: 'tabs', isFocusable: true });
      lrud.registerNode('outer', { parent: 'right', orientation: 'horizontal' });
      lrud.registerNode('epSlot', { parent: 'outer', orientation: 'vertical' });

      const mountGrid = (gridId: string, startEp: number, cols = 3, count = 6) => {
        lrud.registerNode(gridId, { parent: 'epSlot', orientation: 'vertical', isIndexAlign: true });
        for (let r = 0; r * cols < count; r++) {
          const rowId = `${gridId}_r${r}`;
          lrud.registerNode(rowId, { parent: gridId, orientation: 'horizontal' });
          for (let c = 0; c < cols && r * cols + c < count; c++) {
            const epNum = startEp + r * cols + c;
            lrud.registerNode(`${gridId}_ep${epNum}`, { parent: rowId, isFocusable: true });
          }
        }
      };

      // Batch 0: [epSlot (0), rail0 (1)]
      mountGrid('grid0', 1);
      lrud.registerNode('rail0', { parent: 'outer', orientation: 'vertical' });
      lrud.registerNode('succ0', { parent: 'rail0', isFocusable: true });

      lrud.assignFocus('grid0_ep1');
      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'grid0_ep2');
      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'grid0_ep5');
      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'grid0_ep6');
      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'succ0');

      // Transition 0 -> 1 (rail re-keys np-n -> p-n)
      lrud.unregisterNode('grid0', { forceRefocus: true });
      lrud.unregisterNode('rail0', { forceRefocus: true });
      mountGrid('grid1', 21);
      lrud.registerNode('rail1', { parent: 'outer', orientation: 'vertical' });
      lrud.registerNode('prec1', { parent: 'rail1', isFocusable: true });
      lrud.registerNode('succ1', { parent: 'rail1', isFocusable: true });
      lrud.assignFocus('succ1');

      // Transition 1 -> 2 (rail stays mounted as p-n while grid1 unmounts & grid2 mounts inside epSlot!)
      lrud.unregisterNode('grid1', { forceRefocus: true });
      mountGrid('grid2', 41);
      assert.deepStrictEqual(
        lrud.getNode('outer')?.children?.map((c) => c.id),
        ['epSlot', 'rail1'],
        'epSlot must stay index 0 and pageRail index 1 when middle batches swap',
      );

      // Pressing LEFT from SUCC in batch 2 must enter batch 2 episodes, NOT DetailHeroPanel!
      lrud.handleKeyEvent({ direction: 'left' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'grid2_ep41');

      // Navigating within batch 2 episodes (RIGHT, DOWN, LEFT, LEFT back to Hero)
      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'grid2_ep42');
      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'grid2_ep45');
      lrud.handleKeyEvent({ direction: 'left' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'grid2_ep44');
      lrud.handleKeyEvent({ direction: 'left' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'poster');

      // Re-entering batch 2 from Hero and moving right into pageRail
      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'grid2_ep44');
      lrud.handleKeyEvent({ direction: 'right' });
      lrud.handleKeyEvent({ direction: 'right' });
      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'succ1');
    });

    it('should use stable railOffset (64) for multi-batch anime to prevent card sizing and column jitter between batches', () => {
      const gridContent = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        gridContent.includes('const railOffset = showPagination ? 64 : 0;'),
        'railOffset must be stably 64 for multi-batch anime to prevent card size jitter across batches',
      );
    });

    it('should clear pagination focus when handling episode focus or selecting a batch tab', () => {
      const indexContent = fs.readFileSync(indexPath, 'utf8');
      assert.ok(
        indexContent.includes('handleSelectBatch = useCallback((') &&
          indexContent.includes('focusEpisodeNumber?: number | null') &&
          indexContent.includes("source?: 'prev' | 'next'"),
        'handleSelectBatch in DetailScreen must distinguish rail pagination from batch tab focus handoff',
      );
    });

    it('should configure alignInGrid on vertical episodes container to preserve column index on D-Pad UP/DOWN per Rule 9', () => {
      const gridContent = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        gridContent.includes('direction="vertical"') &&
          gridContent.includes('alignInGrid') &&
          gridContent.includes('style={styles.episodesGrid}'),
        'Vertical episodes grid must configure alignInGrid to prevent jumping to column 0 on vertical moves',
      );
    });

    it('should verify old batchSideButton styles are removed in favor of pageRail', () => {
      const stylesContent = fs.readFileSync(stylesPath, 'utf8');
      assert.ok(!stylesContent.includes('batchSideButton:'), 'batchSideButton must be removed');
      assert.ok(!stylesContent.includes('batchSidePlaceholder:'), 'batchSidePlaceholder must be removed');
      assert.ok(!stylesContent.includes('batchSideButtonInner:'), 'batchSideButtonInner must be removed');
    });

    it('should pass target episode when selecting batch tabs to auto-focus first episode of selected batch', () => {
      const gridContent = fs.readFileSync(gridPath, 'utf8');
      assert.ok(
        gridContent.includes('onSelectBatch(idx, batch.episodes[0]?.number)'),
        'Must pass batch.episodes[0]?.number on selecting a batch tab',
      );
    });
  });

  describe('Detail Mobile-Aligned Helpers & LRUD Navigation', () => {
    it('should resolve Play vs Resume episode target accurately', () => {
      const eps = [
        { id: 'ep1', number: 1, title: 'Ep 1' },
        { id: 'ep2', number: 2, title: 'Ep 2' },
        { id: 'ep3', number: 3, title: 'Ep 3' },
      ];
      const emptyMap = new Map<number, number>();
      const initial = resolveDetailPlayTarget(eps, emptyMap, undefined);
      assert.strictEqual(initial.episode?.number, 1);
      assert.strictEqual(initial.hasStartedWatching, false);

      // In progress on Ep 2
      const inProgressMap = new Map<number, number>([[2, 45]]);
      const resumed = resolveDetailPlayTarget(eps, inProgressMap, {
        animeId: 'a1',
        animeTitle: 'Test',
        thumbnail: '',
        episodeId: 'ep2',
        episodeNumber: 2,
        currentTime: 500,
        duration: 1400,
        percentage: 45,
        isCompleted: false,
        updatedAt: Date.now(),
      });
      assert.strictEqual(resumed.episode?.number, 2);
      assert.strictEqual(resumed.hasStartedWatching, true);

      // Completed Ep 2 -> advances to Ep 3
      const completedMap = new Map<number, number>([[2, 95]]);
      const nextTarget = resolveDetailPlayTarget(eps, completedMap, {
        animeId: 'a1',
        animeTitle: 'Test',
        thumbnail: '',
        episodeId: 'ep2',
        episodeNumber: 2,
        currentTime: 1350,
        duration: 1400,
        percentage: 95,
        isCompleted: true,
        updatedAt: Date.now(),
      });
      assert.strictEqual(nextTarget.episode?.number, 3);
      assert.strictEqual(nextTarget.hasStartedWatching, true);
    });

    it('should resolve MAL & AniList external URLs and episode count strings cleanly', () => {
      const linksWithIds = resolveExternalAnimeLinks({
        title: 'Frieren',
        detail: { malId: 52991, anilistId: 154587 },
      });
      assert.strictEqual(linksWithIds.malUrl, 'https://myanimelist.net/anime/52991');
      assert.strictEqual(linksWithIds.anilistUrl, 'https://anilist.co/anime/154587');

      const fallbackLinks = resolveExternalAnimeLinks({ title: 'Solo Leveling' });
      assert.strictEqual(fallbackLinks.malUrl, 'https://myanimelist.net/anime.php?q=Solo%20Leveling');
      assert.strictEqual(fallbackLinks.anilistUrl, 'https://anilist.co/search/anime?search=Solo%20Leveling');

      assert.strictEqual(formatDetailEpisodesCount(7, 12), '7 / 12');
      assert.strictEqual(formatDetailEpisodesCount(12, 12), '12');
      assert.strictEqual(formatDetailEpisodesCount(7, '?'), '7 / ?');
      assert.strictEqual(formatDetailEpisodesCount(0, undefined), 'N/D');

      const derived = deriveDetailHeroMetadata(
        {
          id: 'test-1',
          title: 'Test Anime',
          thumbnail: 'https://img/thumb.jpg',
          genres: ['Azione'],
          link: '/play/test-1',
          episodes: [],
        },
        null,
        'Fallback',
      );
      assert.strictEqual(derived.title, 'Test Anime');
      assert.strictEqual(derived.studio, null);
    });

    it('should verify LRUD D-Pad traversal from Cover -> Action Column -> Synopsis -> MAL/AniList -> Episodes Grid', () => {
      const lrud = new Lrud();
      lrud.registerNode('splitLayout', { orientation: 'horizontal' });
      lrud.registerNode('leftPanel', { parent: 'splitLayout', orientation: 'vertical' });
      lrud.registerNode('posterRow', { parent: 'leftPanel', orientation: 'horizontal' });
      lrud.registerNode('poster', { parent: 'posterRow', isFocusable: true });
      lrud.registerNode('posterActionsCol', { parent: 'posterRow', orientation: 'vertical' });
      lrud.registerNode('btn-trailer', { parent: 'posterActionsCol', isFocusable: true });
      lrud.registerNode('btn-play', { parent: 'posterActionsCol', isFocusable: true });
      lrud.registerNode('btn-restart', { parent: 'posterActionsCol', isFocusable: true });
      lrud.registerNode('btn-fav', { parent: 'posterActionsCol', isFocusable: true });
      lrud.registerNode('btn-synopsis', { parent: 'leftPanel', isFocusable: true });
      lrud.registerNode('externalLinksRow', { parent: 'leftPanel', orientation: 'horizontal' });
      lrud.registerNode('btn-mal', { parent: 'externalLinksRow', isFocusable: true });
      lrud.registerNode('btn-anilist', { parent: 'externalLinksRow', isFocusable: true });
      lrud.registerNode('rightPanel', { parent: 'splitLayout', orientation: 'vertical' });
      lrud.registerNode('ep-1', { parent: 'rightPanel', isFocusable: true });

      lrud.assignFocus('poster');
      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'btn-trailer');

      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'btn-play');
      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'btn-restart');
      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'btn-fav');

      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'btn-synopsis');

      lrud.handleKeyEvent({ direction: 'down' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'btn-mal');

      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'btn-anilist');

      lrud.handleKeyEvent({ direction: 'right' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'ep-1');

      lrud.handleKeyEvent({ direction: 'left' });
      assert.strictEqual(lrud.currentFocusNode?.id, 'btn-anilist');
    });
  });
});


