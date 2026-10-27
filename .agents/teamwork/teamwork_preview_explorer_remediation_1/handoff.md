# Remediation Handoff Report — KuroTV Test Suite Overhaul

**Agent**: Remediation Explorer 1 (`teamwork_preview_explorer_remediation_1`)  
**Target**: Orchestrator (`66216ecd-759d-4aeb-9c2e-17cd9924d600`)  
**Date**: 2026-10-23  
**Status**: COMPLETE  
**Primary Deliverable**: `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_remediation_1/analysis.md`  

---

## 1. Observation

1. **Test Runner Mechanics**:
   - `package.json` line 10 configures:
     `"test": "node --import ./scripts/register-loader.mjs --experimental-strip-types --test tests/*.test.ts tests/e2e-requirements/*.test.ts"`
   - Node `--experimental-strip-types` cannot load or parse `.tsx` files:
     `TypeError [ERR_UNKNOWN_FILE_EXTENSION]: Unknown file extension ".tsx" for /home/g4s/VSCode/KuroTV/src/app/_layout.tsx`
   - Therefore, direct imports of React Native JSX components (`.tsx`) into headless Node are unsupported without compilation.

2. **Self-Certifying / Facade Tests in `tests/e2e-requirements/tier1-features.test.ts`**:
   - Lines 70–81: Declares local object `const carouselContract = { outerComponent: 'SpatialNavigationScrollView', outerHorizontalProp: true, ... }` and asserts against its own properties.
   - Lines 85–99: Declares local object `const carouselLayoutContract = { carouselContent: { flexDirection: 'row', alignItems: 'center' }, ... }` and asserts against its own properties.
   - Lines 102–112: Tautological assertion `const cardSpacing = 16; assert.strictEqual(cardSpacing, 16);`.
   - Lines 141–166: Declares local object `const navigationTree = { ... }` and asserts against its own properties.
   - Lines 168–205: Re-declares `const nativeKeyMapping = { ... }` and `longKeyMapping` locally in test body.
   - Lines 207–220: Declares local function `function shouldProcessKeyEvent(event) { ... }` in test body.
   - Lines 222–240: Declares local `const listeners = new Set<string>()` and asserts `listeners.size === 1`.
   - Lines 274–291: Declares local function `async function fetchAnimeDetailWithThrow(...)` instead of invoking `AnimeWorldScraper.getAnimeDetail`.
   - Lines 293–336: Slices and sorts local dummy arrays instead of testing `src/screens/detail/helpers.ts` (`chunkEpisodes`, `getPreferredServerId`).
   - Lines 344–353: Declares local object `const settingsRowStyle = { width: '100%', alignSelf: 'stretch', flexDirection: 'row' }` and asserts on that local object.
   - Lines 470–484: Declares local object `const sidebarBrandGeometry = { containerWidth: 32, ... }` and asserts on that local object.

3. **Self-Certifying / Facade Tests in `tests/e2e-requirements/tier2-boundaries.test.ts`**:
   - Lines 22–30: Slices local empty array `const emptyItems: AnimeItem[] = [];`.
   - Lines 33–46 & 79–92: Slices local dummy arrays.
   - Lines 99–114: Declares local object `const emptyFavoritesState = { emptyStateCTA: { label: 'Esplora Catalogo', targetRoute: '/(tabs)', isFocusable: true } }` and asserts on that local object with non-existent route `'/(tabs)'`.
   - Lines 148–171: Declares dummy loop `function dispatchKey(dir)` inside test.
   - Lines 178–223: Declares dummy math function `function getNextPosition(...)` inside test.
   - Lines 225–251: Declares dummy function `function moveVertical(...)` inside test.
   - Lines 356–378: Declares dummy function `async function resilientFetch(...)` inside test.
   - Lines 520–526: Asserts `const SIDEBAR_COLLAPSED_WIDTH = 76; assert.strictEqual(SIDEBAR_COLLAPSED_WIDTH, 76);`.

4. **Fabricated Class in `tests/spatial-navigation.test.ts`**:
   - Lines 36–71: Declares `class SpatialEventDispatcher { private activeDownKeys = new Set<string>(); ... }` and tests its methods. `SpatialEventDispatcher` does not exist anywhere in `src/`.

5. **Route Divergence in Scenario 5 (`tier4-scenarios.test.ts`) & Interactions (`tier3-interactions.test.ts`)**:
   - `tier4-scenarios.test.ts` lines 283 & 299: Asserts `targetRoute: '/(tabs)'` and `navigationResult.destination === '/(tabs)'`.
   - `tier3-interactions.test.ts` lines 179 & 182: Asserts `destination: '/(tabs)'`.
   - Real production code:
     - `src/screens/favorites/index.tsx` line 61: `<TVFocusable autoFocus onSelect={() => router.push('/')}>`
     - `src/screens/history/index.tsx` line 53: `<TVFocusable autoFocus onSelect={() => router.push('/')}>`
     - `src/app/_layout.tsx` lines 148–155: Stack routes are `index` (`'/'`), `detail`, `player`, `settings`, `search`, `favorites`, `history`. No `(tabs)` exists.

6. **Genuine Production Implementation Verified**:
   - `src/screens/home/index.tsx`: Lines 437–455 & 468–517 wrap `SpatialNavigationScrollView horizontal` around `SpatialNavigationView direction="horizontal"`. Lines 738–751 define `flexDirection: 'row'`, `alignItems: 'center'`, `marginRight: 16`.
   - `src/app/_layout.tsx`: Lines 26–43 define `nativeKeyMapping`. Lines 58–83 handle `action === 0` (immediate `ACTION_DOWN` dispatch) and deduplicate `action === 1` (`ACTION_UP`).
   - `src/screens/settings/index.tsx`: Line 711 defines `row: { flexDirection: 'row', width: '100%', alignSelf: 'stretch' }`. Lines 752, 807, 838 define `minWidth: 320/200/260`.
   - `src/components/tv-sidebar.tsx`: Lines 114–120 embed `assets/images/icon.png`. Lines 220–237 define `brandRow` (`paddingLeft: 22`), `brandIconContainer` (32x32) centering at 38px (`22 + 32/2 = 38px`).
   - `src/screens/detail/helpers.ts`: Implements `chunkEpisodes` and `getPreferredServerId`.
   - `src/services/scraper/animeworld-scraper.ts`: `getAnimeDetail` throws on network/parsing failure.
   - `src/services/queries/anime-queries.ts`: `animeDetailQueryOptions` configures `retry: 2` with exponential backoff.

---

## 2. Logic Chain

1. **Cause of Test Facades**: Because Node cannot import JSX `.tsx` files directly, previous test authors constructed disconnected in-memory mock objects (`carouselContract`, `settingsRowStyle`, `SpatialEventDispatcher`) rather than verifying real production code.
2. **Failure of Regression Protection**: If a developer breaks `flexDirection: 'row'` in `src/screens/home/index.tsx`, breaks row width in `src/screens/settings/index.tsx`, or breaks remote event handling in `src/app/_layout.tsx`, the existing test suite continues to pass 100%. This violates the integrity requirements of the project.
3. **Viability of Static Inspection (`fs.readFileSync`)**:
   - The project already successfully uses `fs.readFileSync` in `tier1-features.test.ts` to verify `android/app/src/main/res/values/colors.xml` and splash PNG drawables.
   - Applying `fs.readFileSync` to `src/screens/home/index.tsx`, `src/screens/settings/index.tsx`, `src/components/tv-sidebar.tsx`, `src/components/tv-screen.tsx`, `src/screens/favorites/index.tsx`, `src/screens/history/index.tsx`, `src/screens/search/index.tsx`, and `src/app/_layout.tsx` guarantees that tests directly inspect the authentic source files for required JSX hierarchy, styles, Unistyles tokens, routes, and geometry.
4. **Viability of Direct Imports for Services & Helpers**:
   - Production logic files written in `.ts` (e.g. `src/screens/detail/helpers.ts`, `src/services/scraper/animeworld-scraper.ts`, `src/services/queries/anime-queries.ts`, `src/services/storage/`) contain no JSX and are directly importable and executable under Node `--experimental-strip-types`.
   - Calling real `AnimeWorldScraper.getAnimeDetail('')`, real `chunkEpisodes()`, real `getPreferredServerId()`, and real `animeDetailQueryOptions` ensures real runtime logic execution.
5. **Route Alignment**: Aligning `tier4-scenarios.test.ts`, `tier2-boundaries.test.ts`, and `tier3-interactions.test.ts` to assert against `'/'` brings test assertions into exact alignment with `src/screens/favorites/index.tsx` and `src/screens/history/index.tsx` (`router.push('/')`).

---

## 3. Caveats

- **No Caveats Regarding Production Functionality**: The production implementations across R1–R5 are verified and sound.
- **Adjacent Integrity Risk**: The Forensic Auditor also observed hardcoded hex colors in `src/screens/search/index.tsx`, `src/screens/favorites/index.tsx`, `src/screens/history/index.tsx`, `src/components/anime-card.tsx`, and `src/screens/player/index.tsx`. While outside the test suite itself, resolving them is recommended to ensure 100% clean certification on resubmission.

---

## 4. Conclusion & Recommended Fix Strategy

### Recommended Fix Strategy (Execution Steps for Remediation Implementer):

1. **Rewrite `tests/spatial-navigation.test.ts`**:
   - Remove `class SpatialEventDispatcher`, local `Directions`, local `nativeKeyMapping`, and local `chunkArray`.
   - Inspect `src/app/_layout.tsx` via `fs.readFileSync` to verify:
     - `nativeKeyMapping` maps all standard, dpad, and long-press repeat keys to `Directions`.
     - `DeviceEventEmitter.addListener('onHWKeyEvent')` handles `action === 0` immediately and deduplicates `action === 1`.
     - `SpatialNavigation.configureRemoteControl` registers subscriber callback.
   - Inspect `src/screens/search/index.tsx` via `fs.readFileSync` to verify `chunkSize = 4` and nested vertical/horizontal `SpatialNavigationView` structure.
   - Import and test genuine `chunkEpisodes` from `src/screens/detail/helpers.ts`.

2. **Rewrite `tests/e2e-requirements/tier1-features.test.ts`**:
   - Replace `carouselContract`, `carouselLayoutContract`, `cardSpacing` with `fs.readFileSync('src/screens/home/index.tsx')` and `fs.readFileSync('src/components/anime-card.tsx')`.
   - Replace `navigationTree`, `nativeKeyMapping`, `longKeyMapping`, `shouldProcessKeyEvent`, `listeners` with `fs.readFileSync` inspections of `src/components/tv-screen.tsx`, `src/components/tv-sidebar.tsx`, `src/app/_layout.tsx`, and `src/screens/player/index.tsx`.
   - Replace dummy `fetchAnimeDetailWithThrow` with call to genuine `AnimeWorldScraper.getAnimeDetail('')`.
   - Replace dummy slice/sort with calls to genuine `chunkEpisodes` and `getPreferredServerId` from `src/screens/detail/helpers.ts`.
   - Replace `settingsRowStyle` with `fs.readFileSync('src/screens/settings/index.tsx')`.
   - Replace `sidebarBrandGeometry` with `fs.readFileSync('src/components/tv-sidebar.tsx')`.

3. **Rewrite `tests/e2e-requirements/tier2-boundaries.test.ts`**:
   - Replace empty/single/500 item dummy slices with `fs.readFileSync('src/screens/home/index.tsx')` verifying `{homeData.all?.length > 0 && <CarouselRow` guards and `items.slice(0, 25)`.
   - Replace `maxDisplayLines = 2` with `fs.readFileSync('src/components/anime-card.tsx')` verifying `numberOfLines={2}`.
   - Replace `emptyFavoritesState` with `fs.readFileSync` of `src/screens/favorites/index.tsx` and `src/screens/history/index.tsx`, verifying `autoFocus`, `router.push('/')`, and `"Esplora Catalogo"`.
   - Replace `dispatchKey`, `getNextPosition`, `moveVertical` with `fs.readFileSync` checks of `_layout.tsx`, `search/index.tsx`, and `tv-screen.tsx`.
   - Replace `resilientFetch` with execution of genuine `animeDetailQueryOptions` from `src/services/queries/anime-queries.ts`.
   - Replace local `SIDEBAR_COLLAPSED_WIDTH` with `fs.readFileSync('src/components/tv-sidebar.tsx')`.

4. **Rewrite `tests/e2e-requirements/tier4-scenarios.test.ts`**:
   - In Scenario 1, replace dummy `handleDpad` with `fs.readFileSync` verification of horizontal spatial hierarchy in `src/components/tv-screen.tsx` and `src/screens/home/index.tsx`.
   - In Scenario 3, replace dummy `executeQuery` and `errorViewState` with execution of genuine `animeDetailQueryOptions` and `fs.readFileSync('src/screens/detail/index.tsx')` verifying error state retry button.
   - In Scenario 5, replace dummy `emptyState` and `'/(tabs)'` assertion with `fs.readFileSync` of `favorites/index.tsx`, `history/index.tsx`, and `_layout.tsx` asserting genuine destination `'/'`.

5. **Update `tests/e2e-requirements/tier3-interactions.test.ts`**:
   - Update line 179 from `destination: '/(tabs)'` to `destination: '/'` and inspect `src/screens/favorites/index.tsx`.
   - Replace local `carouselLayout` object with `fs.readFileSync('src/screens/home/index.tsx')`.

---

## 5. Verification Method

To verify the remediated test suite independently:

```bash
# 1. Typecheck
npm run typecheck

# 2. Lint
npm run lint

# 3. Test execution
npm test
```

### Invalidation / Adversarial Verification Checks:
1. **Adversarial Check 1**: Temporarily edit `src/screens/home/index.tsx` to set `flexDirection: 'column'` in `styles.carouselContent`. Run `npm test`. The test suite MUST fail with a descriptive error. Revert change.
2. **Adversarial Check 2**: Temporarily edit `src/screens/settings/index.tsx` to remove `width: '100%'` from `styles.row`. Run `npm test`. The test suite MUST fail with a descriptive error. Revert change.
3. **Adversarial Check 3**: Temporarily edit `src/screens/favorites/index.tsx` to route to `'/(tabs)'`. Run `npm test`. The test suite MUST fail with a descriptive error. Revert change.
