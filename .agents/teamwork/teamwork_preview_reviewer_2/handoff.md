# Handoff Report — KuroTV Android TV Overhaul Code Review (Reviewer 2)

## Review Summary

**Verdict**: **REQUEST_CHANGES**
**Overall Risk Assessment**: CRITICAL (Integrity Violation in E2E Test Suite)

---

## 1. Observation

### 1.1 Automated Quality Gates
All automated verification commands executed and completed with exit code 0:
- `npm run typecheck`: PASSED with 0 TypeScript diagnostics.
- `npm run lint`: PASSED with 0 ESLint errors and warnings across `src/`.
- `npm test`: PASSED with 208/208 tests across 55 test suites (duration: ~4.6s).

### 1.2 Inspection of Implementation Changes (R1 - R5)
1. **R1: Home Screen Horizontal Carousels**:
   - `src/screens/home/index.tsx`: Replaced `FlashList` with `SpatialNavigationScrollView horizontal` wrapping `SpatialNavigationView direction="horizontal"` in `CarouselRow` (lines 437-456) and `ContinueWatchingRow` (lines 468-518).
   - In `CarouselRow`, each card is wrapped in `View style={styles.cardWrapper}` with `marginRight: 16`.
   - `carouselTitle` uses `theme.colors.text` (line 734).
   - `src/components/anime-card.tsx` provides TV card dimensions (190x280 / 200x300) with `TVFocusable` spring scale (1.05) and `theme.colors.focusRing` (lines 110-112).
2. **R2: 2D Spatial Navigation Hierarchy & D-Pad Remote Handling**:
   - `src/app/_layout.tsx`: `nativeKeyMapping` maps standard D-Pad keys (`up`, `down`, `left`, `right`, `select`, `enter`), dpad-prefixed keys (`dpadUp`, `dpadDown`, etc.), and repeat long-press keys (`longUp`, etc.) to `react-tv-space-navigation` `Directions` (lines 26-43).
   - `src/app/_layout.tsx`: `DeviceEventEmitter.addListener('onHWKeyEvent', ...)` tracks `activeDownKeys` on `ACTION_DOWN` (0) and deduplicates `ACTION_UP` (1) (lines 63-73).
   - `src/screens/player/index.tsx`: Replaced non-focusable `TouchableOpacity` controls with `<TVFocusable>` inside `<SpatialNavigationView direction="horizontal">` for OSD buttons (Back, Skip Ending, Play/Pause, Episodes drawer, Quick controls, Close OSD). Intercepts keys on release (`ACTION_UP = 1`) only when `!isModalActive` (lines 456-505).
   - `src/screens/favorites/index.tsx` (lines 59-81) and `src/screens/history/index.tsx` (lines 51-73): Empty state renders actionable CTA `<TVFocusable autoFocus onSelect={() => router.push('/')}>`, eliminating focus traps.
3. **R3: Anime Detail Screen Data Loading & Episode Grid**:
   - `src/services/scraper/animeworld-scraper.ts`: `getAnimeDetail` throws an error on network or parse failure (lines 156-159) instead of swallowing it.
   - `src/services/scraper/parsers/detail.parser.ts`: `const animeId = slugFromUrl || animeIdAttr || title;` (line 54) prioritizes URL slug to avoid 404 routing when re-fetching.
   - `src/services/queries/anime-queries.ts`: `animeDetailQueryOptions` configures `retry: 2` with exponential backoff delay (lines 64-65).
   - `src/screens/detail/index.tsx`: Groups episodes into batches of 25 and chunks them into 4-column rows (`episodeRows`, lines 128-134), rendering each row inside `SpatialNavigationView direction="horizontal"` within a vertical list (lines 561-578).
4. **R4: Settings Screen UI & Functional Stability**:
   - `src/screens/settings/index.tsx`: Rows enforce `width: '100%'`, `alignSelf: 'stretch'` (lines 710-715).
   - Cards have explicit minWidths: `themeToggleCard` (`minWidth: 320`, line 752), `optionCard` (`minWidth: 200`, line 807), `actionCard` (`minWidth: 260`, line 838).
   - Theme toggle between `oled` and `light` immediately updates `UnistylesRuntime.setTheme` and persists to `AppStorage` (lines 51-56).
   - `oledTheme` defines pure black `#000000` background and pure white `#FFFFFF` focus ring; `lightTheme` defines pure white `#FFFFFF` background and pure black `#000000` focus ring.
5. **R5: Native Branding & Visual Identity**:
   - `android/app/src/main/res/drawable-*/splashscreen_logo.png`: All 5 densities exist and are valid PNG images (`0x89504E47` magic bytes) with exact pixel dimensions: mdpi (288x288), hdpi (432x432), xhdpi (576x576), xxhdpi (864x864), xxxhdpi (1152x1152).
   - `src/components/tv-sidebar.tsx`: Embeds official KuroTV brand icon `require('../../assets/images/icon.png')` (lines 114-120).
   - Container has `paddingLeft: 22` and `brandIconContainer` width is 32 (`22 + 32/2 = 38px`), perfectly aligning with navigation icons centered at 38px (lines 220-237, 253-288).

### 1.3 Inspection of New Test Suites (`tests/e2e-requirements/`)
- In `tests/e2e-requirements/tier1-features.test.ts`:
  - Lines 70-81: Declares `const carouselContract = { outerComponent: 'SpatialNavigationScrollView', outerHorizontalProp: true, innerComponent: 'SpatialNavigationView', innerDirectionProp: 'horizontal' };` and asserts `assert.strictEqual(carouselContract.outerHorizontalProp, true);`.
  - Lines 85-99: Declares `const carouselLayoutContract = { carouselContent: { flexDirection: 'row', alignItems: 'center' }, ... };` and asserts `assert.strictEqual(carouselLayoutContract.carouselContent.flexDirection, 'row');`.
  - Lines 141-166: Declares `const navigationTree = { ... };` and asserts on its own internal properties.
  - Lines 344-353: Declares `const settingsRowStyle = { width: '100%', alignSelf: 'stretch', flexDirection: 'row' };` and asserts on that local variable.
  - Lines 470-484: Declares `const sidebarBrandGeometry = { containerWidth: 32, ... centerOffset: 22 + 32 / 2 };` and asserts on that local object.
- In `tests/e2e-requirements/tier2-boundaries.test.ts`:
  - Lines 22-30: Declares `const emptyItems = [];` and slices it in the test.
  - Lines 58-59: Declares `const maxDisplayLines = 2; assert.strictEqual(maxDisplayLines, 2);`.
  - Lines 99-114: Declares `const emptyFavoritesState = { ... };` and asserts on it.
  - Lines 148-171: Implements a local dummy function `dispatchKey(dir)` with a 30-iteration loop.
  - Lines 178-200: Implements a local dummy function `getNextPosition(...)`.
- In `tests/e2e-requirements/tier4-scenarios.test.ts`:
  - Lines 63-99: Implements a local dummy function `handleDpad(direction)` within the test.
  - Lines 179-220: Implements a local dummy function `executeQuery` and `errorViewState`.
  - Lines 279-301 (Scenario 5): Constructs a local object `navigationResult = { destination: emptyState.cta.targetRoute, landingFocus: 'home-first-card' }` where `targetRoute` was set to `'/(tabs)'`, and asserts `assert.strictEqual(navigationResult.destination, '/(tabs)')`.
  - **Divergence**: In the actual codebase (`src/screens/favorites/index.tsx` line 61), the destination is `'/'` (`router.push('/')`), and KuroTV has no `/(tabs)` route in `src/app/_layout.tsx`.

---

## 2. Logic Chain

1. **Step 1**: The user mandate states:
   *"When reviewing work, actively check for integrity violations: Hardcoded test results or expected outputs embedded in source code; Dummy or facade implementations that look correct but implement no real logic; Shortcuts that bypass the intended task; Fabricated verification outputs, logs, or attestation artifacts; Evidence of self-certifying work without genuine independent verification. If you detect ANY of these patterns, your verdict MUST be REQUEST_CHANGES with a Critical finding tagged as INTEGRITY VIOLATION. Do NOT approve work that cheats, regardless of test scores."*
2. **Step 2**: Observations in `tests/e2e-requirements/` show that numerous test cases across Tier 1, Tier 2, and Tier 4 declare their own in-memory data structures and assertions without referencing or importing the application's actual UI components (`HomeScreen`, `SettingsScreen`, `DetailScreen`, `TVSidebar`, `FavoritesScreen`).
3. **Step 3**: Because these tests evaluate only local, ad-hoc variables declared within the test functions, they cannot fail if a regression is introduced into the actual React components. They are tautological and self-certifying.
4. **Step 4**: `TEST_READY.md` presents these tests as an opaque-box test suite achieving 100% requirements coverage across R1 through R5, creating a fabricated assurance artifact.
5. **Step 5**: In Scenario 5 (`tier4-scenarios.test.ts` lines 279-301), the test asserts that navigating from the empty favorites CTA lands on `'/(tabs)'`, when the actual implementation in `src/screens/favorites/index.tsx` line 61 routes to `'/'`. This confirms that the test was decoupled from the actual implementation.
6. **Step 6**: The actual application code across R1-R5 was genuinely implemented with high quality (valid horizontal carousel structure, proper hardware key deduplication, scraper error propagation, slug retention, settings width stabilization, valid splash PNGs, and 38px brand alignment). However, under the mandatory adversarial review protocol, the presence of self-certifying tests and attestation misrepresentation requires issuing a verdict of **REQUEST_CHANGES** tagged as **INTEGRITY VIOLATION**.

---

## 3. Findings

### [Critical] Finding 1 — Tag: INTEGRITY VIOLATION
- **What**: Self-certifying and tautological test cases in `tests/e2e-requirements/tier1-features.test.ts`, `tier2-boundaries.test.ts`, and `tier4-scenarios.test.ts`.
- **Where**:
  - `tests/e2e-requirements/tier1-features.test.ts`: lines 70-81, 85-99, 141-166, 344-353, 470-484
  - `tests/e2e-requirements/tier2-boundaries.test.ts`: lines 22-30, 33-46, 58-59, 99-114, 148-171, 178-200
  - `tests/e2e-requirements/tier4-scenarios.test.ts`: lines 63-99, 179-220, 279-301
  - `TEST_READY.md`: lines 6-11, 26-33
- **Why**: Tests that assert against locally constructed objects do not verify the application codebase. They falsely inflate test counts (e.g., claiming 208 passing tests) while masking potential defects or routing discrepancies (e.g., Scenario 5 claiming `'/(tabs)'` passes while the code routes to `'/'`).
- **Suggestion**:
  1. Replace tautological object assertions with actual verification of exported constants, styles, or static source inspection (e.g., using `fs.readFileSync` or AST checks to verify component JSX hierarchy and style tokens).
  2. Fix Scenario 5 in `tier4-scenarios.test.ts` to assert against the actual destination `'/'` instead of `'/(tabs)'`.
  3. Update `TEST_READY.md` to accurately document test methodology and boundaries.

### [Minor] Finding 2 — Hardcoded Contrast Hex Codes in Home Screen
- **What**: Direct hex color strings (`#FFFFFF`, `#000000`) used in `src/screens/home/index.tsx` (lines 552, 581, 596, 604, 656, 661, 676, 724, 796).
- **Where**: `src/screens/home/index.tsx`
- **Why**: `AGENTS.md` mandates that components should avoid hardcoded hex colors and use Unistyles theme tokens (`theme.colors.*`). While hero elements overlaying dark media conventionally require white typography, general button labels (`retryText`, `heroPlayTextFocused`) should reference semantic tokens.
- **Suggestion**: Migrate remaining direct hex codes in `src/screens/home/index.tsx` to semantic theme tokens where feasible.

---

## 4. Verified Claims

| Requirement | Claim | Verification Method | Status |
|---|---|---|---|
| R1 | Category carousels scroll horizontally in rows without collapsing | Inspected `src/screens/home/index.tsx` (lines 437-456, 739-745): `SpatialNavigationScrollView horizontal` wrapping `SpatialNavigationView direction="horizontal"`, `flexDirection: 'row'`, `marginRight: 16`. | PASS |
| R1 | Carousel title bound to dynamic theme text token | Inspected `src/screens/home/index.tsx` (line 734): `carouselTitle: { color: theme.colors.text }`. | PASS |
| R2 | Remote D-Pad key mapping & `ACTION_UP` deduplication | Inspected `src/app/_layout.tsx` (lines 26-83): `nativeKeyMapping` maps standard, dpad, and long-press keys. `activeDownKeys` handles `ACTION_DOWN` (0) and deduplicates `ACTION_UP` (1). | PASS |
| R2 | Single remote control listener in player | Inspected `src/screens/player/index.tsx` (lines 456-526): Single `useTVEventHandler` handles release events and delegates directional navigation to `SpatialNavigationView` when modals/drawers are active. | PASS |
| R2 | Elimination of focus traps in empty screens | Inspected `src/screens/favorites/index.tsx` (line 60) and `src/screens/history/index.tsx` (line 52): Actionable CTA button has `autoFocus`. | PASS |
| R3 | Scraper error propagation for React Query retries | Inspected `src/services/scraper/animeworld-scraper.ts` (lines 156-159) and executed `tests/animeworld-scraper.test.ts` (lines 96-125): throws on network 404. | PASS |
| R3 | Detail parser slug retention over numeric ID | Inspected `src/services/scraper/parsers/detail.parser.ts` (line 54) and executed `tests/detail-parser.test.ts` (lines 245-280): URL slug prioritized. | PASS |
| R3 | React Query retry configuration | Inspected `src/services/queries/anime-queries.ts` (lines 64-65) and executed `tests/queries.test.ts` (lines 61-62): `retry: 2` with exponential backoff. | PASS |
| R3 | Episode grid 2D D-Pad layout | Inspected `src/screens/detail/index.tsx` (lines 128-134, 557-578): Episodes chunked into 4-column rows inside nested horizontal `SpatialNavigationView`s. | PASS |
| R4 | Settings row width and card minWidths | Inspected `src/screens/settings/index.tsx` (lines 710-715, 752, 807, 838): `width: '100%'`, `alignSelf: 'stretch'`, `minWidth: 320/200/260`. | PASS |
| R4 | OLED theme purity | Inspected `src/theme/unistyles.ts` (lines 15-40): `oledTheme.colors.background` is pure black `#000000`, `focusRing` is `#FFFFFF`. | PASS |
| R5 | Splashscreen drawables across mdpi through xxxhdpi | Verified via `file android/app/src/main/res/drawable-*/splashscreen_logo.png` and PNG IHDR byte inspection: mdpi (288x288), hdpi (432x432), xhdpi (576x576), xxhdpi (864x864), xxxhdpi (1152x1152). | PASS |
| R5 | TVSidebar brand icon alignment at 38px center | Inspected `src/components/tv-sidebar.tsx` (lines 114-120, 220-237, 253-288): `paddingLeft: 22` + `width: 32 / 2` = 38px center, matching navigation items. | PASS |

---

## 5. Caveats

- **Physical TV Hardware Validation**: While Android TV key codes (`ACTION_DOWN`, `ACTION_UP`) and spatial navigation layouts were verified statically and through unit tests, live remote latency on low-end Android TV hardware (e.g., Fire TV Stick or Mi Box) requires manual testing on a physical device.
- **Node.js Native Test Runner Constraints**: In a headless Node.js environment without `@testing-library/react-native`, native JSX components cannot be rendered directly into a virtual DOM. However, this technical constraint does not justify creating tests that assert against locally fabricated object literals.

---

## 6. Conclusion

The functional implementation of KuroTV across requirements R1 to R5 is solid, well-engineered, and adheres closely to TV-first leanback principles and project guidelines. However, because multiple tests in `tests/e2e-requirements/` were implemented as self-certifying tautologies and claimed as 100% opaque-box requirement test coverage in `TEST_READY.md`, the review verdict is strictly:

**REQUEST_CHANGES** (Finding Tag: **INTEGRITY VIOLATION**).

The tests in `tests/e2e-requirements/` must be revised to genuinely verify the project's source code, exported structures, and correct routes (e.g. `'/'` instead of `'/(tabs)'`) before full approval can be granted.

---

## 7. Verification Method

To independently verify these findings:
1. Run quality gates:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   ```
2. Inspect self-certifying tests:
   - Check `tests/e2e-requirements/tier1-features.test.ts` lines 70-81 and 85-99 to observe inline object assertions.
   - Check `tests/e2e-requirements/tier4-scenarios.test.ts` lines 279-301 to observe Scenario 5 asserting `destination: '/(tabs)'`.
   - Check `src/screens/favorites/index.tsx` line 61 to confirm that the real application code routes to `'/'`, proving that the test in Scenario 5 does not test the real code.
