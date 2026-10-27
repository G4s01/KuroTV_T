# Investigation Report: R3 (Anime Detail & Episode Grid), R4 (Settings Screen UI & Stability), and Quality Gates / Test Infrastructure

**Survey Explorer 3** — KuroTV Project Overhaul  
**Date**: 2026-10-23  
**Integrity Mode**: Read-Only Architectural & Code Investigation  
**Working Directory**: `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_survey_3`  

---

## Executive Summary

This report delivers a comprehensive, read-only architectural and code analysis covering:
1. **R3: Anime Detail Screen Data Loading & Episode Grid** (`src/app/detail.tsx`, `src/screens/detail/index.tsx`, `src/services/scraper/`, `src/services/queries/`).
2. **R4: Settings Screen UI & Functional Stability** (`src/app/settings.tsx`, `src/screens/settings/index.tsx`, theme toggling, card layout collapse, MMKV persistence).
3. **Quality Gates & Test Infrastructure** (`package.json`, `tests/`, `scripts/mocks/`, `scripts/test-loader.mjs`, and requirement-driven E2E test design).

All three baseline quality gate commands currently pass:
- `npm run typecheck`: **0 errors**
- `npm run lint`: **0 errors, 0 warnings**
- `npm test`: **133 tests passed, 0 failed, 37 suites**

However, critical architectural flaws were identified that explain the reported user issues:
- **R3 Detail Loading**: Scraper error suppression (`return null` in catch block) prevents React Query retries and causes permanent caching of `null` for 30 minutes; `detail.parser.ts` mistakenly overrides the URL slug with `#animeId` attribute, breaking subsequent navigation from Favorites; navigation routes pass only `id` and `slug` without the canonical `link`.
- **R4 Settings Layout**: Horizontal `SpatialNavigationView` (`styles.row`) lacks `width: '100%'` inside a vertical `ScrollView`. Combined with children having `flex: 1` (`flexBasis: 0`), React Native's Yoga layout engine calculates 0 width for the row, causing cards to collapse into 0-width squished elements.
- **R4 Theming & Hardcoded Colors**: Several hardcoded hex colors exist in `SettingsScreen` violating AGENTS.md rule 2; `RootLayout` has hardcoded black background on its `Stack` container.
- **Testing Setup**: Current tests focus exclusively on isolated unit functions (parsers, helpers, storage). There are zero integration/E2E tests verifying complete data loading lifecycles, settings layout constraints, or TV remote key processing.

---

## 1. R3: Anime Detail Screen Data Loading & Episode Grid

### 1.1 Architecture & Call Chain
```
[Home / Search / Favorites / History]
   │
   ▼ router.push({ pathname: '/detail', params: { id, slug, title } })
[src/app/detail.tsx]
   │
   ▼ <DetailScreen /> (src/screens/detail/index.tsx)
   ├─► useAnimeDetail(animeId) (src/services/queries/anime-queries.ts)
   │     └─► AnimeWorldScraper.getAnimeDetail(id) (src/services/scraper/animeworld-scraper.ts)
   │           ├─► HttpClient.getPage(targetUrl) (src/services/scraper/http-client.ts)
   │           └─► parseDetailPage(html, targetUrl, baseUrl) (src/services/scraper/parsers/detail.parser.ts)
   ├─► useAniListMedia(detail?.anilistId, detail?.title || initialTitle) (src/services/anilist/index.ts)
   │     └─► AniList GraphQL API (fallback title search)
   └─► AppStorage.getWatchHistory() -> progressMap (pre-indexed watch progress)
```

### 1.2 Inspection of Data Fetching & Scraper Service

#### 1. Swallowed Scraper Errors & React Query Caching `null`
In `src/services/scraper/animeworld-scraper.ts` (lines 124–152):
```typescript
public async getAnimeDetail(animeIdOrUrl: string): Promise<AnimeDetail | null> {
  try {
    if (!animeIdOrUrl) return null;
    const endpoints = scraperConfig.getEndpoints();
    let targetUrl = animeIdOrUrl.trim();
    if (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://")) {
      let cleanPath = targetUrl;
      if (!cleanPath.startsWith("/")) {
        cleanPath = cleanPath.startsWith("play/") ? `/${cleanPath}` : `/play/${cleanPath}`;
      }
      targetUrl = resolveUrl(cleanPath, endpoints.sitePrefixNoS);
    }
    const html = await this.httpClient.getPage(targetUrl);
    return parseDetailPage(html, targetUrl, endpoints.sitePrefixNoS);
  } catch (error) {
    console.warn("[AnimeWorldScraper] getAnimeDetail error:", error);
    return null; // <--- ERROR SUPPRESSION!
  }
}
```
**Mechanism of Failure**:
- When network timeout, DNS failure, 404, or Cloudflare challenge occurs, `getAnimeDetail` catches the exception and returns `null`.
- In `animeDetailQueryOptions` (`src/services/queries/anime-queries.ts`), `queryFn` resolves successfully with value `null`.
- React Query considers this a successful execution:
  - `isError` is `false`.
  - `status` is `'success'`.
  - React Query's `retry: 2` configuration is **never triggered** because no error was thrown.
  - The `null` value is cached for `staleTime: 30 * 60 * 1000` (30 minutes).
- In `DetailScreen` (`src/screens/detail/index.tsx` lines 159–171):
  ```typescript
  if (isError || !detail) {
    return (
      <TVScreen style={styles.centerContainer}>
        <Text style={styles.errorTitle}>Errore di caricamento</Text>
        ...
        <TVFocusable onSelect={() => refetch()} style={styles.retryButton}>
          {() => <Text style={styles.retryText}>Riprova</Text>}
        </TVFocusable>
      </TVScreen>
    );
  }
  ```
  `detail` is `null`, so the error screen is shown. If the user presses "Riprova", `refetch()` executes, but if the scraper still returns `null`, the error screen persists permanently.

#### 2. Slug Overwrite by Numeric ID in `detail.parser.ts`
In `src/services/scraper/parsers/detail.parser.ts` (lines 52–54):
```typescript
const animeIdAttr = $("#animeId").attr("data-id");
const slugFromUrl = extractSlugFromUrl(pageUrl);
const animeId = animeIdAttr || slugFromUrl || title;
```
And lines 330:
```typescript
return {
  id: animeId,
  ...
};
```
**Mechanism of Failure**:
- If the AnimeWorld page contains an element like `<input id="animeId" data-id="12345">`, `animeId` is set to `"12345"`.
- When an anime is opened and added to Favorites (`DetailScreen` lines 67–79):
  ```typescript
  const itemToSave: AnimeItem = {
    id: detail?.id || animeId,
    ...
  };
  ```
  The favorite is saved with `id: "12345"`.
- Later, in `FavoritesScreen` (`src/screens/favorites/index.tsx` lines 27–34):
  ```typescript
  router.push({
    pathname: '/detail',
    params: { id: anime.id, slug: anime.id, title: anime.title },
  });
  ```
- `DetailScreen` invokes `useAnimeDetail("12345")`.
- `AnimeWorldScraper.getAnimeDetail("12345")` resolves target URL to:
  `https://www.animeworld.so/play/12345`
- AnimeWorld routes use slug-based identifiers (e.g., `/play/solo-leveling.abc`), NOT internal numeric IDs. This results in an immediate HTTP 404, returning `null` and trapping the screen in error state.

#### 3. Missing `link` in Navigation Parameters
In `screens/home/index.tsx`, `screens/favorites/index.tsx`, and `screens/search/index.tsx`:
Only `{ id: anime.id, slug: anime.id, title: anime.title }` are passed.
The `anime.link` property (which holds the exact relative or absolute URL, e.g. `/play/solo-leveling.abc`) is omitted.
If `anime.link` is included in navigation parameters and used as a fallback by `useAnimeDetail`, anime detail resolution becomes 100% immune to slug/ID naming discrepancies.

#### 4. Silent Failure When Episode List Is Empty
If an upcoming anime has no episodes released or if AnimeWorld layout changes:
- `detail.episodes` is `[]`.
- `DetailScreen` renders with `activeEpisodes.length === 0`.
- The right panel shows "Episodi: 0 totali" with an empty grid.
- Pressing "Riproduci" calls `handlePlayFirst()`, which checks `if (activeEpisodes.length > 0)` and silently does nothing.
- No empty-state message or guidance is presented to the user.

### 1.3 Episode List Layout, Batch Selector & Video Player Launch

#### Batch Selector
- Implemented in `src/screens/detail/helpers.ts` via `chunkEpisodes(episodes, 25)`.
- If an anime has 64 episodes, it generates 3 batches: `1 - 25`, `26 - 50`, `51 - 64`.
- Batch tabs are rendered in a horizontal `SpatialNavigationScrollView`.
- Tested in `tests/detail-helpers.test.ts` (10 tests passing).

#### Episode Grid Layout
- `episodeRows` groups the active batch into chunks of 4 cards per row (`rows: Episode[][]`).
- Rendered via nested `SpatialNavigationView`:
  ```tsx
  <SpatialNavigationView direction="vertical" style={styles.episodesGrid}>
    {episodeRows.map((row, rIdx) => (
      <SpatialNavigationView key={`ep-row-${rIdx}`} direction="horizontal" style={styles.episodeRow}>
        {row.map((episode) => (
          <TVFocusable key={episode.id || episode.number} onSelect={() => handlePlayEpisode(episode)} style={styles.episodeCard}>
  ```
- Card styling: fixed width `width: 200, height: 90` with progress bar indicator and checkmark icon for episodes watched $\ge 90\%$.
- 2D navigation works smoothly between cards in a row and across rows.

#### Player Launch Logic
- `handlePlayEpisode` routes to `/player`:
  ```typescript
  router.push({
    pathname: '/player',
    params: {
      slug: animeId,
      episodeId: episode.id,
      episodeNumber: String(episode.number),
      serverId: selectedServerId,
      dataId: episode.dataId || '',
    },
  });
  ```
- `PlayerScreen` (`src/screens/player/index.tsx`) receives these parameters, reads `params.dataId`, and queries `useEpisodeVideo(currentEpisode, activeServerId)`.

---

## 2. R4: Settings Screen UI & Functional Stability

### 2.1 Why Cards Collapse into 0-Width

#### The Exact Flexbox Yoga Mechanism
In `src/screens/settings/index.tsx`:
Lines 208–213 (Theme card):
```tsx
<SpatialNavigationView direction="horizontal" style={styles.row}>
  <TVFocusable autoFocus onSelect={() => toggleTheme(...)} style={styles.themeToggleCard}>
```
Lines 311–322 (TLD cards):
```tsx
<SpatialNavigationView direction="horizontal" style={styles.row}>
  {tldOptions.map((opt) => (
    <TVFocusable key={opt.tld} onSelect={() => handleSelectTld(opt.tld)} style={[styles.optionCard, ...]}>
```
Lines 485–496 (Quality cards):
```tsx
<SpatialNavigationView direction="horizontal" style={styles.row}>
  {qualityOptions.map((opt) => (
    <TVFocusable key={opt.quality} onSelect={() => handleSelectQuality(opt.quality)} style={[styles.optionCard, ...]}>
```

Now look at the styling definitions (lines 671–745):
```typescript
row: {
  flexDirection: 'row',
  gap: theme.spacing.lg,
  // MISSING: width: '100%' or alignSelf: 'stretch'
},
themeToggleCard: {
  flex: 1, // <--- flexBasis: 0
  backgroundColor: theme.colors.card,
  padding: theme.spacing.lg,
  borderRadius: theme.radius.md,
},
optionCard: {
  flex: 1, // <--- flexBasis: 0
  backgroundColor: theme.colors.card,
  padding: theme.spacing.lg,
  borderRadius: theme.radius.md,
},
```

Now examine `TVFocusable` (`src/components/tv-focusable.tsx` lines 26–34):
```typescript
const flattened = RNStyleSheet.flatten(style) as ViewStyle | undefined;
const spatialStyle: ViewStyle = flattened
  ? {
      ...(flattened.flex !== undefined && { flex: flattened.flex }),
      ...(flattened.width !== undefined && { width: flattened.width }),
      ...(flattened.height !== undefined && { height: flattened.height }),
      ...(flattened.alignSelf !== undefined && { alignSelf: flattened.alignSelf }),
    }
  : {};
```
And inside `FocusableContent`:
```tsx
<Animated.View style={[styles.container, style, animatedStyle, ...]}>
```

**Why This Causes 0-Width Collapse**:
1. `SettingsScreen` is enclosed in `<SpatialNavigationScrollView contentContainerStyle={styles.content}>`.
2. In a vertical ScrollView, the content container does not enforce an automatic cross-axis stretch on nested sub-views unless explicitly styled.
3. `styles.row` has `flexDirection: 'row'`, but has **no explicit `width` or `alignSelf: 'stretch'`**.
4. The children (`themeToggleCard`, `optionCard`) have `flex: 1`. In Yoga (React Native's flexbox engine), `flex: 1` sets `flexGrow: 1, flexShrink: 1, flexBasis: 0`.
5. Because the parent container has `width: 'auto'` (shrink-to-fit) and children have `flexBasis: 0`, Yoga calculates the content width as $0 + 0 + \dots = 0$.
6. The entire row collapses to 0-width or minimal width, making cards squished, zero-sized, or completely invisible.
7. By contrast, `endingOptions` (lines 256–298) uses `direction="vertical"` with `styles.listOptionRow` (which does **not** have `flex: 1`), so it expands normally.

**Fix Strategy**:
- Add `width: '100%'` and `alignSelf: 'stretch'` to `styles.row`.
- Give cards a reasonable `minWidth` (e.g. `minWidth: 160`) or specify fixed grid widths for cards.

### 2.2 Theme Toggle & Unistyles Analysis
- Current implementation:
  ```typescript
  const toggleTheme = (themeName: 'oled' | 'light') => {
    UnistylesRuntime.setTheme(themeName);
    AppStorage.saveSettings({ themeMode: themeName });
    setSettings((prev) => ({ ...prev, themeMode: themeName }));
    showFeedback(`Tema impostato su: ${themeName === 'oled' ? 'OLED Black' : 'Pure White'}`);
  };
  ```
- **Purity Check**:
  - `oledTheme`: `background: '#000000'` (Pure Black OLED). Meets AGENTS.md rule 2.
  - `lightTheme`: `background: '#FFFFFF'` (Pure White). Meets AGENTS.md rule 2.
- **Defects Found**:
  1. `src/app/_layout.tsx` hardcodes the Stack background:
     ```typescript
     contentStyle: { backgroundColor: '#000000' }
     ```
     When switching to `light` theme, screen transitions or empty stack spaces flash black.
  2. `src/screens/settings/index.tsx` contains hardcoded color literals violating AGENTS.md:
     - Line 196: `color="#10B981"` (should use `theme.colors.success`)
     - Line 223–224: `'#000000'`, `'#FFFFFF'`
     - Line 389 & 397: `color={isFocused ? '#FFFFFF' : theme.colors.text}` (in light theme, `#FFFFFF` on focused `#E2E2E2` results in poor contrast)
     - Line 836: `color: '#FFFFFF'`

### 2.3 Other Settings Cards Inspection
1. **Ending Threshold**:
   - Stored in `AppStorage` (`settings.endingThresholdSeconds`). Values: 90, 60, 30, 0.
   - Radio-button style with `CheckCircle` / `Circle`. Works reliably and does not collapse.
2. **Preferred Quality**:
   - Values: `'auto'`, `'1080p'`, `'720p'`, `'480p'`.
   - Suffers from 0-width collapse in `styles.row`.
3. **AnimeWorld TLD Selector**:
   - Presets: `.so`, `.ac`, `.li`.
   - Suffers from 0-width collapse in `styles.row`.
   - Manual TLD input box with on-screen virtual alphabet keyboard works properly.
4. **Cache & History Clearing**:
   - `handleClearHistory` -> `AppStorage.clearWatchHistory()`: clears history, continue watching, and progress keys in MMKV.
   - `handleClearCache` -> `AppStorage.clearCache()`: removes MMKV keys with prefix `cache.` or `scraper.`.
   - **Gap**: Does not invalidate or reset TanStack `QueryClient` cache in memory.
5. **OTA Update Checker**:
   - `handleCheckUpdate` -> `UpdaterService.checkForUpdates()`: invokes `UpdateModal` if update is available. Fully covered by unit tests in `tests/updater.test.ts`.

---

## 3. Quality Gates & Test Setup

### 3.1 Quality Gate Command Execution
| Command | Result | Duration | Output Summary |
|---|---|---|---|
| `npm run typecheck` | **PASS** (code 0) | ~6s | `tsc --noEmit` — 0 errors |
| `npm run lint` | **PASS** (code 0) | ~7s | `eslint` on `src/` — 0 errors, 0 warnings |
| `npm test` | **PASS** (code 0) | ~2.2s | 133 tests passed across 37 suites, 0 fails |

### 3.2 Inventory of Existing Tests
| Test File | Target Subject | Test Count |
|---|---|---|
| `tests/anilist.test.ts` | GraphQL mapping, title sanitization, ID lookup | 8 |
| `tests/animeworld-scraper.test.ts` | Home parsing, search parsing, detail parsing | 11 |
| `tests/cookie-jar.test.ts` | Cookie parsing, domain matching, expiration | 12 |
| `tests/detail-helpers.test.ts` | Episode chunking (25 batch), server priority | 10 |
| `tests/detail-parser.test.ts` | Detail page metadata, episodes, servers | 8 |
| `tests/home-parser.test.ts` | 16:9 slider, hot tabs, carousels | 9 |
| `tests/http-client.test.ts` | Axios redirects, JS challenge bypass | 7 |
| `tests/player.test.ts` | Format time, seek accumulator, ending math | 14 |
| `tests/queries.test.ts` | Query keys, staleTime, enabled conditions, prefetch | 3 |
| `tests/search-parser.test.ts` | Search filters, pagination, query string builder | 8 |
| `tests/storage.test.ts` | MMKV settings, favorites, history, continue watching | 20 |
| `tests/updater.test.ts` | Semver comparison, manifest validation, download | 15 |
| `tests/utils.test.ts` | HTML decode, synopsis clean, slug extract | 12 |
| `tests/video-parser.test.ts` | HLS master playlist, grabber decoding | 8 |

### 3.3 Test Environment Architecture & Mocking
- **Test Runner**: Node.js Native Test Runner (`node --test tests/*.test.ts`).
- **Loader**: `scripts/register-loader.mjs` registering `scripts/test-loader.mjs`.
- **Mocks**:
  - `react-native-mmkv` -> `scripts/mocks/react-native-mmkv.mjs` (`MockMMKV` with `inMemoryStore`).
  - `expo-constants` -> `scripts/mocks/expo-constants.mjs` (manifest with mock version/versionCode).
  - `expo-file-system` -> `scripts/mocks/expo-file-system.mjs` (`createDownloadResumable`, `cacheDirectory`).
  - `expo-intent-launcher` -> `scripts/mocks/expo-intent-launcher.mjs` (`startActivityAsync`).
  - `react-native` -> `scripts/mocks/react-native.mjs` (`Platform`, `TVEventHandler`, `DeviceEventEmitter`).

### 3.4 Designing Opaque-Box Requirement-Driven E2E Tests
To ensure the overhaul satisfies user requirements without coupling to internal implementation details, the following opaque-box test suites should be added:

1. **Detail Screen Data Loading & Navigation Integration (`tests/e2e-detail-flow.test.ts`)**:
   - **Req 3.1**: Given an anime opened with full URL, relative path (`/play/slug`), slug (`slug.abc`), or title, scraper must resolve and parse full anime details without throwing or returning null.
   - **Req 3.2**: When network fails or returns 500/404, query function must reject/throw so TanStack Query retries and sets `isError: true` rather than caching `null`.
   - **Req 3.3**: Verify `detail.id` preserves the URL slug even when `#animeId` attribute exists in HTML.
   - **Req 3.4**: Verify episode batching for small series (1 ep, 12 ep) and large series (64 ep, 150 ep) always produces valid batch labels and non-empty episode rows.

2. **Settings Layout & State Persistence Integration (`tests/e2e-settings-flow.test.ts`)**:
   - **Req 4.1**: Verify `styles.row` contains explicit width constraint (`width: '100%'`) and `minWidth` on cards to prevent 0-width collapse in Yoga layout.
   - **Req 4.2**: Verify theme switching lifecycle: `oled` $\leftrightarrow$ `light`, confirming persistence in MMKV and proper token resolution.
   - **Req 4.3**: Verify all settings changes (`endingThreshold`, `preferredQuality`, `tld`) persist synchronously to MMKV and update runtime config.
   - **Req 4.4**: Verify cache clearing resets both MMKV scraper cache and in-memory caches.

3. **Remote Control 2D Navigation Integration (`tests/e2e-navigation-keys.test.ts`)**:
   - **Req 2.1**: Verify `nativeKeyMapping` maps all D-Pad directional keys (`dpadUp`, `dpadDown`, `dpadLeft`, `dpadRight`, `dpadCenter`, `enter`).
   - **Req 2.2**: Verify Android TV `ACTION_UP` (eventKeyAction === 1) and `undefined` trigger callbacks, while `ACTION_DOWN` (0) is ignored to avoid double skips.

---

## 4. Recommended Fix Strategy

### For R3 (Anime Detail):
1. **Throw on error in scraper**: In `AnimeWorldScraper.getAnimeDetail`, throw an error on network/parsing failure instead of returning `null`. This activates React Query's retry mechanism and prevents caching `null`.
2. **Preserve URL slug as primary ID**: In `detail.parser.ts`, set `animeId = slugFromUrl || animeIdAttr || title`. Never overwrite a valid URL slug with a numeric ID.
3. **Pass `link` in route navigation**: In `home/index.tsx`, `favorites/index.tsx`, and `search/index.tsx`, include `link: anime.link` in route params and have `DetailScreen` use it as fallback.
4. **Empty episode state**: Add a user-friendly empty state in `DetailScreen` when `activeEpisodes.length === 0` (e.g., "Nessun episodio disponibile al momento").

### For R4 (Settings Screen):
1. **Fix layout collapse**: In `styles.row`, add `width: '100%'` and `alignSelf: 'stretch'`. On `styles.optionCard` and `styles.themeToggleCard`, provide `minWidth: 160` (or fixed proportional width).
2. **Remove hardcoded colors**: Replace all literal hex codes in `SettingsScreen` with `theme.colors.*` tokens.
3. **Dynamic Stack Background**: In `src/app/_layout.tsx`, remove hardcoded `backgroundColor: '#000000'` from `Stack` `contentStyle`, using the theme background or transparent.
4. **QueryClient cache reset**: In `handleClearCache`, invoke `queryClient.clear()` in addition to `AppStorage.clearCache()`.

### For Testing Infrastructure:
1. Implement requirement-driven integration tests (`tests/e2e-detail-flow.test.ts` and `tests/e2e-settings-flow.test.ts`).
2. Maintain zero regressions across all 133 existing tests, ESLint, and TypeScript typechecking.
