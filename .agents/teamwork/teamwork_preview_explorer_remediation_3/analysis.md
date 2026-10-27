# Remediation Investigation & Analysis Report: KuroTV Overhaul Defect Remediation

**Explorer**: Remediation Explorer 3 (`teamwork_preview_explorer_remediation_3`)  
**Target Codebase**: KuroTV (Android TV / Expo / React Native)  
**Date**: 2026-10-23  
**Status**: Completed (Read-Only Investigation)  

---

## Executive Summary

An exhaustive read-only investigation was conducted into the four defects identified during Iteration 1 adversarial and forensic audits:
1. **Remote Hardware Key Rollover Duplicate in `src/app/_layout.tsx`**: `activeDownKeys.clear()` clears all tracked down keys upon any key release event (`ACTION_UP = 1`). During rapid diagonal or consecutive D-Pad transitions (rollover), Key 1 release wipes the tracked state of Key 2, causing Key 2's subsequent release to bypass the deduplication guard and trigger an unwanted second directional dispatch (`[RIGHT, DOWN, DOWN]`).
2. **Missing Horizontal Spatial Container for Search Suggestion Chips in `src/screens/search/index.tsx`**: Popular suggestion chips are rendered in a CSS flex row (`flexDirection: 'row', flexWrap: 'wrap'`) but wrapped in a standard React Native `<View>` within a vertical `SpatialNavigationView`. In the LRUD spatial navigation tree, the chips register as children of a vertical container, trapping the D-Pad focus and preventing horizontal traversal with the RIGHT/LEFT arrow keys.
3. **Missing Array Type Validation in Storage Collections in `src/services/storage/index.ts`**: `getFavorites()`, `getWatchHistory()`, and `getContinueWatching()` invoke `getObject(...) || []`. Because valid non-array JSON (e.g. `{"corrupted": true}`, `12345`, `"string"`) successfully parses without throwing, `getObject` returns a truthy non-array value. The fallback `|| []` is bypassed, resulting in fatal unhandled runtime exceptions (`favorites.some is not a function`, `favorites.findIndex is not a function`, `history is not iterable`).
4. **Error Swallowing and Query Cache Poisoning in Scraper Home Page in `src/services/scraper/animeworld-scraper.ts`**: `getHomePage()` catches network errors and returns `{ sliders: [], all: [], ... }` instead of rethrowing. TanStack Query treats the resolution as a successful query execution (`status: 'success'`), caching empty home data for 10 minutes (`staleTime: 600000`). Consequently, `HomeScreen` never enters `isError: true`, suppresses the error screen and "Riprova" retry button, and leaves the user on a blank screen.

All four defects were confirmed through direct source inspection, empirical reproduction with standalone Node.js and LRUD test scripts, and exact line-by-line verification.

---

## Defect 1: Remote Hardware Key Rollover in `src/app/_layout.tsx`

### 1.1 Location & Current Code
- **File**: `src/app/_layout.tsx`
- **Lines**: 57–83
```typescript
57: if (Platform.OS !== 'web') {
58:   DeviceEventEmitter.addListener('onHWKeyEvent', (event: any) => {
59:     if (!event || !event.eventType) return;
60:     const action = event.eventKeyAction !== undefined ? Number(event.eventKeyAction) : undefined;
61:     const eventType = event.eventType;
62: 
63:     if (action === 0) {
64:       // ACTION_DOWN: immediate reaction on key press & continuous scrolling on repeat
65:       activeDownKeys.add(eventType);
66:     } else if (action === 1) {
67:       // ACTION_UP: release event. Deduplicate to avoid double triggering if ACTION_DOWN was already processed.
68:       if (activeDownKeys.has(eventType) || activeDownKeys.size > 0) {
69:         activeDownKeys.delete(eventType);
70:         activeDownKeys.clear();
71:         return;
72:       }
73:     }
74: 
75:     const dir = nativeKeyMapping[eventType];
76:     if (dir) {
77:       const activeSubscriber = subscribers[subscribers.length - 1];
78:       if (activeSubscriber) {
79:         activeSubscriber(dir);
80:       }
81:     }
82:   });
83: }
```

### 1.2 Failure Mechanism Analysis
On Android TV remote controls (physical remotes or gamepads), rapid navigation often involves physical key rollover:
1. User presses D-Pad RIGHT (`eventType: 'right'`, `action: 0`).
   - Line 65: `activeDownKeys.add('right')` -> `activeDownKeys = {'right'}`.
   - Line 79: Dispatches `RIGHT`.
2. Before releasing RIGHT, the user rolls their thumb to D-Pad DOWN (`eventType: 'down'`, `action: 0`).
   - Line 65: `activeDownKeys.add('down')` -> `activeDownKeys = {'right', 'down'}`.
   - Line 79: Dispatches `DOWN`.
3. The user releases RIGHT (`eventType: 'right'`, `action: 1`).
   - Line 68: `activeDownKeys.has('right')` is true.
   - Line 69: `activeDownKeys.delete('right')`.
   - Line 70: **`activeDownKeys.clear()` is called!** This clears `'down'` as well. Now `activeDownKeys = Set(0) {}`.
   - Line 71: Returns early for `'right'`.
4. The user releases DOWN (`eventType: 'down'`, `action: 1`).
   - Line 68: `activeDownKeys.has('down')` is `false`, and `activeDownKeys.size > 0` is `false`.
   - The guard condition fails, so execution falls through to line 75!
   - Line 75: `const dir = nativeKeyMapping['down']` -> `Directions.DOWN`.
   - Line 79: Dispatches `DOWN` a second time!
- **Resulting sequence emitted**: `['RIGHT', 'DOWN', 'DOWN']` instead of `['RIGHT', 'DOWN']`.

### 1.3 Empirical Reproduction
Executed in terminal:
```bash
node -e "
const Directions = { UP: 'UP', DOWN: 'DOWN', LEFT: 'LEFT', RIGHT: 'RIGHT' };
const nativeKeyMapping = { right: Directions.RIGHT, down: Directions.DOWN };
const subscribers = [(dir) => emitted.push(dir)];
const emitted = [];
const activeDownKeys = new Set();

function handle(event) {
  if (!event || !event.eventType) return;
  const action = event.eventKeyAction !== undefined ? Number(event.eventKeyAction) : undefined;
  const eventType = event.eventType;
  if (action === 0) activeDownKeys.add(eventType);
  else if (action === 1) {
    if (activeDownKeys.has(eventType) || activeDownKeys.size > 0) {
      activeDownKeys.delete(eventType);
      activeDownKeys.clear();
      return;
    }
  }
  const dir = nativeKeyMapping[eventType];
  if (dir && subscribers[0]) subscribers[0](dir);
}

handle({ eventType: 'right', eventKeyAction: 0 });
handle({ eventType: 'down', eventKeyAction: 0 });
handle({ eventType: 'right', eventKeyAction: 1 });
handle({ eventType: 'down', eventKeyAction: 1 });
console.log('Result:', emitted);
"
# Output: Result: [ 'RIGHT', 'DOWN', 'DOWN' ] (CONFIRMED DEFECT)
```

### 1.4 Test Suite Mirror Bug
In `tests/spatial-navigation.test.ts` lines 48–55:
```typescript
    } else if (action === 1) {
      // ACTION_UP: release event. Deduplicate to avoid double triggering if ACTION_DOWN was already processed.
      if (this.activeDownKeys.has(eventType) || this.activeDownKeys.size > 0) {
        this.activeDownKeys.delete(eventType);
        this.activeDownKeys.clear();
        return;
      }
    }
```
`tests/spatial-navigation.test.ts` duplicates this exact flawed logic in `SpatialEventDispatcher`. When fixing `src/app/_layout.tsx`, `tests/spatial-navigation.test.ts` must also be updated and supplied with a test covering rapid multi-key rollover.

### 1.5 Concrete Fix Strategy
Replace lines 66–73 in `src/app/_layout.tsx` with:
```typescript
    } else if (action === 1) {
      // ACTION_UP: release event. Deduplicate to avoid double triggering if ACTION_DOWN was already processed.
      if (activeDownKeys.has(eventType)) {
        activeDownKeys.delete(eventType);
        return;
      }
    }
```
**Benefits**:
- Each pressed key is tracked independently in `activeDownKeys`.
- When key A is released, only key A is removed; key B remains tracked until key B is released.
- If a remote only emits `ACTION_UP` (action = 1), `activeDownKeys.has(eventType)` is false, allowing the key event to pass through and execute as expected.
- Multi-key rollover test outputs strictly `['RIGHT', 'DOWN']`.

---

## Defect 2: Search Suggestion Chips Spatial Container in `src/screens/search/index.tsx`

### 2.1 Location & Current Code
- **File**: `src/screens/search/index.tsx`
- **Lines**: 233, 262–281
```tsx
233: <SpatialNavigationView direction="vertical" style={styles.resultsColumn}>
...
262:   <View style={styles.suggestionChips}>
263:     {SUGGESTIONS.map((sug) => (
264:       <TVFocusable
265:         key={sug}
266:         onSelect={() => setQuery(sug)}
267:         style={styles.suggestionChip}
268:       >
269:         {({ isFocused }) => (
270:           <Text
271:             style={[
272:               styles.suggestionText,
273:               isFocused && styles.suggestionTextFocused,
274:             ]}
275:           >
276:             {sug}
277:           </Text>
278:         )}
279:       </TVFocusable>
280:     ))}
281:   </View>
```
Styling (lines 419–423):
```ts
suggestionChips: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 10,
},
```

### 2.2 Failure Mechanism Analysis
1. In `react-tv-space-navigation`, interactive elements wrapped in `<TVFocusable>` register themselves into the spatial navigation tree under their nearest ancestor `<SpatialNavigationView>`.
2. Standard React Native components (`<View>`, `<ScrollView>`) do not create spatial navigation nodes.
3. Therefore, the `<TVFocusable>` suggestion chips register directly under `<SpatialNavigationView direction="vertical" style={styles.resultsColumn}>`.
4. In `@bam.tech/lrud` (the 2D spatial graph engine), children of a vertical node are evaluated as vertical siblings:
   - When focus is on `chip-0` ("Solo Leveling"), pressing D-Pad `DOWN` moves focus to `chip-1` ("Frieren").
   - Pressing D-Pad `RIGHT` does nothing: LRUD does not search for siblings along the perpendicular axis in a 1D directional container.
5. Visually, however, `suggestionChips` renders with `flexDirection: 'row'`. The chips sit horizontally next to one another.
6. A user on a 10-foot TV looking at "Solo Leveling" with "Frieren" to its right naturally presses D-Pad RIGHT. The focus is completely trapped, violating TV spatial navigation design principles.

### 2.3 Empirical Reproduction
Executed with `@bam.tech/lrud`:
```bash
node -e "
const { Lrud } = require('@bam.tech/lrud');
const nav = new Lrud();
nav.registerNode('root', { orientation: 'horizontal' });
nav.registerNode('results-col', { parent: 'root', orientation: 'vertical' });
nav.registerNode('chip-0', { parent: 'results-col', isFocusable: true });
nav.registerNode('chip-1', { parent: 'results-col', isFocusable: true });

nav.assignFocus('chip-0');
nav.handleKeyEvent({ direction: 'right' });
console.log('Focus after RIGHT:', nav.getCurrentFocusNode().id);
nav.handleKeyEvent({ direction: 'down' });
console.log('Focus after DOWN:', nav.getCurrentFocusNode().id);
"
# Output:
# Focus after RIGHT: chip-0 (TRAPPED)
# Focus after DOWN: chip-1
```

### 2.4 Concrete Fix Strategy
Replace `<View style={styles.suggestionChips}>` at line 262 and line 281 with:
```tsx
<SpatialNavigationView direction="horizontal" style={styles.suggestionChips}>
  {SUGGESTIONS.map((sug) => (
    <TVFocusable
      key={sug}
      onSelect={() => setQuery(sug)}
      style={styles.suggestionChip}
    >
      {({ isFocused }) => (
        <Text
          style={[
            styles.suggestionText,
            isFocused && styles.suggestionTextFocused,
          ]}
        >
          {sug}
        </Text>
      )}
    </TVFocusable>
  ))}
</SpatialNavigationView>
```
**Benefits**:
- Creates an explicit horizontal spatial node matching the visual row layout.
- D-Pad `RIGHT` and `LEFT` navigate smoothly between chips.
- D-Pad `UP` and `DOWN` smoothly transition into and out of the suggestion chip container.

---

## Defect 3: Storage Array Validation in `src/services/storage/index.ts`

### 3.1 Location & Current Code
- **File**: `src/services/storage/index.ts`
- **Lines**: 171–179, 271–273, 305–307, 309–315
```ts
171:   getObject: <T>(key: string): T | null => {
172:     const raw = storage.getString(key);
173:     if (!raw) return null;
174:     try {
175:       return JSON.parse(raw) as T;
176:     } catch {
177:       return null;
178:     }
179:   },
...
271:   getFavorites: (): AnimeItem[] => {
272:     return AppStorage.getObject<AnimeItem[]>(StorageKeys.FAVORITES) || [];
273:   },
...
305:   getWatchHistory: (): WatchHistoryItem[] => {
306:     return AppStorage.getObject<WatchHistoryItem[]>(StorageKeys.WATCH_HISTORY) || [];
307:   },
308: 
309:   getContinueWatching: (): ContinueWatchingItem[] => {
310:     const saved = AppStorage.getObject<ContinueWatchingItem[]>(StorageKeys.CONTINUE_WATCHING);
311:     if (saved && saved.length > 0) {
312:       return saved;
313:     }
314:     // Fallback: derive from watch history deduplicated by animeId
315:     const history = AppStorage.getWatchHistory();
```

### 3.2 Failure Mechanism Analysis
1. When MMKV storage contains non-array JSON:
   - Example 1: `user.favorites` = `'{"corrupted": true}'`
   - Example 2: `user.history` = `'12345'`
   - Example 3: `user.continue_watching` = `'"corrupted_string"'`
2. `JSON.parse` does not throw an error because these are valid JSON primitives/objects.
3. `getObject` returns the parsed value (`{ corrupted: true }` or `12345` or `"corrupted_string"`).
4. In JavaScript, `{ corrupted: true } || []` evaluates to `{ corrupted: true }` because objects are truthy.
5. In `getContinueWatching()`, if `saved` is a string like `"corrupted_string"`, `"corrupted_string".length > 0` is `true`. `getContinueWatching()` returns `"corrupted_string"`.
6. Subsequent calls fail with fatal runtime exceptions:
   - `AppStorage.isFavorite('test')` -> `TypeError: favorites.some is not a function` at line 278.
   - `AppStorage.toggleFavorite(item)` -> `TypeError: favorites.findIndex is not a function` at line 284.
   - `AppStorage.getContinueWatching()` -> `TypeError: history is not iterable` at line 318 when `history` is `12345` or `{}`.
   - `FavoritesScreen` / `HistoryScreen` render -> `TypeError: favorites.map is not a function`.

### 3.3 Empirical Reproduction
Executed with Node.js runner:
```bash
node --import ./scripts/register-loader.mjs --experimental-strip-types -e '
import { AppStorage, StorageKeys } from "./src/services/storage/index.ts";
AppStorage.clearAll();
AppStorage.setString(StorageKeys.FAVORITES, "{\"corrupted\": true}");
try {
  AppStorage.isFavorite("test");
} catch (err) {
  console.log("CRASH:", err.message);
}
'
# Output: CRASH: favorites.some is not a function (CONFIRMED DEFECT)
```

### 3.4 Concrete Fix Strategy
Update `getFavorites()`, `getWatchHistory()`, and `getContinueWatching()` in `src/services/storage/index.ts` to strictly validate `Array.isArray`:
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
    // Fallback: derive from watch history deduplicated by animeId
    const history = AppStorage.getWatchHistory();
    const seen = new Set<string>();
    const derived: ContinueWatchingItem[] = [];
    for (const h of history) {
      if (!seen.has(h.animeId)) {
        seen.add(h.animeId);
        derived.push({
          animeId: h.animeId,
          title: h.title,
          thumbnail: h.thumbnail,
          episodeId: h.episodeId,
          episodeNumber: h.episodeNumber,
          position: h.position,
          duration: h.duration,
          percentage: h.progressPercent,
          updatedAt: h.updatedAt,
        });
      }
    }
    return derived;
  },
```
**Benefits**:
- Guarantees return value is always an array (`[]`), never `null`, `undefined`, a primitive, or an arbitrary object.
- Protects all consuming UI screens (`FavoritesScreen`, `HistoryScreen`, `HomeScreen`) and service helpers against fatal crashes.
- Tests in `tests/storage.test.ts` should be expanded to explicitly cover valid non-array JSON inputs.

---

## Defect 4: Error Swallowing in `src/services/scraper/animeworld-scraper.ts`

### 4.1 Location & Current Code
- **File**: `src/services/scraper/animeworld-scraper.ts`
- **Lines**: 54–74
```ts
54:   public async getHomePage(): Promise<AnimeHomePage> {
55:     try {
56:       const endpoints = scraperConfig.getEndpoints();
57:       const html = await this.httpClient.getPage(endpoints.sitePrefixNoS);
58:       return parseHomePage(html, endpoints.sitePrefixNoS);
59:     } catch (error) {
60:       console.warn("[AnimeWorldScraper] getHomePage error:", error);
61:       return {
62:         sliders: [],
63:         all: [],
64:         subITA: [],
65:         dubbed: [],
66:         trending: [],
67:         ongoing: [],
68:         newAdded: [],
69:         upcoming: [],
70:         upcomingTitle: "Prossime Uscite",
71:         topAnime: [],
72:       };
73:     }
74:   }
```

### 4.2 Failure Mechanism Analysis
1. When AnimeWorld is unreachable (network timeout, offline, HTTP 500, Cloudflare block), `httpClient.getPage()` throws an error.
2. `getHomePage()` catches the error and returns a default empty object (`{ sliders: [], all: [], ... }`).
3. In `src/services/queries/anime-queries.ts` lines 34–40:
   ```ts
   export const homeQueryOptions = () =>
     queryOptions({
       queryKey: animeQueryKeys.home(),
       queryFn: () => AnimeWorldScraper.getHomePage(),
       staleTime: 10 * 60 * 1000, // 10 minutes
       gcTime: 30 * 60 * 1000,
     });
   ```
   TanStack Query receives a resolved Promise. It marks `status: 'success'`, `error: null`.
4. TanStack Query caches this empty dataset for **10 minutes**.
5. In `src/screens/home/index.tsx` lines 173–187:
   ```tsx
   if (isError || !homeData) {
     return (
       <TVScreen withSidebar>
         <View style={styles.centerContainer}>
           <Text style={styles.errorTitle}>Errore di caricamento</Text>
           <Text style={styles.errorSubtitle}>
             Impossibile recuperare i contenuti da AnimeWorld.
           </Text>
           <TVFocusable onSelect={() => refetch()} style={styles.retryButton}>
             {() => <Text style={styles.retryText}>Riprova</Text>}
           </TVFocusable>
         </View>
       </TVScreen>
     );
   }
   ```
   Because `isError` is `false` and `homeData` is truthy (`{ sliders: [] }`), the error UI is completely bypassed!
6. The app renders a blank Home screen without carousels, without an error message, and without a "Riprova" retry button.
7. Furthermore, TanStack Query will NOT automatically retry fetching for 10 minutes because it believes it has valid fresh data.

### 4.3 Comparison with `getAnimeDetail`
In `src/services/scraper/animeworld-scraper.ts` lines 147–160:
```ts
    try {
      const html = await this.httpClient.getPage(targetUrl);
      const detail = parseDetailPage(html, targetUrl, endpoints.sitePrefixNoS);
      if (!detail) {
        throw new Error(
          `[AnimeWorldScraper] Failed to parse anime detail from: ${targetUrl}`,
        );
      }
      return detail;
    } catch (error) {
      console.warn("[AnimeWorldScraper] getAnimeDetail error:", error);
      throw error;
    }
```
`getAnimeDetail` properly rethrows `throw error`. This enables TanStack Query retry mechanics and allows `DetailScreen` to show the error banner and retry button. `getHomePage()` should follow the exact same architectural pattern.

### 4.4 Concrete Fix Strategy
In `src/services/scraper/animeworld-scraper.ts` lines 54–66:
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
**Benefits**:
- TanStack Query marks `status: 'error'`, triggers configured retries (`retry: 2`), and propagates `isError: true` to `HomeScreen`.
- `HomeScreen` renders the full error screen with "Errore di caricamento" and the focusable "Riprova" retry button.
- Selecting "Riprova" immediately calls `refetch()` when the connection is restored.
- Query cache is never poisoned with a false 10-minute success of empty arrays.
- Note: Recommend also verifying and applying this pattern to `getLatestEpisodes()` and `searchAnime()` to prevent silent empty results on network drop.

---

## Synthesis & Implementation Plan

| Defect # | Target File | Lines | Root Cause | Proposed Solution | Risk / Blast Radius |
|---|---|---|---|---|---|
| **1** | `src/app/_layout.tsx` | 66–73 | `activeDownKeys.clear()` wipes all tracked keys during rollover | Change to `if (activeDownKeys.has(eventType)) { activeDownKeys.delete(eventType); return; }` | Low; improves D-Pad responsiveness across all TV remotes |
| **2** | `src/screens/search/index.tsx` | 262, 281 | Suggestion chips wrapped in `<View>` in a vertical spatial node | Wrap chips in `<SpatialNavigationView direction="horizontal">` | Low; strictly unlocks horizontal D-Pad traversal between chips |
| **3** | `src/services/storage/index.ts` | 271–273, 305–315 | Non-array JSON parses into truthy objects, bypassing `\|\| []` | Add `Array.isArray(data)` checks in `getFavorites`, `getWatchHistory`, `getContinueWatching` | Low; completely prevents unhandled `TypeError` crashes |
| **4** | `src/services/scraper/animeworld-scraper.ts` | 54–74 | `getHomePage()` returns empty object on catch, poisoning TanStack Query | Replace catch body with `throw error` | Low; enables standard TanStack Query retries and Home error UI |

All four proposed fixes are minimally invasive, directly targeted to root causes, and verifiable by automated unit tests.
