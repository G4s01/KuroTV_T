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
| 23 | R9.1 Screen Modular Decomposition | 3-tier modular screen structure (orchestrator, components/, <screen>.styles.ts) across all 5 main screens | M10 | USER_REQUEST |
| 24 | R9.2 Settings Stepper GUI & Simplification | Timeline sliders for Quality, Search (3-row auto/threshold/debounce), History Retention with dedicated trash clear; extended Mirror domain selector & unified Versione card | M10 | USER_REQUEST |
| 25 | R9.3 Player Quick Speed Bar & Centered Search | Single-row playback speed selector on D-Pad UP with DOWN dismiss hint; centered virtual keyboard & bounded suggestions | M10 | USER_REQUEST |
| 26 | R9.4 TVFocusable Dynamic Re-theming & OLED Pure Brand | Focus ring real-time re-theming (`rt.themeName`), dynamic keys on settings sections, `#000000` sidebar brand background | M10 | USER_REQUEST |
| 27 | R11.1 Continuous Player Episode Drawer & Dynamic Window | Seamless horizontal carousel without batch pagination, 17-episode dynamic sliding window (`[anchor - 8, anchor + 8]`), prefetch by 3, in-memory cache isolated by `animeSlug`, episode 0 support | M11 | USER_REQUEST |
| 28 | R11.2 Square SVG Theme Buttons & Dedicated Custom Theme | 52x52px square 1:1 buttons, single OLED/Light toggle via `theme-oled`, dedicated Custom theme button joined with wrench button (`customThemeCellWrapper`), immutable presets | M11 | USER_REQUEST |
| 29 | R11.3 Pikachu 5-Color Official Pokémon Palette | Strict palette mapping (`#FAD61D`, `#E19720`, `#F62D14`, `#811E09`, `#000000`), error/danger without red, primary Lemon, accents Dixie, Dark/Light variants | M11 | USER_REQUEST |
| 30 | R11.4 2D Spatial Column Alignment (`alignInGrid`) & Headroom | `alignInGrid` on vertical containers for virtual keyboard, color palette, favorites; container headroom formula enforced | M11 | USER_REQUEST |
| 31 | R11.5 In-Place Theme Reactivity | Elimination of dynamic keys on screen containers; seamless runtime styling via Unistyles without focus drop or sidebar flash | M11 | USER_REQUEST |
| 32 | R11.6 Integrated Manual Search Button | High-contrast "CERCA" button joined inside search bar, bypassing debounce and character thresholds | M11 | USER_REQUEST |
| 33 | R11.7 Startup Loading Scale Suppression & TVSidebar 70ms Debounce | Scaling neutralized on loading container; 70ms focus debounce on sidebar to stop startup/unmount open/close flash; single-source active route isolation (`cleanPath` & `index === activeIndex`) | M11 | USER_REQUEST |
| 34 | R12.1 Episode Carousel Performance & Visual Restoration | Lazy Persistent Mount (`null` on launch, persistent after open), SpatialNavigationRoot isolation (eliminating O(N^2) LRUD teardown loop), restored TelevisionSimple fallback & LinearGradient, ±4 cover window, UI-thread 160ms/140ms slide, instant 0ms mount, static container key, bounded 50-item RAM cache | M12 | USER_REQUEST |
| 35 | R13.1 Detail Batch Carousel Contained & Transparent Header | Contained `batchTabsContainer` with `overflow: 'hidden'`, header background transparent (`backgroundColor: 'transparent'`), eliminated black header box and hero panel overflow | M13 | USER_REQUEST |
| 36 | R13.2 Delicate Vertical Side Buttons & 2D Alignment | Slim 24px semi-transparent pill buttons (`CaretLeft`/`CaretRight` size 18, 0 text), height 100%, `alignInGrid` on vertical episodes grid, deterministic dynamic outer key, safe episode 0 focus handoff, layout placeholder | M13 | USER_REQUEST |
| 37 | R13.3 Cloudflare Wrangler Release Pipeline Hardening | `npm exec -- wrangler` with `--` flag forwarder, unified multi-bucket upload (`kuro-tv` & `kurotv-releases`) with Cloudflare API token | M13 | USER_REQUEST |
| 38 | R14.1 AniSkip v2 Integration & TV Skip Prompt | Precise opening/ending/recap skip intervals via AniSkip v2 API, non-intrusive 'SALTA' visual prompt, manual/auto/disabled settings, post-credits protection | M14 | USER_REQUEST |
| 39 | R14.2 Leanback Exit Confirmation Modal (`ExitModal`) | Back button interception on home screen, isolated SpatialNavigationRoot, 2-action D-Pad dialog (Annulla / Esci) preventing accidental exit | M14 | USER_REQUEST |
| 40 | R14.3 Fullscreen Detail Cover Viewer (`DetailCoverModal`) | High-definition poster viewer modal with autofocus close button and instant escape return | M14 | USER_REQUEST |
| 41 | R14.4 Responsive 2D Grid for Favorites & History | Dynamic column computation based on screen dimensions, 2D column alignment with `alignInGrid`, and reactive screen focus reload | M14 | USER_REQUEST |
| 42 | R14.5 Secure Private R2 Delivery Worker (`kuro-tv`) | Cloudflare Worker reverse proxy with timing-safe Bearer / X-OTA-Token / ?token= authentication and RFC 7233 HTTP Range 206 Partial Content streaming | M14 | USER_REQUEST |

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
| M10 | Modular Decomposition, Steppers & TV UX Polish | 7-section Settings overhaul, timeline steppers, player speed bar, centered search, 411/411 tests | M9 | COMPLETED |
| M11 | Continuous Player, Pokémon Palette & Spatial Grid Polish | Continuous episode drawer, square SVG themes, Pikachu 5-color palette, alignInGrid, in-place theming, manual search button, startup/sidebar fix, 439/439 tests | M10 | COMPLETED |
| M12 | Player Episode Drawer High-Scale Performance & Animation | Lazy Persistent Mount (`null` on start, persistent after open), SpatialNavigationRoot isolation (eliminating O(N^2) LRUD teardown loop), restored TelevisionSimple fallback & LinearGradient, ±4 cover loading window, memoized PlayerEpisodeCard, 9-episode Kitsu window (step 2), bounded 50-item cache, Reanimated UI-thread slide animation (160ms/140ms), instant 0ms mount, static container key, 447/447 tests | M11 | COMPLETED |
| M13 | Detail Batch Redesign, 2D Alignment & Wrangler Release | Contained batch carousel, transparent header, 24px slim semi-transparent lateral buttons, alignInGrid 2D navigation, safe episode 0 handoff, npm exec `--` Wrangler pipeline, 499/499 tests | M12 | COMPLETED |
| M14 | AniSkip v2, Exit Modal, 2D Responsive Grids & Private Cloudflare Worker | Full AniSkip v2 integration, ExitModal on Home back, DetailCoverModal, responsive favorites 2D grid, Cloudflare Worker kuro-tv with timing-safe OTA token & HTTP Range, 558/558 tests | M13 | COMPLETED |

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
- Theme selection & mode toggling (`AppearanceSection` in `src/screens/settings/pages/AppearancePage.tsx`):
  - Supports preset themes (`oled`, `light`, `pikachu`, `orchid`, `rainbow`) with double-state dark/light toggling on active theme selection, plus `custom` 6-role HEX palette.
  - Calls `UnistylesRuntime.setTheme(themeMode)`.
  - Calls `AppStorage.saveSettings({ themeMode })`.
  - Stack root and screen backgrounds adapt live in-place via Unistyles theme tokens.

---

## Code Layout
- `android/app/src/main/res/drawable-*/`: Native Android splash screen drawables.
- `assets/images/`: Official brand icons (`icon.png`, etc.).
- `src/app/settings/`: Expo Router Stack for Hub & Spoke settings (`_layout.tsx`, `index.tsx`, `appearance.tsx`, `playback.tsx`, `sync.tsx`, `mal.tsx`, `source.tsx`, `search.tsx`, `history.tsx`, `about.tsx`).
- `src/components/`: Shared TV UI components (`tv-sidebar.tsx`, `header.tsx`, `tv-focusable.tsx`, `anime-card.tsx`, `tv-badge.tsx`, `tv-button.tsx`, `tv-empty-state.tsx`, `tv-confirm-modal.tsx`, `exit-modal.tsx`).
- `src/constants/`: Shared constants including `changelog.ts` (`CURRENT_CHANGELOG`, `formatChangelog`).
- `src/screens/home/`: Home screen with horizontal category carousels.
- `src/screens/detail/`: Anime detail screen with metadata and episode grid.
- `src/screens/settings/`: Hub & Spoke settings (`index.tsx` Hub with KuroSync Hero Card & live previews, `pages/` for 8 Spoke views, `components/` for section cards and `SettingsHeader`/`SettingsCategoryRow`/`SettingsSubPageShell`/`MalSyncSummaryCard`).
- `src/screens/search/`: Search screen with 2D chunked results.
- `src/screens/player/`: Video player screen with remote control handler.
- `src/services/scraper/`: AnimeWorld scraper and parsers.
- `src/services/kitsu/`: Kitsu Edge API client, episode metadata resolver, and MMKV cache.
- `src/services/updater/`: OTA client (`updater.ts`) and shared reactive `UpdateStore` (`update-store.ts`).
- `src/services/queries/`: TanStack Query hooks and options.
- `tests/`: Unit and E2E test suites executed via `npm test` (769 tests across 206 suites).
