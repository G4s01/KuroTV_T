import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Player Episode Drawer Performance Optimization & Animation Suite', () => {
  const drawerPath = path.resolve(
    process.cwd(),
    'src/screens/player/components/PlayerEpisodesDrawer.tsx',
  );
  const cardPath = path.resolve(
    process.cwd(),
    'src/screens/player/components/PlayerEpisodeCard.tsx',
  );
  const playerIndexPath = path.resolve(
    process.cwd(),
    'src/screens/player/index.tsx',
  );

  it('1. should verify smooth UI-thread entrance and exit animation using Reanimated & lazy persistent mount', () => {
    const content = fs.readFileSync(drawerPath, 'utf8');

    assert.ok(
      content.includes('react-native-reanimated'),
      'Must import react-native-reanimated',
    );
    assert.ok(
      content.includes('useSharedValue') &&
        content.includes('useAnimatedStyle') &&
        content.includes('withTiming') &&
        content.includes('Easing'),
      'Must use Reanimated primitives: useSharedValue, useAnimatedStyle, withTiming, Easing',
    );
    assert.ok(
      content.includes('translateY') && content.includes('opacity'),
      'Must animate translateY and opacity on UI thread',
    );
    assert.ok(
      content.includes('AnimatedLinearGradient') ||
        content.includes('Animated.createAnimatedComponent(LinearGradient)'),
      'Must create AnimatedLinearGradient component for 60fps GPU transform',
    );
    assert.ok(
      content.includes('pointerEvents={visible ? \'auto\' : \'none\'}'),
      'Must disable pointerEvents during exit animation to prevent trapping focus',
    );
    assert.ok(
      content.includes('!visibleRef.current'),
      'Must guard exit finished callback with visibleRef to prevent race conditions on rapid re-open',
    );
    assert.ok(
      content.includes('SpatialNavigationRoot') &&
        content.includes('<SpatialNavigationRoot isActive={visible}>'),
      'Must wrap drawer in SpatialNavigationRoot isActive={visible} to isolate spatial navigation when hidden',
    );
    assert.ok(
      content.includes('hasEverBeenVisible'),
      'Must implement lazy persistent mount via hasEverBeenVisible state',
    );
    assert.ok(
      content.includes('!hasEverBeenVisible && !visible'),
      'Must return null only before first open to prevent unmounting and eliminating O(N^2) LRUD teardown',
    );
    assert.ok(
      content.includes('export const PlayerEpisodesDrawer = React.memo<PlayerEpisodesDrawerProps>('),
      'PlayerEpisodesDrawer must be wrapped in React.memo to prevent 250ms video progress re-renders when closed',
    );
    assert.ok(
      content.includes("PlayerEpisodesDrawer.displayName = 'PlayerEpisodesDrawer'"),
      'PlayerEpisodesDrawer must set displayName',
    );
  });

  it('2. should verify initial instant scroll positioning (0ms at mount, 200ms after)', () => {
    const content = fs.readFileSync(drawerPath, 'utf8');

    assert.ok(
      content.includes('scrollDuration'),
      'Must track scrollDuration state',
    );
    assert.ok(
      content.includes('scrollDuration={scrollDuration}'),
      'Must pass dynamic scrollDuration to SpatialNavigationScrollView',
    );
    assert.ok(
      content.includes('setScrollDuration(200)'),
      'Must transition scrollDuration to 200ms after initial mount',
    );
  });

  it('3. should verify cover window radius restricted to +/- 4 episodes', () => {
    const content = fs.readFileSync(drawerPath, 'utf8');

    assert.ok(
      content.includes('Math.abs(ep.number - targetEpNum) <= 4'),
      'Must restrict cover loading to +/- 4 episodes around target episode',
    );
    assert.ok(
      content.includes('const isWithinCoverWindow = Math.abs(ep.number - targetEpNum) <= 4;'),
      'Must compute isWithinCoverWindow flag',
    );
  });

  it('4. should verify continuous unbroken spatial navigation graph and robust cover & synopsis fallbacks', () => {
    const content = fs.readFileSync(drawerPath, 'utf8');
    const indexContent = fs.readFileSync(playerIndexPath, 'utf8');

    // Continuous unbroken spatial navigation: allEpisodes mapped directly into SpatialNavigationView
    assert.ok(
      content.includes('allEpisodes.map((ep) =>'),
      'Must map allEpisodes directly to keep spatial navigation graph unbroken without boundary lockups',
    );
    // Cover fallback: must fallback to seriesFallbackThumbnail when Kitsu lacks individual episode thumbnail
    assert.ok(
      content.includes('seriesFallbackThumbnail'),
      'Must support seriesFallbackThumbnail fallback for episodes within cover window',
    );
    // Synopsis fallback: must fallback to animeDetail.synopsis when Kitsu lacks individual episode synopsis
    assert.ok(
      indexContent.includes('activeDrawerEpMeta?.synopsis ||\n    animeDetail?.synopsis') ||
        indexContent.includes('activeDrawerEpMeta?.synopsis || animeDetail?.synopsis'),
      'Must fallback to animeDetail.synopsis in player index when episode synopsis is missing',
    );
  });

  it('5. should verify dedicated PlayerEpisodeCard with React.memo, restored visual fidelity, and custom comparator', () => {
    const cardContent = fs.readFileSync(cardPath, 'utf8');

    assert.ok(
      cardContent.includes('export const PlayerEpisodeCard = React.memo<PlayerEpisodeCardProps>('),
      'PlayerEpisodeCard must be wrapped in React.memo',
    );
    assert.ok(
      cardContent.includes('prevProps.epThumb === nextProps.epThumb') &&
        cardContent.includes('prevProps.isCurrent === nextProps.isCurrent') &&
        cardContent.includes('prevProps.isWatched === nextProps.isWatched'),
      'PlayerEpisodeCard must implement custom memo comparator for epThumb, isCurrent, isWatched',
    );
    assert.ok(
      cardContent.includes('cachePolicy="disk"'),
      'PlayerEpisodeCard must use cachePolicy="disk" on expo-image',
    );
    assert.ok(
      cardContent.includes('styles.noOuterBorderFocused'),
      'PlayerEpisodeCard must use noOuterBorderFocused to prevent double focus border',
    );
    assert.ok(
      cardContent.includes('focusedStyle={focusedStyle}'),
      'PlayerEpisodeCard must pass focusedStyle to outer SpatialNavigationFocusableView',
    );
    assert.ok(
      cardContent.includes('styles.drawerEpInnerFocused'),
      'PlayerEpisodeCard must maintain 2px high contrast focus ring on inner container',
    );
    assert.ok(
      cardContent.includes('TelevisionSimple'),
      'PlayerEpisodeCard must render Phosphor TelevisionSimple icon on fallback',
    );
    assert.ok(
      cardContent.includes('LinearGradient'),
      'PlayerEpisodeCard must render LinearGradient overlay uniformly on cards',
    );
    assert.ok(
      cardContent.includes('DefaultFocus enable={isCurrent}'),
      'PlayerEpisodeCard must wrap active card in DefaultFocus enable={isCurrent}',
    );
    assert.ok(
      !cardContent.includes('nodeRef.current?.focus()'),
      'PlayerEpisodeCard must not use redundant imperative setTimeout focus on mount',
    );
    assert.ok(
      cardContent.includes('SpatialNavigationFocusableView'),
      'PlayerEpisodeCard must use lightweight direct SpatialNavigationFocusableView to avoid Reanimated worklet overhead',
    );
    assert.ok(
      !cardContent.includes('<TVFocusable'),
      'PlayerEpisodeCard must NOT wrap in heavy TVFocusable with spring worklets',
    );
  });

  it('6. should verify dynamic Kitsu sliding window reduced to +/- 4, step by 2, and decoupled deps', () => {
    const indexContent = fs.readFileSync(playerIndexPath, 'utf8');

    assert.ok(
      indexContent.includes('anchor - 4') && indexContent.includes('anchor + 4'),
      'drawerEpisodeNumbers must request +/- 4 window around anchor (9 episodes max)',
    );
    assert.ok(
      indexContent.includes('diff >= 2') && indexContent.includes('diff <= -2'),
      'handleFocusEpisode must shift metadata anchor on diff of 2',
    );
    assert.ok(
      indexContent.includes('Math.floor(diff / 2) * 2') ||
        indexContent.includes('Math.floor(Math.abs(diff) / 2) * 2'),
      'handleFocusEpisode must advance or retract anchor in steps of 2',
    );
    assert.ok(
      !indexContent.includes('activeDrawerEpisode?.number, currentEpisodeNumber]'),
      'drawerEpisodeNumbers deps must NOT depend on activeDrawerEpisode?.number',
    );
    assert.ok(
      indexContent.includes('keys.length <= 50'),
      'accumulatedMetadataMap must be bounded to 50 items',
    );
    assert.ok(
      indexContent.includes('slice(0, 50)'),
      'accumulatedMetadataMap must prune entries beyond 50',
    );
    assert.ok(
      indexContent.includes('metadataAnchorRef.current'),
      'Must track metadataAnchorRef for sorting bounded cache and stabilizing handleFocusEpisode',
    );
  });

  it('7. should verify static vertical key and removal of dead batching code per AGENTS.md Rule 16', () => {
    const drawerContent = fs.readFileSync(drawerPath, 'utf8');
    const indexContent = fs.readFileSync(playerIndexPath, 'utf8');

    assert.ok(
      drawerContent.includes('key="drawer-vertical-container"'),
      'PlayerEpisodesDrawer must use static key on vertical SpatialNavigationView',
    );
    assert.ok(
      !drawerContent.includes('key={`drawer-vertical-batch-'),
      'PlayerEpisodesDrawer must NOT use dynamic batch key',
    );
    assert.ok(
      !drawerContent.includes('getBatchRangeLabel'),
      'PlayerEpisodesDrawer must NOT contain dead getBatchRangeLabel code',
    );
    assert.ok(
      !indexContent.includes('safeDrawerBatchIndex'),
      'player/index.tsx must NOT maintain safeDrawerBatchIndex state',
    );
  });

  it('8. should verify referential stability of callbacks and memoized card mapping', () => {
    const drawerContent = fs.readFileSync(drawerPath, 'utf8');
    const indexContent = fs.readFileSync(playerIndexPath, 'utf8');

    // Memoized episode cards
    assert.ok(
      drawerContent.includes('renderedEpisodeCards = useMemo('),
      'PlayerEpisodesDrawer must memoize rendered episode cards array with useMemo',
    );
    assert.ok(
      drawerContent.includes('if (!hasEverBeenVisible) return [];'),
      'PlayerEpisodesDrawer must avoid mapping 1000+ episode cards before the drawer has ever been opened',
    );
    assert.ok(
      drawerContent.includes('{renderedEpisodeCards}'),
      'PlayerEpisodesDrawer must render memoized cards array directly',
    );

    // resetOsdTimer with [] deps and activeOverlayRef
    assert.ok(
      indexContent.includes("activeOverlayRef.current === 'none'"),
      'resetOsdTimer must check activeOverlayRef.current instead of depending on activeOverlay',
    );
    assert.ok(
      indexContent.includes('const resetOsdTimer = useCallback(() => {') &&
        indexContent.includes('}, []);'),
      'resetOsdTimer must have stable [] dependency array',
    );

    // handleSwitchEpisode ref stability
    assert.ok(
      indexContent.includes('animeDetailRef.current?.title') &&
        indexContent.includes('currentEpisodeRef.current?.thumbnail'),
      'handleSwitchEpisode must use animeDetailRef and currentEpisodeRef for stable callback reference',
    );
    assert.ok(
      indexContent.includes('}, [animeSlug, resetOsdTimer]);') ||
        indexContent.includes('}, [animeSlug]);'),
      'handleSwitchEpisode must not re-create on activeOverlay, currentEpisode, or animeDetail changes',
    );

    // handleCloseDrawer
    assert.ok(
      indexContent.includes('const handleCloseDrawer = useCallback('),
      'player/index.tsx must define memoized handleCloseDrawer',
    );
    assert.ok(
      indexContent.includes('onClose={handleCloseDrawer}'),
      'player/index.tsx must pass stable handleCloseDrawer to PlayerEpisodesDrawer onClose prop',
    );
  });

  it('9. should verify compact 960x540dp drawer sizing (minHeight 315, 184x104 cards, CARD_SLOT 196) and monospace propagation', () => {
    const drawerContent = fs.readFileSync(drawerPath, 'utf8');
    const stylesContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/screens/player/player.styles.ts'),
      'utf8',
    );

    assert.ok(
      drawerContent.includes('export const CARD_SLOT = 196;'),
      'PlayerEpisodesDrawer must export CARD_SLOT = 196 (184 card + 12 gap)',
    );
    assert.ok(
      stylesContent.includes('minHeight: 315'),
      'drawerInner must compact to minHeight: 315 (~58% of 540dp viewport)',
    );
    assert.ok(
      /drawerPreviewSection:\s*\{[^}]*height:\s*88/s.test(stylesContent),
      'drawerPreviewSection must compact to height: 88',
    );
    assert.ok(
      /drawerPreviewThumbContainer:\s*\{[^}]*width:\s*152,\s*height:\s*86/s.test(stylesContent),
      'drawerPreviewThumbContainer must be 152x86',
    );
    assert.ok(
      /drawerEpCard:\s*\{[^}]*width:\s*184,\s*height:\s*104/s.test(stylesContent),
      'drawerEpCard must be 184x104',
    );
    assert.ok(
      /drawerEpisodesRow:\s*\{[^}]*minHeight:\s*116/s.test(stylesContent),
      'drawerEpisodesRow must enforce minHeight: 116 (>= 104 * 1.05 + 6)',
    );
    assert.ok(
      /drawerScrollView:\s*\{[^}]*height:\s*122/s.test(stylesContent),
      'drawerScrollView must enforce height: 122',
    );
    assert.ok(
      /drawerPreviewTitle:\s*\{[^}]*fontFamily:\s*theme\.typography\.fontFamily/s.test(stylesContent) &&
        /drawerPreviewSynopsis:\s*\{[^}]*fontFamily:\s*theme\.typography\.fontFamily/s.test(stylesContent) &&
        /drawerEpNumber:\s*\{[^}]*fontFamily:\s*theme\.typography\.fontFamily/s.test(stylesContent),
      'Drawer badge, title, synopsis, and episode card texts must propagate monospace fontFamily',
    );
  });
});
