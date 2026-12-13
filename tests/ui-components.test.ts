import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

describe('Unified TV UI Components & Design System Contracts', () => {
  const componentsIndexPath = path.resolve(process.cwd(), 'src/components/index.ts');
  const headerPath = path.resolve(process.cwd(), 'src/components/header.tsx');
  const badgePath = path.resolve(process.cwd(), 'src/components/tv-badge.tsx');
  const buttonPath = path.resolve(process.cwd(), 'src/components/tv-button.tsx');
  const emptyStatePath = path.resolve(process.cwd(), 'src/components/tv-empty-state.tsx');

  describe('Component Exports & API Surface', () => {
    it('should export all unified components from src/components/index.ts', () => {
      assert.ok(fs.existsSync(componentsIndexPath), 'src/components/index.ts must exist');
      const content = fs.readFileSync(componentsIndexPath, 'utf8');

      assert.ok(content.includes("export * from './screen-header'") || content.includes("export * from './header'"), 'Must export ScreenHeader');
      assert.ok(content.includes("export * from './tv-button'"), 'Must export TVButton');
      assert.ok(content.includes("export * from './tv-badge'"), 'Must export TVBadge');
      assert.ok(content.includes("export * from './tv-empty-state'"), 'Must export TVEmptyState');
      assert.ok(content.includes("export * from './tv-screen'"), 'Must export TVScreen');
      assert.ok(content.includes("export * from './tv-focusable'"), 'Must export TVFocusable');
      assert.ok(content.includes("export * from './anime-card'"), 'Must export AnimeCard');
      assert.ok(content.includes("export * from './tv-sidebar'"), 'Must export TVSidebar');

      const headerContent = fs.readFileSync(headerPath, 'utf8');
      assert.ok(headerContent.includes('export const ScreenHeader') || headerContent.includes('export function ScreenHeader'), 'ScreenHeader component must be exported');
      assert.ok(headerContent.includes('export const TVHeader = ScreenHeader'), 'TVHeader alias must be exported');

      const badgeContent = fs.readFileSync(badgePath, 'utf8');
      assert.ok(badgeContent.includes('export const TVBadge') || badgeContent.includes('export function TVBadge'), 'TVBadge component must be exported');

      const buttonContent = fs.readFileSync(buttonPath, 'utf8');
      assert.ok(buttonContent.includes('export const TVButton') || buttonContent.includes('export function TVButton'), 'TVButton component must be exported');

      const emptyStateContent = fs.readFileSync(emptyStatePath, 'utf8');
      assert.ok(emptyStateContent.includes('export const TVEmptyState') || emptyStateContent.includes('export function TVEmptyState'), 'TVEmptyState component must be exported');
    });
  });

  describe('ScreenHeader Component Contract (src/components/header.tsx)', () => {
    it('should verify ScreenHeader defines hero, title, and subtitle typography sizing', () => {
      assert.ok(fs.existsSync(headerPath), 'header.tsx must exist');
      const content = fs.readFileSync(headerPath, 'utf8');

      assert.ok(content.includes("size === 'hero' && styles.titleHero"), 'ScreenHeader must support hero size');
      assert.ok(content.includes("size === 'subtitle' && styles.titleSubtitle"), 'ScreenHeader must support subtitle size');
      assert.ok(content.includes('marginBottom: theme.spacing.md'), 'ScreenHeader must use compact spacing.md bottom margin');
      assert.ok(content.includes('fontFamily: theme.typography.title.fontFamily'), 'ScreenHeader title must propagate fontFamily');
      assert.ok(content.includes('letterSpacing: theme.typography.title.letterSpacing'), 'ScreenHeader title must propagate letterSpacing');
      assert.ok(content.includes('theme.typography.title.fontSize'), 'ScreenHeader default must bind to typography.title.fontSize');
      assert.ok(content.includes('theme.typography.hero.fontSize'), 'ScreenHeader hero must bind to typography.hero.fontSize');
      assert.ok(content.includes('theme.typography.subtitle.fontSize'), 'ScreenHeader subtitle must bind to typography.subtitle.fontSize');
      assert.ok(content.includes('textTransform: theme.typography.title.textTransform'), 'ScreenHeader title must preserve uppercase textTransform');
      assert.ok(content.includes('color: theme.colors.text'), 'ScreenHeader title must use theme.colors.text');
      assert.ok(content.includes('color: theme.colors.textSecondary'), 'ScreenHeader subtitle must use theme.colors.textSecondary');
    });

    it('should verify dead code removal in header.tsx', () => {
      const content = fs.readFileSync(headerPath, 'utf8');

      // Unused setInterval time updates, obsolete house/gear navbar links
      assert.ok(!content.includes('setInterval(updateTime'), 'header.tsx must not contain unneeded setInterval clock timer');
      assert.ok(!content.includes("router.push('/settings')"), 'header.tsx must not contain hardcoded nav buttons');
      assert.ok(!content.includes("router.push('/')"), 'header.tsx must not contain hardcoded nav buttons');
    });
  });

  describe('TVBadge Component Contract (src/components/tv-badge.tsx)', () => {
    it('should verify TVBadge supports required variants with theme tokens and no hardcoded RGBA', () => {
      assert.ok(fs.existsSync(badgePath), 'tv-badge.tsx must exist');
      const content = fs.readFileSync(badgePath, 'utf8');

      assert.ok(content.includes('theme.colors.primary'), 'TVBadge must use primary color token');
      assert.ok(content.includes('theme.colors.primaryTint'), 'TVBadge must use primaryTint token');
      assert.ok(content.includes('theme.colors.surfaceGlass'), 'TVBadge must use surfaceGlass token');
      assert.ok(content.includes('theme.colors.borderSubtle'), 'TVBadge must use borderSubtle token');
      assert.ok(content.includes('theme.colors.success'), 'TVBadge must use success color token');
      assert.ok(content.includes('theme.colors.warning'), 'TVBadge must use warning color token');
      assert.ok(content.includes('theme.colors.error'), 'TVBadge must use error color token');
      assert.ok(!content.includes('rgba('), 'TVBadge must not contain hardcoded rgba color literals');
      assert.ok(content.includes('fontFamily: theme.typography.fontFamily'), 'TVBadge text must propagate monospace fontFamily');
      assert.ok(content.includes("textTransform: 'uppercase'"), 'TVBadge text must enforce uppercase');
      assert.ok(content.includes('size === \'sm\' ? styles.sizeSm : styles.sizeMd'), 'TVBadge must support sm and md sizes');
      assert.ok(content.includes('text_success'), 'TVBadge must define text_success style');
      assert.ok(content.includes('text_warning'), 'TVBadge must define text_warning style');
      assert.ok(content.includes('text_error'), 'TVBadge must define text_error style');
    });
  });

  describe('TVButton Component Contract (src/components/tv-button.tsx)', () => {
    it('should verify TVButton integrates TVFocusable with 2px borders, icon sizing, and no double outer rings', () => {
      assert.ok(fs.existsSync(buttonPath), 'tv-button.tsx must exist');
      const content = fs.readFileSync(buttonPath, 'utf8');

      assert.ok(content.includes('<TVFocusable'), 'TVButton must wrap TVFocusable for spatial navigation');
      assert.ok(content.includes('noOuterBorderFocused'), 'TVButton must suppress duplicate outer focus ring');
      assert.ok(content.includes('borderWidth: 2'), 'TVButton innerBase must have borderWidth: 2 for subpixel jitter prevention');
      assert.ok(content.includes('minWidth: 160') && content.includes('minWidth: 136'), 'TVButton must enforce compact minWidth per Rule 8');
      assert.ok(content.includes('fontFamily: theme.typography.fontFamily'), 'TVButton must propagate monospace fontFamily');
      assert.ok(content.includes('wrapperIcon'), 'TVButton must support compact wrapper for icon size');
      assert.ok(content.includes('sizeIcon'), 'TVButton must define sizeIcon style');
      assert.ok(content.includes('theme.colors.focusRing'), 'TVButton focused state must use theme.colors.focusRing');
      assert.ok(content.includes('theme.colors.focusCard'), 'TVButton focused state must use theme.colors.focusCard');
      assert.ok(content.includes('shadowColor: \'#000000\''), 'TVButton focused state must use #000000 shadow');
    });
  });

  describe('TVEmptyState Component Contract (src/components/tv-empty-state.tsx)', () => {
    it('should verify TVEmptyState connects icon, title, subtitle, and action button', () => {
      assert.ok(fs.existsSync(emptyStatePath), 'tv-empty-state.tsx must exist');
      const content = fs.readFileSync(emptyStatePath, 'utf8');

      assert.ok(content.includes('<TVButton'), 'TVEmptyState must render TVButton for CTA action');
      assert.ok(content.includes('paddingVertical: 44'), 'TVEmptyState must use compact vertical padding');
      assert.ok(content.includes('fontFamily: theme.typography.subtitle.fontFamily'), 'TVEmptyState title must propagate fontFamily');
      assert.ok(content.includes('fontSize: theme.typography.subtitle.fontSize'), 'TVEmptyState title must use subtitle typography');
      assert.ok(content.includes('color: theme.colors.textSecondary'), 'TVEmptyState subtitle must use textSecondary token');
      assert.ok(content.includes("textTransform: 'uppercase'"), 'TVEmptyState must enforce uppercase styling');
    });
  });

  describe('Cross-Screen Unification Verification', () => {
    it('should verify FavoritesScreen, HistoryScreen, and SettingsScreen use ScreenHeader', () => {
      const favContent = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/favorites/index.tsx'), 'utf8');
      const histContent = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/history/index.tsx'), 'utf8');
      const settingsContent = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/settings/index.tsx'), 'utf8');

      assert.ok(favContent.includes('<ScreenHeader'), 'FavoritesScreen must use ScreenHeader');
      assert.ok(favContent.includes('title="I Tuoi Preferiti"'), 'FavoritesScreen must pass title to ScreenHeader');

      assert.ok(histContent.includes('<ScreenHeader'), 'HistoryScreen must use ScreenHeader');
      assert.ok(histContent.includes('title="Cronologia di Visione"'), 'HistoryScreen must pass title to ScreenHeader');

      assert.ok(settingsContent.includes('<ScreenHeader'), 'SettingsScreen must use ScreenHeader');
      assert.ok(settingsContent.includes('title="Impostazioni"'), 'SettingsScreen must pass title to ScreenHeader');
      assert.ok(settingsContent.includes('size="hero"'), 'SettingsScreen must render hero size ScreenHeader');
    });

    it('should verify elimination of duplicate header styles across screens', () => {
      const favContent = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/favorites/index.tsx'), 'utf8');
      const histContent = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/history/index.tsx'), 'utf8');
      const settingsContent = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/settings/index.tsx'), 'utf8');

      // Duplicate styles should be removed
      assert.ok(!favContent.includes('header: {\n    marginBottom: theme.spacing.xl'), 'FavoritesScreen must not define duplicate header style');
      assert.ok(!histContent.includes('header: {\n    marginBottom: theme.spacing.xl'), 'HistoryScreen must not define duplicate header style');
      assert.ok(!settingsContent.includes('headerArea: {\n    marginBottom: theme.spacing.xl'), 'SettingsScreen must not define duplicate headerArea style');
    });

    it('should verify DetailScreen uses TVBadge and eliminates hardcoded RGBA badge/card colors', () => {
      const detailDir = path.resolve(process.cwd(), 'src/screens/detail');
      const detailFiles = [
        'components/DetailHeroPanel.tsx',
        'components/DetailEpisodesGrid.tsx',
        'components/DetailEpisodeCard.tsx',
        'components/DetailCoverModal.tsx',
        'helpers.ts',
        'index.tsx',
        'detail.styles.ts',
      ];
      const detailContent = detailFiles
        .filter((f) => fs.existsSync(path.resolve(detailDir, f)))
        .map((f) => fs.readFileSync(path.resolve(detailDir, f), 'utf8'))
        .join('\n');

      assert.ok(detailContent.includes('<TVBadge'), 'DetailScreen must utilize TVBadge component');
      assert.ok(detailContent.includes('variant="warning"'), 'DetailScreen must render warning TVBadge for rating');
      assert.ok(detailContent.includes('variant="success"'), 'DetailScreen must render success TVBadge for status');
      assert.ok(detailContent.includes('variant="subtle"'), 'DetailScreen must render subtle TVBadge for genres');

      // Verify no hardcoded rgba in badge/panel/card/backdrop styles
      assert.ok(!detailContent.includes('rgba('), 'Detail screen modules must not use hardcoded rgba color literals');
      assert.ok(detailContent.includes('theme.colors.scrimStart'), 'Detail screen must use theme.colors.scrim* tokens');
      assert.ok(detailContent.includes('theme.colors.surfaceGlass'), 'Detail screen must use theme.colors.surfaceGlass token');
      assert.ok(detailContent.includes('fontFamily: theme.typography.fontFamily'), 'Detail screen styles must propagate monospace fontFamily');
    });

    it('should verify SearchScreen, FavoritesScreen, and HistoryScreen use TVEmptyState', () => {
      const searchContent = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/search/index.tsx'), 'utf8');
      const favContent = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/favorites/index.tsx'), 'utf8');
      const histContent = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/history/index.tsx'), 'utf8');

      assert.ok(searchContent.includes('<TVEmptyState'), 'SearchScreen must render TVEmptyState component');
      assert.ok(searchContent.includes('title="Nessun risultato trovato"'), 'SearchScreen must pass title to TVEmptyState');

      assert.ok(favContent.includes('<TVEmptyState'), 'FavoritesScreen must render TVEmptyState component');
      assert.ok(favContent.includes('title="Nessun anime nei preferiti"'), 'FavoritesScreen must pass title to TVEmptyState');

      assert.ok(histContent.includes('<TVEmptyState'), 'HistoryScreen must render TVEmptyState component');
      assert.ok(histContent.includes('title="Nessuna cronologia"'), 'HistoryScreen must pass title to TVEmptyState');
    });
  });
});
