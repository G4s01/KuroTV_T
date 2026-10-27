# Adversarial Challenge Report & Handoff — Challenger 2 (Data Fetching, Settings Stability, Theming)

**Verdict**: **REQUEST_CHANGES**
**Overall Risk Assessment**: **HIGH**

---

## 1. Observation

### 1.1 Quality Gates Baseline
Executed quality gates across the repository:
```bash
npm run typecheck && npm run lint && npm test
```
Result:
- `npm run typecheck`: Exit code 0 (0 errors)
- `npm run lint`: Exit code 0 (0 warnings, 0 errors)
- `npm test`: Exit code 0 (208 passed across 55 test suites, 0 failed)

---

### 1.2 Confirmed Robust Implementations

#### A. Theme Purity & Styling Compliance
- `src/theme/unistyles.ts` lines 3-25 & 71-93:
  - `oledTheme.colors.background` is verbatim `'#000000'` (Pure Black for TV OLED screens).
  - `oledTheme.colors.focusRing` is verbatim `'#FFFFFF'` and `oledTheme.colors.text` is `'#FFFFFF'`.
  - `lightTheme.colors.background` is verbatim `'#FFFFFF'` (Pure White).
  - `lightTheme.colors.focusRing` is verbatim `'#000000'` and `lightTheme.colors.text` is `'#000000'`.
  - Contrast ratio between background and text/focusRing in both themes is 21:1 (maximum WCAG contrast).
- `app.json` lines 18 & 45: `adaptiveIcon.backgroundColor` and `expo-splash-screen.backgroundColor` are `#000000`.
- `android/app/src/main/res/values/colors.xml` line 2: `<color name="splashscreen_background">#000000</color>`.
- `src/screens/settings/index.tsx`: 0 hardcoded styling hex colors; all components reference `theme.colors.*`.

#### B. Detail Parser Slug Preservation & Reopening Routing
- `src/services/scraper/parsers/detail.parser.ts` lines 52-55:
  ```ts
  const animeIdAttr = $("#animeId").attr("data-id");
  const slugFromUrl = extractSlugFromUrl(pageUrl);
  const animeId = slugFromUrl || animeIdAttr || title;
  ```
  `slugFromUrl` has strict priority over `#animeId[data-id]`.
- `src/services/scraper/utils.ts` lines 188-199:
  `extractSlugFromUrl` cleanly handles trailing episode suffixes (`/1`, `/24`, `/ep-1`), query parameters (`?server=9`), relative routes (`/play/slug`), and multiple trailing slashes.
- `src/screens/favorites/index.tsx` lines 27-36:
  `handleSelectAnime` passes `slug: anime.id` and `id: anime.id`.
- `src/screens/detail/index.tsx` line 37:
  `const animeId = params.slug || params.id || '';`
  Guarantees that reopening anime from Favorites or History resolves to the alphanumeric slug (e.g., `shingeki-no-kyojin.abc12`) and never a numeric ID (`987654`), completely preventing 404 routing.

#### C. Anime Detail TanStack Query Error Handling
- `src/services/scraper/animeworld-scraper.ts` lines 124-159:
  `getAnimeDetail` rethrows network, HTTP 404, and HTTP 500 errors (`throw error`).
- `src/services/queries/anime-queries.ts` lines 52-66:
  `animeDetailQueryOptions` sets `retry: 2`, `staleTime: 30 * 60 * 1000`, and rejects empty/whitespace IDs with `new Error("ID anime non specificato")`.
- TanStack Query cache inspection: When `getAnimeDetail` fails, `queryClient.getQueryData(['anime', 'detail', id])` is `undefined` (never `null`), `queryState.status` is `'error'`, and successful retries cleanly recover the query data.

---

### 1.3 Confirmed Defects & Vulnerabilities

#### Defect 1 (CRITICAL): Corrupted Storage Non-Array JSON Crashes Collections
In `src/services/storage/index.ts`:
- Lines 171-179:
  ```ts
  getObject: <T>(key: string): T | null => {
    const raw = storage.getString(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  ```
- Lines 271-273 (`getFavorites`):
  ```ts
  getFavorites: (): AnimeItem[] => {
    return AppStorage.getObject<AnimeItem[]>(StorageKeys.FAVORITES) || [];
  },
  ```
- Lines 305-307 (`getWatchHistory`):
  ```ts
  getWatchHistory: (): WatchHistoryItem[] => {
    return AppStorage.getObject<WatchHistoryItem[]>(StorageKeys.WATCH_HISTORY) || [];
  },
  ```
- Lines 309-315 (`getContinueWatching`):
  ```ts
  getContinueWatching: (): ContinueWatchingItem[] => {
    const saved = AppStorage.getObject<ContinueWatchingItem[]>(StorageKeys.CONTINUE_WATCHING);
    if (saved && saved.length > 0) {
      return saved;
    }
  ```

**Empirical Reproduction**:
When `user.favorites` or `user.history` contains valid non-array JSON (such as `{"corrupted": true}`, `12345`, or `"string"`):
1. `JSON.parse` does not throw.
2. `getObject<T>()` returns `{ corrupted: true }` or `12345`.
3. `getObject(...) || []` evaluates to the truthy non-array value.
4. Calling `AppStorage.isFavorite("anime-id")` results in:
   ```
   TypeError: favorites.some is not a function
       at AppStorage.isFavorite (src/services/storage/index.ts:278)
   ```
5. Calling `AppStorage.toggleFavorite(item)` results in:
   ```
   TypeError: favorites.findIndex is not a function
       at AppStorage.toggleFavorite (src/services/storage/index.ts:284)
   ```
6. Calling `AppStorage.getContinueWatching()` or loading `DetailScreen` results in:
   ```
   TypeError: history is not iterable
       at AppStorage.getContinueWatching (src/services/storage/index.ts:318)
   ```
7. Rendering `HistoryScreen` results in:
   ```
   TypeError: history.map is not a function
       at HistoryScreen (src/screens/history/index.tsx:77)
   ```

#### Defect 2 (MEDIUM): `getHomePage` Swallows Network Failures and Poisons TanStack Query Cache
In `src/services/scraper/animeworld-scraper.ts` lines 54-74:
```ts
public async getHomePage(): Promise<AnimeHomePage> {
  try {
    const endpoints = scraperConfig.getEndpoints();
    const html = await this.httpClient.getPage(endpoints.sitePrefixNoS);
    return parseHomePage(html, endpoints.sitePrefixNoS);
  } catch (error) {
    console.warn("[AnimeWorldScraper] getHomePage error:", error);
    return {
      sliders: [],
      all: [],
      subITA: [],
      dubbed: [],
      trending: [],
      ongoing: [],
      newAdded: [],
      upcoming: [],
      upcomingTitle: "Prossime Uscite",
      topAnime: [],
    };
  }
}
```
**Empirical Reproduction**:
When the network is offline or HTTP 500 is returned:
1. `getHomePage()` catches the error and returns empty arrays instead of throwing.
2. In `src/services/queries/anime-queries.ts` lines 34-40 (`homeQueryOptions`), TanStack Query treats the response as a **SUCCESS** (`queryState.status === 'success'`, `queryState.error === null`).
3. TanStack Query caches this empty dataset for **10 minutes** (`staleTime: 10 * 60 * 1000`).
4. In `src/screens/home/index.tsx` lines 173-187:
   ```ts
   if (isError || !homeData) { ... }
   ```
   Because `isError` is false and `homeData` is truthy, the error screen with the "Riprova" retry button is **never displayed**. Instead, a completely empty home screen renders, and subsequent navigation will not attempt to refetch for 10 minutes.

---

## 2. Logic Chain

1. **Premise 1**: The project specification and AGENTS.md state that storage recovery must withstand corrupted data, and data fetching must properly propagate network failures for TanStack Query recovery.
2. **Premise 2**: In `AppStorage`, `getObject` assumes that if `JSON.parse` succeeds, the result is of type `T`. When `T` is an array (`AnimeItem[]`, `WatchHistoryItem[]`), valid JSON primitives or objects (e.g. `12345`, `{"corrupted": true}`) pass through `JSON.parse` without error.
3. **Inference 1**: Because `getObject(...) || []` evaluates truthy objects before the fallback, `getFavorites()` and `getWatchHistory()` return non-array objects.
4. **Inference 2**: When downstream code calls `.some()`, `.findIndex()`, or `.map()`, or uses `for (const h of history)`, JavaScript throws fatal runtime `TypeError` exceptions, crashing screens on cold boot or user interaction.
5. **Premise 3**: In `AnimeWorldScraper.getHomePage()`, catching network errors and returning `{ sliders: [] }` converts a network failure into a valid query resolution.
6. **Inference 3**: TanStack Query marks `status: 'success'` and caches the empty failure response for 10 minutes, preventing React Query automatic retries and bypassing the error UI in `HomeScreen`.

---

## 3. Caveats

- The existing unit tests in `tests/e2e-requirements/tier2-boundaries.test.ts` line 389 tested storage corruption using an invalid JSON string (`'{ broken json string without closing brace'`), which triggered `catch` in `JSON.parse` and returned `null`. They did not test valid non-array JSON inputs (`{"corrupt": true}`, `12345`), leaving this boundary untested until now.
- `getAnimeDetail` was implemented correctly with `throw error`, which demonstrates that the team understands error propagation, but this was omitted in `getHomePage`, `getLatestEpisodes`, and `searchAnime`.

---

## 4. Conclusion & Recommended Mitigations

**Verdict**: **REQUEST_CHANGES**

The work product demonstrates excellent compliance in theming, slug preservation, and D-Pad focus architecture, but contains a reproducible fatal runtime crash under corrupted storage lists and cache poisoning on home page network failure.

### Required Changes:

1. **Storage Array Guard in `src/services/storage/index.ts`**:
   Ensure `getFavorites`, `getWatchHistory`, and `getContinueWatching` verify array type:
   ```ts
   getFavorites: (): AnimeItem[] => {
     const data = AppStorage.getObject<unknown>(StorageKeys.FAVORITES);
     return Array.isArray(data) ? (data as AnimeItem[]) : [];
   },

   getWatchHistory: (): WatchHistoryItem[] => {
     const data = AppStorage.getObject<unknown>(StorageKeys.WATCH_HISTORY);
     return Array.isArray(data) ? (data as WatchHistoryItem[]) : [];
   },

   getContinueWatching: (): ContinueWatchingItem[] => {
     const saved = AppStorage.getObject<unknown>(StorageKeys.CONTINUE_WATCHING);
     if (Array.isArray(saved) && saved.length > 0) {
       return saved as ContinueWatchingItem[];
     }
     // fallback to history...
   },
   ```

2. **Error Propagation in `src/services/scraper/animeworld-scraper.ts`**:
   In `getHomePage()`, rethrow network errors so TanStack Query enters `isError: true`, triggers retries, and allows `HomeScreen` to render the error/retry screen:
   ```ts
   public async getHomePage(): Promise<AnimeHomePage> {
     try {
       const endpoints = scraperConfig.getEndpoints();
       const html = await this.httpClient.getPage(endpoints.sitePrefixNoS);
       return parseHomePage(html, endpoints.sitePrefixNoS);
     } catch (error) {
       console.warn("[AnimeWorldScraper] getHomePage error:", error);
       throw error;
     }
   }
   ```

---

## 5. Verification Method

To verify these findings independently, execute the following reproduction script:

```bash
node --import ./scripts/register-loader.mjs --experimental-strip-types -e '
import assert from "node:assert";
import { AppStorage, StorageKeys } from "./src/services/storage/index.ts";

AppStorage.clearAll();
AppStorage.setString(StorageKeys.FAVORITES, "{\"corrupted\": true}");
try {
  AppStorage.isFavorite("test");
  assert.fail("Should have crashed");
} catch (err) {
  console.log("Confirmed Bug 1 Reproduction:", err.message);
  assert.strictEqual(err.message, "favorites.some is not a function");
}
'
```
Expected output:
```
Confirmed Bug 1 Reproduction: favorites.some is not a function
```
