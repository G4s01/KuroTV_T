# Handoff Report: Survey Explorer 3 — R3, R4 & Quality Gates Investigation

- **Date**: 2026-10-23
- **Author**: Survey Explorer 3
- **Working Directory**: `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_survey_3`
- **Handoff Type**: Hard (Investigation complete)

---

## 1. Observation

1. **Detail Screen Data Fetching**:
   - `src/services/scraper/animeworld-scraper.ts` lines 124–152: `getAnimeDetail` catches errors and executes `return null;` instead of rethrowing:
     ```typescript
     } catch (error) {
       console.warn("[AnimeWorldScraper] getAnimeDetail error:", error);
       return null;
     }
     ```
   - `src/services/queries/anime-queries.ts` lines 52–60: `animeDetailQueryOptions` has `staleTime: 30 * 60 * 1000` (30 minutes). When `getAnimeDetail` returns `null`, TanStack Query caches `data: null` as a resolved query without triggering `retry: 2`.
   - `src/screens/detail/index.tsx` lines 159–171: `if (isError || !detail)` renders the error container. If the user selects the retry button, `refetch()` executes, but if `null` is returned or cached, the error state remains trapped.

2. **Slug Overwrite by Numeric ID in Parser**:
   - `src/services/scraper/parsers/detail.parser.ts` lines 52–54:
     ```typescript
     const animeIdAttr = $("#animeId").attr("data-id");
     const slugFromUrl = extractSlugFromUrl(pageUrl);
     const animeId = animeIdAttr || slugFromUrl || title;
     ```
   - When `#animeId` with `data-id` is present, `detail.id` becomes an internal numeric ID (e.g. `"12345"`). When saved to Favorites (`DetailScreen` line 68: `id: detail?.id || animeId`), the item in Favorites stores `id: "12345"`. When opened from Favorites, `params.id` is `"12345"`, causing `AnimeWorldScraper.getAnimeDetail("12345")` to request `/play/12345` instead of `/play/slug`, leading to a 404 HTTP error.
   - `src/screens/home/index.tsx` (line 133), `src/screens/favorites/index.tsx` (line 30), and `src/screens/search/index.tsx` (line 80) pass only `{ id, slug, title }` without passing `link: anime.link`.

3. **Episode Grid & Empty State**:
   - `src/screens/detail/helpers.ts` lines 14–39: `chunkEpisodes` chunks into batches of 25.
   - `src/screens/detail/index.tsx` lines 123–129: `episodeRows` splits the active batch into 4-column rows.
   - Lines 386–572: If `activeEpisodes.length === 0`, the right panel renders "0 totali" with an empty grid, and `handlePlayFirst()` silently does nothing without displaying any message or guidance.

4. **Settings Screen Card Collapse**:
   - `src/screens/settings/index.tsx` lines 208, 311, 485:
     ```tsx
     <SpatialNavigationView direction="horizontal" style={styles.row}>
     ```
   - Lines 671–674:
     ```typescript
     row: {
       flexDirection: 'row',
       gap: theme.spacing.lg,
     },
     ```
     `styles.row` lacks `width: '100%'` and `alignSelf: 'stretch'`.
   - Lines 708 & 741: `themeToggleCard` and `optionCard` both specify `flex: 1`.
   - `src/components/tv-focusable.tsx` lines 27–34: `TVFocusable` maps `style.flex` to `spatialStyle`, applying `flex: 1` to `SpatialNavigationFocusableView` and to the inner `Animated.View`.
   - Inside a vertical `SpatialNavigationScrollView`, a row with `flexDirection: 'row'` without width has `width: 'auto'`. Children with `flex: 1` have `flexBasis: 0`. Yoga calculates total width as 0, collapsing cards to 0 width.

5. **Theme Toggling & Hardcoded Colors**:
   - `src/screens/settings/index.tsx` lines 51–56: `toggleTheme` calls `UnistylesRuntime.setTheme` and `AppStorage.saveSettings({ themeMode })`.
   - `src/app/_layout.tsx` lines 124–129: `Stack` has hardcoded `contentStyle: { backgroundColor: '#000000' }`.
   - `src/screens/settings/index.tsx` contains hardcoded hex colors: line 196 (`#10B981`), lines 223–224 (`#000000`, `#FFFFFF`), lines 389 & 397 (`#FFFFFF`), line 836 (`#FFFFFF`), violating AGENTS.md rule 2.

6. **Quality Gate Baseline**:
   - `npm run typecheck` returned code 0 (0 errors).
   - `npm run lint` returned code 0 (0 errors, 0 warnings).
   - `npm test` returned code 0 (133 tests passed across 37 suites, duration 2.2s).

---

## 2. Logic Chain

1. **R3 Infinite Loading / Error Lock**:
   - Observation 1 demonstrates that `getAnimeDetail` catches exceptions and returns `null`.
   - TanStack Query interprets a resolved promise with `null` as success, bypassing its `retry: 2` logic and storing `null` in cache for 30 minutes.
   - Observation 2 demonstrates that `detail.parser.ts` prioritizes `animeIdAttr` over `slugFromUrl`. When saved to Favorites, numeric IDs are stored instead of URL slugs. Reopening the anime requests `/play/<numeric-id>`, resulting in an immediate 404, returning `null`, and locking the Detail screen in the error state.

2. **R4 Settings Card Collapse**:
   - Observation 4 shows `styles.row` has `flexDirection: 'row'` inside a vertical `ScrollView` without explicit `width` or `alignSelf: 'stretch'`.
   - `themeToggleCard` and `optionCard` use `flex: 1` (`flexBasis: 0`).
   - Under Yoga's flexbox algorithm, unconstrained parent width with `flexBasis: 0` children resolves to 0 width.
   - Consequently, the cards collapse into 0-width elements. `endingOptions` does not collapse because it uses `direction="vertical"` without `flex: 1`.

3. **R4 Theme Purity**:
   - Observation 5 shows `RootLayout` `Stack` hardcodes `backgroundColor: '#000000'`, causing flashes when in `light` theme.
   - Observation 5 reveals hardcoded color literals in `SettingsScreen`, which degrade contrast when toggled to `light` theme.

4. **Testing Infrastructure**:
   - Observation 6 confirms existing unit tests cover isolated parser and helper functions.
   - Zero tests exist for data loading error recovery, 0-width layout constraints, or D-Pad key event processing.

---

## 3. Caveats

- Live network requests to `animeworld.so` depend on external connectivity and mirror availability. Mocks simulate HTML responses.
- The React Native TV runtime is tested in Node.js via `--experimental-strip-types` and native mocks in `scripts/mocks/`. Full visual verification requires the Android TV emulator or device build.
- No source code edits were made during this investigation, in adherence to the read-only constraint.

---

## 4. Conclusion

- **R3**: Detail loading issues stem from scraper error swallowing (`return null`) preventing React Query retries and caching `null` for 30 minutes, combined with `detail.parser.ts` overriding URL slugs with numeric IDs which causes 404s from Favorites.
- **R4**: Settings card collapse is caused by `flex: 1` on cards inside an unconstrained horizontal flex row without `width: '100%'`. The theme toggle is functionally wired to MMKV and Unistyles, but contains hardcoded colors and a hardcoded Stack background.
- **Testing**: Quality gates pass, but requirement-driven integration tests are needed to prevent regressions in data loading, layout widths, and TV remote events.

---

## 5. Verification Method

1. **Verify Baseline Quality Gates**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   ```
2. **Inspect Identified File Locations**:
   - Scraper error swallowing: `src/services/scraper/animeworld-scraper.ts` lines 148–152.
   - Slug overwrite: `src/services/scraper/parsers/detail.parser.ts` lines 52–54.
   - Settings layout row: `src/screens/settings/index.tsx` lines 671–674, 708, 741.
   - TVFocusable flex handling: `src/components/tv-focusable.tsx` lines 27–34.
3. **Invalidation Conditions**:
   - If `getAnimeDetail` throws an error on failure, React Query triggers retries and does not cache `null`.
   - If `detail.parser.ts` uses `slugFromUrl` as primary ID (`slugFromUrl || animeIdAttr || title`), Favorites route properly.
   - If `styles.row` includes `width: '100%'` and `alignSelf: 'stretch'` with card `minWidth`, cards cannot collapse to 0-width.
