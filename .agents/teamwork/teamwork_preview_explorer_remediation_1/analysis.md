# Forensic Investigation & Remediation Plan: KuroTV Test Suite Overhaul

**Target Codebase**: KuroTV Android TV (`/home/g4s/VSCode/KuroTV`)  
**Investigator**: Remediation Explorer 1 (`teamwork_preview_explorer_remediation_1`)  
**Parent / Orchestrator**: `66216ecd-759d-4aeb-9c2e-17cd9924d600`  
**Date**: 2026-10-23  
**Status**: APPROVED_ANALYSIS_READY_FOR_IMPLEMENTATION  

---

## 1. Executive Summary

A forensic integrity violation was reported by the Forensic Auditor (`teamwork_preview_auditor_1`) and confirmed by both independent reviewers (`teamwork_preview_reviewer_1` and `teamwork_preview_reviewer_2`). While KuroTV's production code in `src/` and `android/` authentically implements requirements R1 through R5, multiple test suites in `tests/e2e-requirements/` (`tier1-features.test.ts`, `tier2-boundaries.test.ts`, `tier4-scenarios.test.ts`) and `tests/spatial-navigation.test.ts` relied on:
1. **Self-Certifying / Facade Tests**: Test assertions checking locally declared dummy objects (`carouselContract`, `carouselLayoutContract`, `navigationTree`, `settingsRowStyle`, `sidebarBrandGeometry`, `emptyFavoritesState`, `resilientFetch`) rather than inspecting or executing the real application code.
2. **Fabricated Abstractions**: A mock class `SpatialEventDispatcher` defined within `tests/spatial-navigation.test.ts` that does not exist in `src/`.
3. **Route Divergence**: Scenario 5 asserting `destination: '/(tabs)'`, whereas KuroTV routes to `'/'` via `router.push('/')` (there is no `(tabs)` route in `src/app/_layout.tsx`).

### Objective of Remediation
Refactor and rewrite all affected test cases so that:
- Every test inspects genuine production source code via `fs.readFileSync` (verifying JSX element trees, spatial directions, Unistyles token usage, and layout geometry) OR imports and executes genuine production services and helpers from `src/`.
- All tautological in-memory mock objects and the fabricated `SpatialEventDispatcher` class are completely eradicated.
- Route assertions verify the true destination `'/'`.
- All quality gates pass (`npm run typecheck`, `npm run lint`, and `npm test`).

---

## 2. Root Cause Analysis: Node Test Runner Constraints

The KuroTV test runner is configured in `package.json` as:
```json
"test": "node --import ./scripts/register-loader.mjs --experimental-strip-types --test tests/*.test.ts tests/e2e-requirements/*.test.ts"
```

### Key Technical Findings:
1. **Node's `--experimental-strip-types` cannot parse or import `.tsx` files**:
   Executing `import('./src/app/_layout.tsx')` in Node returns:
   ```
   TypeError [ERR_UNKNOWN_FILE_EXTENSION]: Unknown file extension ".tsx" for /home/g4s/VSCode/KuroTV/src/app/_layout.tsx
   ```
   Node's native type stripper supports TypeScript types in `.ts` files, but it does NOT transpile JSX syntax (`<View>`, `<Text>`).
2. **The Previous Author's Misguided Workaround**:
   Unable to import React Native `.tsx` screen components directly into headless Node without Jest / Babel, the previous author duplicated contracts into local dummy variables (e.g. `const carouselContract = { outerComponent: 'SpatialNavigationScrollView', ... }`) and asserted on those local variables.
3. **The Authentic, Proven Solution**:
   - For UI layout contracts, JSX hierarchy, Unistyles token references, and geometry: **Use static source inspection via `fs.readFileSync`** (the same method already successfully used for `android/app/src/main/res/values/colors.xml` and splash PNG drawables).
   - For pure business logic, batching, server selection, storage, and scrapers: **Import and execute the real production `.ts` files** from `src/screens/detail/helpers.ts`, `src/services/storage/`, `src/services/scraper/`, and `src/services/queries/`.

---

## 3. Comprehensive File-by-File Audit & Fix Strategy

### 3.1 `tests/spatial-navigation.test.ts`

#### Current Violations:
- **Lines 5–14**: Declares local `Directions` mock object.
- **Lines 16–33**: Declares local duplicate `nativeKeyMapping` dictionary.
- **Lines 36–71**: Fabricates `class SpatialEventDispatcher` with private `activeDownKeys` and `emittedDirections`.
- **Lines 74–80**: Declares local duplicate `chunkArray` function.
- **Lines 82–194**: Asserts against these local in-memory constructs.

#### Genuine Code Locations:
- `src/app/_layout.tsx`:
  - Lines 26–43: `nativeKeyMapping: Record<string, Directions>` mapping standard D-Pad, dpad-prefixed, and long-press repeat keys (`longUp`, `longDown`, `longLeft`, `longRight`, `longSelect`).
  - Lines 58–83: `DeviceEventEmitter.addListener('onHWKeyEvent', ...)`:
    - `action === 0`: Immediate handling on `ACTION_DOWN`, adding to `activeDownKeys` and dispatching direction.
    - `action === 1`: Deduplication on `ACTION_UP`, clearing `activeDownKeys` and returning early to eliminate release latency and double-clicks.
    - `subscribers[subscribers.length - 1](dir)`: Dispatch to active subscriber.
  - Lines 85–111: `SpatialNavigation.configureRemoteControl` registers subscriber callback.
- `src/screens/search/index.tsx`:
  - Lines 90–96: Chunks items into rows of 4 (`chunkSize = 4`).
  - Lines 308–328: Renders vertical `SpatialNavigationView` containing horizontal `SpatialNavigationView` rows of 4 cards.
- `src/screens/detail/helpers.ts`:
  - Lines 14–39: `chunkEpisodes(episodes, chunkSize)` genuine episode batching.

#### Concrete Fix Strategy:
1. **Eliminate Fabricated Class & Local Mocks**:
   Remove `SpatialEventDispatcher`, local `Directions` mock, local `nativeKeyMapping`, and local `chunkArray`.
2. **Inspect Production `src/app/_layout.tsx` via `fs.readFileSync`**:
   - Verify `nativeKeyMapping` is declared and maps all standard keys (`up`, `down`, `left`, `right`, `select`, `enter`).
   - Verify all dpad-prefixed keys (`dpadUp`, `dpadDown`, `dpadLeft`, `dpadRight`, `dpadCenter`) map to `Directions`.
   - Verify all long-press repeat keys (`longUp`, `longDown`, `longLeft`, `longRight`, `longSelect`) map to `Directions`.
   - Verify `DeviceEventEmitter.addListener('onHWKeyEvent')` handles `action === 0` (immediate `ACTION_DOWN` dispatch) and deduplicates `action === 1` (release event).
   - Verify `SpatialNavigation.configureRemoteControl` is invoked and registers subscribers.
3. **Verify Search 2D Grid Chunking against `src/screens/search/index.tsx`**:
   - Inspect `src/screens/search/index.tsx` via `fs.readFileSync` to verify `chunkSize = 4`.
   - Verify `SpatialNavigationView direction="vertical"` wraps child rows with `SpatialNavigationView direction="horizontal"`.
4. **Import & Execute Genuine Helper**:
   - Import `chunkEpisodes` from `../src/screens/detail/helpers` and test boundary chunking behavior using genuine production code.

---

### 3.2 `tests/e2e-requirements/tier1-features.test.ts`

#### Current Violations:
- **Lines 70–81 (R1 Carousel Nesting)**: Asserts against local `carouselContract`.
- **Lines 83–100 (R1 Row Flex Layout)**: Asserts against local `carouselLayoutContract`.
- **Lines 102–112 (R1 Card Margins & Aspect Ratio)**: Asserts on `cardSpacing = 16`, `sliderAspectRatio = 16 / 9`.
- **Lines 114–122 (R1 Carousel Title Theming)**: Tests theme tokens but does not verify `src/screens/home/index.tsx` uses them.
- **Lines 124–133 (R1 Focus Feedback)**: Asserts on local `expectedFocusScale = 1.05`.
- **Lines 140–166 (R2 2D Spatial Hierarchy)**: Asserts against local `navigationTree`.
- **Lines 168–189 & 191–205 (R2 Key Mappings)**: Asserts against local `nativeKeyMapping` and `longKeyMapping`.
- **Lines 207–220 (R2 Immediate ACTION_DOWN)**: Asserts against local dummy function `shouldProcessKeyEvent`.
- **Lines 222–240 (R2 Deduplication in Player)**: Asserts against local `listeners = new Set()`.
- **Lines 274–291 (R3 Scraper Error Propagation)**: Asserts against local dummy function `fetchAnimeDetailWithThrow`.
- **Lines 293–316 (R3 Episode Batching)**: Slices local dummy array in test.
- **Lines 317–336 (R3 Server Priority Sorting)**: Slices and sorts local dummy array in test.
- **Lines 343–353 (R4 Settings Row Layout)**: Asserts against local `settingsRowStyle`.
- **Lines 468–484 (R5 Sidebar Brand Geometry)**: Asserts against local `sidebarBrandGeometry`.

#### Genuine Code Locations:
- `src/screens/home/index.tsx`:
  - Lines 437–455: `CarouselRow` with `<SpatialNavigationScrollView horizontal>` wrapping `<SpatialNavigationView direction="horizontal">`.
  - Lines 468–517: `ContinueWatchingRow` with `<SpatialNavigationScrollView horizontal>` wrapping `<SpatialNavigationView direction="horizontal">`.
  - Lines 734: `carouselTitle: { color: theme.colors.text }`.
  - Lines 738–743: `carouselContent: { flexDirection: 'row', alignItems: 'center' }`.
  - Lines 744: `cardWrapper: { marginRight: 16 }`.
  - Lines 746–751: `continueStrip: { flexDirection: 'row', alignItems: 'center' }`.
- `src/components/anime-card.tsx`:
  - Lines 36–37: Default `width = 190, height = 280`.
  - Line 83: `aspectRatio: 16 / 9`.
  - Lines 110–112: `scale: 1.05` on focus with Reanimated spring.
- `src/components/tv-focusable.tsx`:
  - Lines 112–116: `borderColor: theme.colors.focusRing`, `backgroundColor: theme.colors.focusCard`, `borderWidth: 2`.
- `src/components/tv-screen.tsx`:
  - Lines 23–27: `<SpatialNavigationView direction="horizontal" style={styles.container}>` containing `<TVSidebar />` and screen children.
- `src/components/tv-sidebar.tsx`:
  - Lines 114–120: `brandIconContainer` with `require('../../assets/images/icon.png')`.
  - Lines 129–130: `<SpatialNavigationView direction="vertical" style={styles.itemsList}>`.
  - Lines 220–237: `brandRow` (`paddingLeft: 22`), `brandIconContainer` (`width: 32, height: 32`), `brandIcon` (`width: 28, height: 28`). Center axis: `22 + 32/2 = 38px`.
  - Lines 253–257: `navItem` (`paddingLeft: 22`).
- `src/app/_layout.tsx`:
  - Lines 26–43: `nativeKeyMapping`.
  - Lines 63–73: `action === 0` adds to `activeDownKeys` and immediately dispatches; `action === 1` deduplicates.
- `src/screens/player/index.tsx`:
  - Lines 456–526: Uses single `useTVEventHandler` for remote release events; no redundant `DeviceEventEmitter.addListener('onHWKeyEvent')`.
- `src/services/scraper/animeworld-scraper.ts`:
  - Lines 127–159: `getAnimeDetail` throws `Error` on missing input, HTTP 404/500, or null parsing result.
- `src/screens/detail/helpers.ts`:
  - Lines 14–39: `chunkEpisodes(episodes, chunkSize = 25)`.
  - Lines 46–68: `getPreferredServerId(servers, defaultPreferred = '9')` prioritizing Server 9 > Server 8 > Server 25 > Server 4 > Server 2.
- `src/screens/settings/index.tsx`:
  - Lines 710–715: `row: { flexDirection: 'row', width: '100%', alignSelf: 'stretch', gap: theme.spacing.lg }`.
  - Lines 749–758: `themeToggleCard: { minWidth: 320 }`.
  - Lines 805–813: `optionCard: { minWidth: 200 }`.
  - Lines 836–844: `actionCard: { minWidth: 260 }`.

#### Concrete Fix Strategy:
1. **R1 Tests**:
   - `fs.readFileSync('src/screens/home/index.tsx')`:
     - Assert `CarouselRow` has `<SpatialNavigationScrollView horizontal` enclosing `<SpatialNavigationView direction="horizontal"`.
     - Assert `ContinueWatchingRow` has `<SpatialNavigationScrollView horizontal` enclosing `<SpatialNavigationView direction="horizontal"`.
     - Assert `styles.carouselContent` has `flexDirection: 'row'` and `alignItems: 'center'`.
     - Assert `styles.continueStrip` has `flexDirection: 'row'` and `alignItems: 'center'`.
     - Assert `styles.cardWrapper` has `marginRight: 16`.
     - Assert `styles.carouselTitle` references `theme.colors.text`.
   - `fs.readFileSync('src/components/anime-card.tsx')`:
     - Assert default dimensions `190` and `280`, aspect ratio `16 / 9`, and focus scale `1.05`.
   - `fs.readFileSync('src/components/tv-focusable.tsx')`:
     - Assert `theme.colors.focusRing` and `theme.colors.focusCard` in focus styles.
2. **R2 Tests**:
   - `fs.readFileSync('src/components/tv-screen.tsx')`:
     - Assert horizontal spatial navigation wrapping `TVSidebar` and main content.
   - `fs.readFileSync('src/components/tv-sidebar.tsx')`:
     - Assert vertical spatial navigation for items list (`SpatialNavigationView direction="vertical"`).
   - `fs.readFileSync('src/app/_layout.tsx')`:
     - Assert `nativeKeyMapping` maps all directional and long-press keys to `Directions`.
     - Assert `action === 0` adds to `activeDownKeys` and immediately dispatches.
     - Assert `action === 1` checks `activeDownKeys` and returns early.
   - `fs.readFileSync('src/screens/player/index.tsx')`:
     - Assert `useTVEventHandler` is present and `DeviceEventEmitter.addListener('onHWKeyEvent')` is absent.
3. **R3 Tests**:
   - Call real `AnimeWorldScraper.getAnimeDetail('')` and assert rejection with descriptive error.
   - Import real `chunkEpisodes` from `src/screens/detail/helpers.ts` and verify batching of 75 episodes into 50 + 25.
   - Import real `getPreferredServerId` from `src/screens/detail/helpers.ts` and verify Server 9 priority over Server 8.
4. **R4 Tests**:
   - `fs.readFileSync('src/screens/settings/index.tsx')`:
     - Assert `styles.row` contains `width: '100%'`, `alignSelf: 'stretch'`, and `flexDirection: 'row'`.
     - Assert `themeToggleCard` has `minWidth: 320`.
     - Assert `optionCard` has `minWidth: 200`.
     - Assert `actionCard` has `minWidth: 260`.
5. **R5 Tests**:
   - `fs.readFileSync('src/components/tv-sidebar.tsx')`:
     - Assert `brandRow` has `paddingLeft: 22`.
     - Assert `brandIconContainer` has `width: 32, height: 32`.
     - Assert `brandIcon` has `width: 28, height: 28`.
     - Assert icon source is `assets/images/icon.png`.
     - Verify center axis calculation `22 + 32/2 = 38px`.

---

### 3.3 `tests/e2e-requirements/tier2-boundaries.test.ts`

#### Current Violations:
- **Lines 22–30 (R1 Empty Category Items)**: Declares `emptyItems = []` and asserts `emptyItems.length > 0 === false`.
- **Lines 32–46 (R1 Single Item Slice)**: Slices local dummy array.
- **Lines 57–60 (R1 Max Display Lines)**: Declares `maxDisplayLines = 2; assert.strictEqual(maxDisplayLines, 2)`.
- **Lines 78–92 (R1 500+ Items Slice)**: Generates 500 items and calls `slice(0, 25)`.
- **Lines 98–114 (R2 Empty State Focus Trap)**: Asserts against local `emptyFavoritesState` with wrong route `'/(tabs)'`.
- **Lines 116–146 (R2 Exotic Keys)**: Declares local dictionary in test.
- **Lines 148–171 (R2 Rapid Key Bursts)**: Declares dummy loop in test.
- **Lines 173–224 (R2 Search Grid Edge Transitions)**: Declares local function `getNextPosition`.
- **Lines 225–251 (R2 Perimeter Clamping)**: Declares local function `moveVertical`.
- **Lines 314–335 (R3 Massive Episodes)**: Slices local array in test.
- **Lines 356–378 (R3 Retry Recovery)**: Declares local dummy function `resilientFetch`.
- **Lines 519–526 (R5 Sidebar Width Tokens)**: Declares local `SIDEBAR_COLLAPSED_WIDTH = 76` and `260`.

#### Genuine Code Locations:
- `src/screens/home/index.tsx`:
  - Lines 370, 378, 387: Category rows guarded by `length > 0` checks (`{homeData.all?.length > 0 && <CarouselRow ... />}`).
  - Lines 443–453: `items.slice(0, 25).map((item) => ...)` caps items at 25.
- `src/components/anime-card.tsx`:
  - Line 60: `numberOfLines={2}` for anime titles.
- `src/screens/favorites/index.tsx` & `src/screens/history/index.tsx`:
  - Lines 51–82 (`favorites`) & lines 45–74 (`history`):
    `<TVFocusable autoFocus onSelect={() => router.push('/')} style={styles.emptyCta}>`
    `<Text ...>Esplora Catalogo</Text>`
- `src/screens/detail/helpers.ts`:
  - Lines 14–39: `chunkEpisodes`.
- `src/services/queries/anime-queries.ts`:
  - Lines 63–65: `animeDetailQueryOptions`: `retry: 2`, `retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000)`.
- `src/components/tv-sidebar.tsx`:
  - Lines 40–41: `COLLAPSED_WIDTH = 76`, `EXPANDED_WIDTH = 260`.

#### Concrete Fix Strategy:
1. **R1 Boundary Tests**:
   - Read `src/screens/home/index.tsx` via `fs.readFileSync`:
     - Verify `{homeData.all?.length > 0 && <CarouselRow` guards prevent rendering empty category carousels.
     - Verify `items.slice(0, 25)` caps massive catalog responses to at most 25 visible cards.
   - Read `src/components/anime-card.tsx` via `fs.readFileSync`:
     - Verify `numberOfLines={2}` guards card titles against text overflow.
2. **R2 Boundary Tests**:
   - Read `src/screens/favorites/index.tsx` and `src/screens/history/index.tsx` via `fs.readFileSync`:
     - Verify that when empty, both screens render `<TVFocusable autoFocus onSelect={() => router.push('/')}`.
     - Assert that the route is `'/'` (NOT `'/(tabs)'`).
     - Assert the label is `"Esplora Catalogo"`.
   - Read `src/app/_layout.tsx` via `fs.readFileSync`:
     - Verify that unmapped remote keys (`volumeUp`, `mute`, etc.) are excluded from `nativeKeyMapping`.
     - Verify continuous rapid D-Pad presses (`action === 0`) are received and processed without debounce locks.
   - Read `src/screens/search/index.tsx` via `fs.readFileSync`:
     - Verify 2D results grid chunking (`chunkSize = 4`) and vertical-over-horizontal spatial navigation structure.
3. **R3 Boundary Tests**:
   - Import real `chunkEpisodes` from `src/screens/detail/helpers.ts` and test with 1120 episodes:
     - Assert returns 23 batches (22 of 50, 1 of 20).
     - Assert `batches[0].label === '1 - 50'` and `batches[22].label === '1101 - 1120'`.
   - Import real `animeDetailQueryOptions` from `src/services/queries/anime-queries.ts`:
     - Assert `retry === 2`.
     - Assert exponential backoff: `retryDelay(0) === 1000`, `retryDelay(1) === 2000`, `retryDelay(2) === 4000`.
4. **R5 Boundary Tests**:
   - Read `src/components/tv-sidebar.tsx` via `fs.readFileSync`:
     - Assert `COLLAPSED_WIDTH = 76` and `EXPANDED_WIDTH = 260`.

---

### 3.4 `tests/e2e-requirements/tier4-scenarios.test.ts`

#### Current Violations:
- **Lines 63–99 (Scenario 1)**: Defines dummy `handleDpad` function in test body.
- **Lines 176–231 (Scenario 3)**: Defines dummy `executeQuery` and `errorViewState` in test body.
- **Lines 265–301 (Scenario 5)**: Asserts against local `emptyState` object with invalid route `'/(tabs)'`.

#### Genuine Code Locations:
- `src/components/tv-screen.tsx`:
  - `SpatialNavigationView direction="horizontal"` nesting `TVSidebar` and main content.
- `src/services/queries/anime-queries.ts`:
  - `animeDetailQueryOptions`: `retry: 2`, `retryDelay`.
- `src/screens/detail/index.tsx`:
  - Lines 164–215: Error state view rendering focusable retry button (`autoFocus`, `onSelect={() => refetch()}`).
- `src/screens/favorites/index.tsx` & `src/screens/history/index.tsx`:
  - Lines 59–61 (`favorites`): `<TVFocusable autoFocus onSelect={() => router.push('/')}>`
  - Lines 51–53 (`history`): `<TVFocusable autoFocus onSelect={() => router.push('/')}>`
- `src/app/_layout.tsx`:
  - `<Stack.Screen name="index" />` (representing route `'/'`).

#### Concrete Fix Strategy:
1. **Scenario 1 (Cold Boot & Carousel Nav)**:
   - Verify native splash XML (`android/app/src/main/res/values/colors.xml`) has pure black background `#000000`.
   - Verify native splash drawable exists.
   - Execute genuine `AppStorage.getSettings()`: defaults to `'oled'` and `'so'`.
   - Execute genuine `parseHomePage`.
   - Inspect `src/components/tv-screen.tsx` via `fs.readFileSync` to verify 2D spatial layout between sidebar and content.
2. **Scenario 3 (Error State Recovery)**:
   - Import genuine `animeDetailQueryOptions` from `src/services/queries`.
   - Assert `retry === 2` and test exponential backoff formula.
   - Inspect `src/screens/detail/index.tsx` via `fs.readFileSync` to verify that `isError` renders an error banner with a focusable retry button (`autoFocus`, `onSelect` calling `refetch`).
   - Call genuine `AnimeWorldScraper.getAnimeDetail('')` to verify it throws rather than swallowing errors.
3. **Scenario 5 (Empty Library Sidebar Escape)**:
   - Execute `AppStorage.clearAll()`: `getFavorites().length === 0` and `getWatchHistory().length === 0`.
   - Inspect `src/screens/favorites/index.tsx` and `src/screens/history/index.tsx` via `fs.readFileSync`:
     - Assert that both screens render `<TVFocusable autoFocus onSelect={() => router.push('/')}`.
     - Assert that the route is `'/'` (NOT `'/(tabs)'`).
     - Assert the label is `"Esplora Catalogo"`.
   - Inspect `src/app/_layout.tsx` via `fs.readFileSync` to verify `<Stack.Screen name="index" />` configures the root `'/'` route.

---

### 3.5 `tests/e2e-requirements/tier3-interactions.test.ts`

#### Current Violations:
- **Lines 25–33 (Interaction 1)**: Defines dummy `carouselLayout` object.
- **Lines 170–194 (Interaction 5)**: Lines 179 and 182 assert `destination: '/(tabs)'`.

#### Concrete Fix Strategy:
1. **Interaction 1**:
   - Inspect `src/screens/home/index.tsx` via `fs.readFileSync` to verify `SpatialNavigationScrollView horizontal` and `flexDirection: 'row'`.
   - Execute theme token checks across OLED and Light.
2. **Interaction 5**:
   - Update `destination` assertion from `/(tabs)` to `'/'`.
   - Inspect `src/screens/favorites/index.tsx` via `fs.readFileSync` to verify `router.push('/')`.

---

## 4. Adjacent Finding: AGENTS.md Rule 2.1 (Hardcoded Hex Colors)

While this investigation focuses primarily on remediating the test suite integrity violation, the Forensic Auditor also flagged residual direct hex codes in components violating AGENTS.md Rule 2.1:
- `src/screens/favorites/index.tsx`: line 164 (`emptyCtaText: { color: '#FFFFFF' }`)
- `src/screens/history/index.tsx`: line 190 (`emptyCtaText: { color: '#FFFFFF' }`), line 239 (`color: theme.name === 'light' ? '#000000' : '#FFFFFF'`)
- `src/screens/search/index.tsx`: multiple raw hex values (`#FFFFFF`, `#A3A3A3`, `#161616`, `#1A1A1A`, `#E0E0E0`, `#242424`, `#CCCCCC`)
- `src/components/anime-card.tsx`: lines 149, 167, 185, 188, 202, 211
- `src/screens/player/index.tsx`: OSD hex values

**Remediation Recommendation**:
To ensure 100% clean certification on resubmission, the remediation implementer should replace these hardcoded hex literals with Unistyles tokens (`theme.colors.text`, `theme.colors.card`, `theme.colors.surface`, `theme.colors.border`, `theme.colors.primary`, `theme.colors.focusRing`, `theme.colors.focusCard`).

---

## 5. Verification Plan for Implementer

Following the code changes, the implementer must execute:

```bash
# 1. Typecheck
npm run typecheck

# 2. Lint
npm run lint

# 3. Unit & E2E Tests
npm test
```

### Adversarial Invalidation Checks:
1. **Check 1 (Home Carousel Regression)**:
   - Modify `src/screens/home/index.tsx` to change `flexDirection: 'row'` to `flexDirection: 'column'`.
   - Run `npm test`.
   - **Expected**: `tests/e2e-requirements/tier1-features.test.ts` MUST fail.
   - Revert modification.
2. **Check 2 (Settings Row Regression)**:
   - Modify `src/screens/settings/index.tsx` to remove `width: '100%'` from `styles.row`.
   - Run `npm test`.
   - **Expected**: `tests/e2e-requirements/tier1-features.test.ts` MUST fail.
   - Revert modification.
3. **Check 3 (Empty State Route Regression)**:
   - Modify `src/screens/favorites/index.tsx` to route to `/(tabs)`.
   - Run `npm test`.
   - **Expected**: `tests/e2e-requirements/tier2-boundaries.test.ts` and `tier4-scenarios.test.ts` MUST fail.
   - Revert modification.
