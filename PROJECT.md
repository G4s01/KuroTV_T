# Project: KuroTV Android TV Overhaul & Stabilization

## Architecture
- **Target Platform**: Android TV / Leanback (D-Pad navigation only, 1080p/4K display scale, no touch/mouse).
- **Navigation Engine**: `react-tv-space-navigation` (LRUD 2D spatial graph, SpatialNavigationRoot, SpatialNavigationView, SpatialNavigationScrollView, TVFocusable).
- **Styling & Theming**: `react-native-unistyles` (tokens only, OLED pure black `#000000` vs Pure White `#FFFFFF`, dynamic theme switching).
- **Data & Persistence**:
  - Storage: MMKV via `AppStorage` (`src/services/storage/index.ts`).
  - Cache & Networking: `@tanstack/react-query` (`src/services/queries/`).
  - Web Scraper: Cheerio-based scraper with multi-mirror fallback (`src/services/scraper/`).
- **Native Android TV Layer**: Expo / Android native resources (`android/app/src/main/res/drawable-*/`).

---

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | R1.1 Carousel Horizontal Direction | Category carousels on Home screen scroll horizontally side-by-side | M2 | ORIGINAL_REQUEST §R1 |
| 2 | R1.2 Spatial Navigation Scroll Nesting | Proper nesting of `SpatialNavigationView` inside `SpatialNavigationScrollView` | M2 | ORIGINAL_REQUEST §R1 |
| 3 | R1.3 Card Layout & Theming | Spacing, aspect ratio, `theme.colors.text` for titles, high-contrast focus rings | M2 | ORIGINAL_REQUEST §R1 |
| 4 | R2.1 Remote D-Pad Hardware Events | Process `ACTION_DOWN`, long press events (`longUp`, etc.) without latency | M3 | ORIGINAL_REQUEST §R2 |
| 5 | R2.2 Remote Listener Deduplication | Eliminate double execution of remote commands in video player | M3 | ORIGINAL_REQUEST §R2 |
| 6 | R2.3 Empty State Focus Traps | Provide focusable CTA in empty Favorites and History screens | M3 | ORIGINAL_REQUEST §R2 |
| 7 | R2.4 2D Search Results Grid | Chunk search results into 2D horizontal rows with proper LRUD traversal | M3 | ORIGINAL_REQUEST §R2 |
| 8 | R2.5 Focus Ring Harmonization | Single source of truth for focus border on `TVFocusable`, no double rings | M3 | ORIGINAL_REQUEST §R2 |
| 9 | R3.1 Scraper Error Propagation | Do not swallow errors with `return null`; allow React Query retries | M4 | ORIGINAL_REQUEST §R3 |
| 10 | R3.2 Slug & Navigation ID Integrity | Preserve URL slug in parser so Favorites and deep-links route without 404 | M4 | ORIGINAL_REQUEST §R3 |
| 11 | R3.3 Episode Grid & Playback Launch | Resilient episode batching, empty state handling, and direct playback launch | M4 | ORIGINAL_REQUEST §R3 |
| 12 | R4.1 Settings Card Width Stabilization | Prevent 0-width collapse with `width: '100%'` and `alignSelf: 'stretch'` | M5 | ORIGINAL_REQUEST §R4 |
| 13 | R4.2 Settings Theme Toggle & Purity | OLED Black `#000000` <-> Pure White `#FFFFFF` with Unistyles tokens | M5 | ORIGINAL_REQUEST §R4 |
| 14 | R4.3 Settings Controls & Focus | Consistent TV card styles and clear D-Pad focus on all setting blocks | M5 | ORIGINAL_REQUEST §R4 |
| 15 | R5.1 Android Native Splash Drawables | Replace placeholder Expo chevrons with KuroTV brand logo in drawable densities | M1 | ORIGINAL_REQUEST §R5 |
| 16 | R5.2 Sidebar & Header Brand Logo | Replace red `brandDot` with KuroTV brand icon aligned with navigation icons | M1 | ORIGINAL_REQUEST §R5 |
| 17 | Final E2E Test Suite & Adversarial | 100% pass of E2E test suite (Tiers 1-4) and adversarial coverage hardening | M6 | ORIGINAL_REQUEST Acceptance |
| 18 | R6.1 Dynamic Theme Personalization | 6-role color editor, TV keyboard HEX input, non-invasive pop-up palette, SunMoon & Pikachu themes | M7 | USER_REQUEST |
| 19 | R7.1 Shared UI Components & Design System | Canonical TV components (ScreenHeader, TVBadge, TVButton, TVEmptyState), token purity, zero hardcoded RGBA, 282/282 tests | M8 | USER_REQUEST |
| 20 | R8.1 Episode Previews & Rich Metadata | Kitsu Edge API integration, 16:9 thumbnail grid with cover fallback, 20-batching, MMKV cache | M9 | USER_REQUEST |
| 21 | R8.2 Dynamic Detail Showcase & LRUD Return | Single-line untruncated title, full synopsis, persistent actionButtonsRow with D-Pad left reset | M9 | USER_REQUEST |
| 22 | R8.3 Player Episode Inspector & Error Recovery | Drawer preview section, horizontal error actions in vertical wrapper, resilient handleRetry | M9 | USER_REQUEST |

---

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Branding & Visual Identity (R5) | Splash drawables across 5 densities, TVSidebar and Header brand icons | none | COMPLETED |
| M2 | Home Screen Horizontal Carousels (R1) | Carousel row layout, scroll nesting, card spacing, title theming | none | COMPLETED |
| M3 | 2D Spatial Navigation & D-Pad (R2) | `_layout.tsx` key event handling, player deduplication, empty states, search grid | none | COMPLETED |
| M4 | Anime Detail Data Loading & Grid (R3) | Scraper error handling, parser slug preservation, episode grid launch | none | COMPLETED |
| M5 | Settings Screen UI & Stability (R4) | Row width stabilization, theme toggle tokenization, settings cards | none | COMPLETED |
| M6 | Final E2E Test Pass & Hardening | Pass 100% E2E tests (Tiers 1-4), adversarial test hardening (Tier 5), quality gates | M1, M2, M3, M4, M5, TEST_READY | COMPLETED |
| M7 | Theme Engine & Focus Polish | 6-role theme customization, TV keyboard HEX editing, high-contrast Pikachu themes | M6 | COMPLETED |
| M8 | UI Component Unification & Design System Polish | Reusable TV building blocks (TVBadge, TVButton, TVEmptyState, ScreenHeader), zero RGBA, 282/282 tests | M7 | COMPLETED |
| M9 | Episode Metadata, TV Showcase & Resilient Playback | Kitsu integration, 16:9 grid previews, dynamic showcase, player drawer inspector, retry recovery, 308/308 tests | M8 | COMPLETED |

---

## Interface Contracts
### Spatial Navigation ↔ UI Screens
- All screens must mount within `<TVScreen>` or manage spatial focus root.
- Horizontal scrollable containers must follow:
  ```tsx
  <SpatialNavigationScrollView horizontal contentContainerStyle={styles.row}>
    <SpatialNavigationView direction="horizontal">
      {items.map(item => <TVFocusable ... />)}
    </SpatialNavigationView>
  </SpatialNavigationScrollView>
  ```
- All rows inside vertical scroll views must enforce `width: '100%'` or `alignSelf: 'stretch'`.

### Data Layer ↔ Anime Detail Screen
- `AnimeWorldScraper.getAnimeDetail(identifier: string)`:
  - If network or parsing fails: throws descriptive Error (never returns `null`).
  - `detail.id`: Must retain the URL slug for routing (`slugFromUrl || animeIdAttr || title`).
- `useAnimeDetail(id: string)`:
  - Returns `{ data, isLoading, isError, error, refetch }`.
  - On error, UI displays clear error state with working retry button.

### Settings ↔ Theme Runtime
- `toggleTheme()`:
  - Toggles `themeMode` between `'oled'` and `'light'`.
  - Calls `UnistylesRuntime.setTheme(themeMode)`.
  - Calls `AppStorage.saveSettings({ themeMode })`.
  - Stack root and screen backgrounds must adapt via Unistyles theme tokens.

---

## Code Layout
- `android/app/src/main/res/drawable-*/`: Native Android splash screen drawables.
- `assets/images/`: Official brand icons (`icon.png`, etc.).
- `src/components/`: Shared TV UI components (`tv-sidebar.tsx`, `header.tsx`, `tv-focusable.tsx`, `anime-card.tsx`, `tv-badge.tsx`, `tv-button.tsx`, `tv-empty-state.tsx`).
- `src/screens/home/`: Home screen with horizontal category carousels.
- `src/screens/detail/`: Anime detail screen with metadata and episode grid.
- `src/screens/settings/`: Settings screen with theme toggle and preferences.
- `src/screens/search/`: Search screen with 2D chunked results.
- `src/screens/player/`: Video player screen with remote control handler.
- `src/services/scraper/`: AnimeWorld scraper and parsers.
- `src/services/kitsu/`: Kitsu Edge API client, episode metadata resolver, and MMKV cache.
- `src/services/queries/`: TanStack Query hooks and options.
- `tests/`: Unit and E2E test suites executed via `npm test`.
