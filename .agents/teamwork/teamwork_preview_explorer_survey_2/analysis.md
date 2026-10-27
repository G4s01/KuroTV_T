# KuroTV Spatial Navigation & Remote D-Pad Investigation Report (R2)

**Author:** Survey Explorer 2  
**Date:** 2026-10-23  
**Focus Area:** R2: Deterministic 2D Spatial Navigation Hierarchy & Remote D-Pad Event Processing  
**Status:** Completed  

---

## 1. Executive Summary

This report delivers a comprehensive, read-only architectural and code investigation into KuroTV's 2D spatial navigation hierarchy, remote control D-Pad event processing, screen transition focus management (`autoFocus`), and visual TV focus indicators.

### Key Discoveries & Root Causes:
1. **Missing `flexDirection: 'row'` on Carousels (Root Cause of R1 & R2 Focus Glitches)**:  
   In `src/screens/home/index.tsx`, `SpatialNavigationScrollView` renders `CustomScrollView`. The outer container has `flexDirection: 'row'`, but the inner `Animated.View` applies `contentContainerStyle` without `flexDirection: 'row'`. Because React Native defaults all views to `flexDirection: 'column'`, cards stack vertically. Meanwhile, `react-tv-space-navigation` (LRUD) treats the container as horizontal (`direction="horizontal"`), causing complete spatial misalignment, broken Left/Right navigation, and wild row-skipping.
2. **Android TV Key Event Handling Deficiencies (`src/app/_layout.tsx`)**:  
   - Line 55: `if (event.eventKeyAction !== undefined && event.eventKeyAction !== 1) return;` drops all `ACTION_DOWN` (0) events.  
   - On Android TV, key-hold repeats emit `ACTION_DOWN` (long press), which KuroTV completely discards, breaking continuous navigation.  
   - `nativeKeyMapping` is missing long-press key event names (`longUp`, `longDown`, `longLeft`, `longRight`, `longSelect`).  
   - Only reacting on `ACTION_UP` introduces noticeable input lag (focus moves only upon button release).
3. **Double Remote Event Subscriber in Video Player (`src/screens/player/index.tsx`)**:  
   `PlayerScreen` registers both `DeviceEventEmitter.addListener('onHWKeyEvent', ...)` (line 519) and `useTVEventHandler(...)` (line 527). In `react-native-tvos` on Android, `useTVEventHandler` listens to `NativeTVNavigationEventEmitter` which internally listens to the same `onHWKeyEvent` on `RCTDeviceEventEmitter`. Every remote button press in the player is processed twice (e.g. toggles play/pause on then immediately off, seeks 20s instead of 10s).
4. **Focus Trap in Empty and Loading States**:  
   When navigating to screens with zero focusable elements (e.g. `FavoritesScreen` or `HistoryScreen` when empty, or `HomeScreen`/`DetailScreen` during loading), `contentWithSidebar` has no focusable elements. If focus moves to `TVSidebar`, pressing RIGHT fails to exit the sidebar because LRUD has no valid focusable target in the main content. Focus becomes permanently trapped.
5. **Search Results Grid Lacks 2D Row Grouping (`src/screens/search/index.tsx`)**:  
   Search result cards are rendered in a plain `<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>` directly inside `resultsColumn` (`direction="vertical"`). Without 2D row grouping via `<SpatialNavigationView direction="horizontal">`, LRUD treats all cards as a 1D vertical stack, breaking Left/Right navigation.
6. **Concentric Double Focus Rings**:  
   `TVFocusable` applies a 2px `focusRing` border and 1.05 scale on its outer container, while child components (`AnimeCard`, `continueCardInner`, `episodeCardInner`) redundantly apply their own 2px `focusRing` border. This causes double border outlines.

---

## 2. Spatial Navigation Architecture & 2D Hierarchy Analysis

### 2.1 Spatial Navigation Tree Topology

KuroTV utilizes `react-tv-space-navigation` (v6.0.0-beta1) built on top of `@bam.tech/lrud` (v8.0.2). The tree is Cartesian and hierarchical:

```
SpatialNavigationDeviceTypeProvider (RootLayout: src/app/_layout.tsx)
└── SpatialNavigationRoot (TVScreen: src/components/tv-screen.tsx)
    └── SpatialNavigationView (direction="horizontal", layoutWrapper)
        ├── TVSidebar (src/components/tv-sidebar.tsx)
        │   └── SpatialNavigationView (direction="vertical", itemsList)
        │       ├── FocusableView [Home]
        │       ├── FocusableView [Cerca]
        │       ├── FocusableView [Preferiti]
        │       ├── FocusableView [Cronologia]
        │       └── FocusableView [Impostazioni]
        └── SpatialNavigationView (direction="vertical", contentWithSidebar)
            └── Screen Content (Home, Search, Favorites, History, Settings)
```

### 2.2 Detailed Breakdown by Screen

#### A. Home Screen (`src/screens/home/index.tsx`)
- **Structure**:
  - `TVScreen withSidebar={true}`
  - `SpatialNavigationScrollView` (vertical scroll container)
    - Row 0: `heroActions` (`direction="horizontal"`) -> 3 buttons: Guarda Ora (has `autoFocus`), Dettagli, Salva.
    - Row 1: `sliderStrip` (`direction="horizontal"`) -> horizontal scrollview of featured mini cards.
    - Row 2: `continueStrip` (`direction="horizontal"`) -> horizontal scrollview of continue-watching items.
    - Rows 3-7: `CarouselRow` (`direction="horizontal"`) -> horizontal scrollview of anime cards (Novità, Sub ITA, Doppiati, In Corso, Top Anime).
- **Spatial Navigation Mechanism**:
  - Up/Down transitions between Row 0 -> Row 1 -> Row 2 -> Row 3...
  - Left/Right moves within the active row.
  - When on the leftmost card (index 0) of any row, pressing LEFT bubbles up to `contentWithSidebar`, then to `layoutWrapper` (`direction="horizontal"`), which moves focus into `TVSidebar`.
  - In `TVSidebar`, moving RIGHT bubbles up to `layoutWrapper`, which moves focus into `contentWithSidebar.activeChild`, returning focus to the previously active row and card.
- **The Defect**:
  In lines 438-444 and lines 468-474:
  ```tsx
  <SpatialNavigationView direction="horizontal">
    <SpatialNavigationScrollView
      horizontal
      offsetFromStart={20}
      contentContainerStyle={styles.carouselContent} // MISSING flexDirection: 'row'
    >
  ```
  `styles.carouselContent` only defines `{ paddingRight: theme.spacing.screenHorizontal }`. Without `flexDirection: 'row'`, the cards stack vertically in a single column while LRUD is told they are horizontal.

#### B. Detail Screen (`src/screens/detail/index.tsx`)
- **Structure**:
  - `TVScreen withSidebar={false}`
  - Split-screen layout: `<SpatialNavigationView direction="horizontal" style={styles.splitLayout}>`
    - Left Panel: `<SpatialNavigationView direction="vertical" style={styles.leftPanel}>` (42% width)
      - `backButton` (`TVFocusable`)
      - `SpatialNavigationScrollView` (vertical metadata scroll)
        - `actionButtonsRow` (`direction="horizontal"`): `playButton` (has `autoFocus`), `favoriteButton`.
    - Right Panel: `<SpatialNavigationView direction="vertical" style={styles.rightPanel}>` (flex: 1)
      - `serversRow` (`direction="horizontal"`): Server selector pills.
      - `batchTabsRow` (`direction="horizontal"`): Batch selector tabs (1-25, 26-50...).
      - `episodesGrid` (`direction="vertical"`):
        - `episodeRows` (chunked into 4 columns per row): `<SpatialNavigationView direction="horizontal" style={styles.episodeRow}>`
          - Episode cards (`TVFocusable`).
- **Assessment**:
  The 2D tree hierarchy in `DetailScreen` is well-constructed:
  - Moving Left from column 0 of any episode row moves across to the Left panel (`favoriteButton` or `playButton`).
  - Moving Right from `actionButtonsRow` transitions into the Right panel.
  - Episodes are properly chunked into 4 columns per row with explicit horizontal rows.

#### C. Search Screen (`src/screens/search/index.tsx`)
- **Structure**:
  - `TVScreen withSidebar={true}`
  - Split layout: `<SpatialNavigationView direction="horizontal" style={styles.container}>`
    - Left Column: `keyboardColumn` (`direction="vertical"`, width: 380)
      - 6 rows of 6 keys: each is `<SpatialNavigationView direction="horizontal" style={styles.keyRow}>`. Key 'A' has `autoFocus`.
      - 1 row of action keys: `<SpatialNavigationView direction="horizontal" style={styles.actionKeysRow}>` (Space, Backspace, Clear).
    - Right Column: `resultsColumn` (`direction="vertical"`, flex: 1)
      - `SpatialNavigationScrollView`
        - `resultsGrid`: `<View style={styles.resultsGrid}>` with `flexDirection: 'row', flexWrap: 'wrap'`.
- **The Defect**:
  `resultsGrid` has NO chunked horizontal rows with `SpatialNavigationView direction="horizontal"`. All cards are direct spatial children of `resultsColumn` (`direction="vertical"`). When focus enters the results grid, pressing Right or Left does not move across cards; LRUD tries to move up and down through the list index.

#### D. Settings Screen (`src/screens/settings/index.tsx`)
- **Structure**:
  - `TVScreen withSidebar={true}`
  - `SpatialNavigationScrollView` (vertical scroll)
    - Section 1 (Theme): `<SpatialNavigationView direction="horizontal" style={styles.row}>` -> `themeToggleCard` (`autoFocus`).
    - Section 2 (Ending): `<SpatialNavigationView direction="vertical" style={styles.verticalOptionsList}>` -> list of radio rows.
    - Section 3 (TLD): `<SpatialNavigationView direction="horizontal" style={styles.row}>` -> TLD cards.
    - Section 4 (Quality): `<SpatialNavigationView direction="horizontal" style={styles.row}>` -> Quality cards.
    - Section 5 (AniList): Action button.
    - Section 6 (Storage): `<SpatialNavigationView direction="horizontal" style={styles.row}>` -> 2 buttons (Clear History, Clear Cache).
    - Section 7 (Updater): Action button.
- **The Defects**:
  1. `styles.manualTldInputRow` (lines 377-416) contains Backspace, Clear, and Apply buttons inside a plain `<View>` instead of `<SpatialNavigationView direction="horizontal">`.
  2. `styles.themeToggleCard` uses `flex: 1` inside a horizontal view without defined width/minWidth, which causes layout collapse in certain React Native scroll contexts (Requirement R4).

---

## 3. Remote Control D-Pad Event Processing & Subscriber Analysis

### 3.1 Event Pipeline Architecture

```
Android Hardware Remote / Emulator D-Pad
   │
   ▼
Android KeyEvent (ACTION_DOWN = 0, ACTION_UP = 1)
   │
   ▼
ReactAndroidHWInputDeviceHelper.java (react-native-tvos)
   │   - Should dispatch event?
   │     • ACTION_UP: always dispatched
   │     • ACTION_DOWN: dispatched only if longPressEventActive or enableKeyDownEvents
   │
   ▼
RCTDeviceEventEmitter.emit("onHWKeyEvent", { eventType, eventKeyAction, tag, target })
   │
   ├──▶ DeviceEventEmitter.addListener('onHWKeyEvent')  [src/app/_layout.tsx]
   │       │
   │       ▼ (Filters: drops eventKeyAction !== 1)
   │       ▼
   │    SpatialNavigation.configureRemoteControl subscriber callback
   │       │
   │       ▼
   │    LRUD.handleKeyEvent({ direction })
   │
   └──▶ PlayerScreen (src/screens/player/index.tsx)
           ├── DeviceEventEmitter.addListener('onHWKeyEvent')  [Line 519]
           └── useTVEventHandler(...)                          [Line 527]
                 └─▶ BOTH INVOKE handleRemoteKeyEvent (DOUBLE EXECUTION BUG!)
```

### 3.2 Root Cause Analysis: Skipped Buttons & Erratic Focus

#### 1. ACTION_DOWN vs ACTION_UP Drop Bug (`src/app/_layout.tsx`)
```ts
// Lines 51-66
if (Platform.OS !== 'web') {
  DeviceEventEmitter.addListener('onHWKeyEvent', (event: any) => {
    if (!event) return;
    // Android TV emits ACTION_UP (eventKeyAction === 1) or undefined
    if (event.eventKeyAction !== undefined && event.eventKeyAction !== 1) {
      return;
    }
    const dir = nativeKeyMapping[event.eventType];
    if (dir) {
      const activeSubscriber = subscribers[subscribers.length - 1];
      if (activeSubscriber) {
        activeSubscriber(dir);
      }
    }
  });
}
```
**Why this breaks TV navigation**:
- Standard Android TV navigation triggers immediately on `ACTION_DOWN` (0). Waiting for `ACTION_UP` (1) introduces key release latency.
- In `ReactAndroidHWInputDeviceHelper.java` (lines 148-185), long presses (holding a D-Pad arrow) generate `ACTION_DOWN` with `longPressEventActive = true` and `eventType = "longUp" | "longDown" | "longLeft" | "longRight"`.
- Because `event.eventKeyAction !== 1`, **all repeated navigation events while holding the D-Pad are discarded**.
- Furthermore, `nativeKeyMapping` lacks keys for `longUp`, `longDown`, `longLeft`, `longRight`, `longSelect`.

#### 2. Double Event Processing in Video Player (`src/screens/player/index.tsx`)
```tsx
// Lines 518-530
useEffect(() => {
  const sub = DeviceEventEmitter.addListener('onHWKeyEvent', handleRemoteKeyEvent);
  const backSub = BackHandler.addEventListener('hardwareBackPress', handleBackAction);
  return () => {
    sub.remove();
    backSub.remove();
  };
}, [handleRemoteKeyEvent, handleBackAction]);

useTVEventHandler((evt) => {
  handleRemoteKeyEvent(evt);
});
```
In `react-native-tvos`, `TVEventHandler.addListener` delegates directly to `NativeEventEmitter.addListener('onHWKeyEvent')`, which on Android forwards to `RCTDeviceEventEmitter.addListener('onHWKeyEvent')`.  
Therefore, **both subscriptions receive the identical event**, causing `handleRemoteKeyEvent` to run twice on every single keypress:
- `setPaused((p) => !p)` runs twice -> player immediately resumes when attempting to pause!
- `handleSeekDelta(10)` runs twice -> jumps 20 seconds instead of 10!

---

## 4. Default Focus (`autoFocus`) on Screen Transitions

### 4.1 Mechanism in `TVFocusable` & `react-tv-space-navigation`

In `src/components/tv-focusable.tsx`:
```tsx
  if (autoFocus) {
    return <DefaultFocus enable={true}>{content}</DefaultFocus>;
  }
  return content;
```

In `node_modules/react-tv-space-navigation/src/spatial-navigation/components/Node.tsx`:
```tsx
  useEffect(() => {
    if (shouldHaveDefaultFocus && isFocusable && !spatialNavigator.hasOneNodeFocused()) {
      spatialNavigator.handleOrQueueDefaultFocus(id);
    }
  }, [id, isFocusable, shouldHaveDefaultFocus, spatialNavigator]);
```

In `SpatialNavigator.ts`:
```ts
  public handleOrQueueDefaultFocus = (id: string) => {
    if (this.getCurrentFocusNode()) return;
    if (this.focusQueue) return;
    if (this.lrud.getNode(id)) {
      this.lrud.assignFocus(id);
      return;
    }
    this.focusQueue = id;
  };
```

### 4.2 Failure Scenarios:

1. **Screen Loading State (Empty Spatial Tree)**:  
   When navigating to `DetailScreen`, `isDetailLoading` is initially `true`. The screen renders `<TVScreen style={styles.centerContainer}>` with zero focusable elements. `SpatialNavigationRoot` registers only `root`. When data arrives and `DetailScreen` re-renders with `autoFocus` on `playButton`, if any key was pressed during loading or if another element registered earlier, `hasOneNodeFocused()` may evaluate incorrectly or focus can land on `backButton` instead of `playButton`.
2. **Empty Collection Screens**:  
   - `FavoritesScreen`: If `favorites.length === 0`, zero focusable elements are rendered.
   - `HistoryScreen`: If `history.length === 0`, zero focusable elements are rendered.
   - In both cases, focus is trapped in `TVSidebar` or lost entirely.
3. **Subtree Remounting**:  
   `if (autoFocus) return <DefaultFocus enable={true}>{content}</DefaultFocus>;` switches the JSX root element based on `autoFocus`. If `autoFocus` changes dynamically, the entire component subtree unmounts and remounts. Using `<DefaultFocus enable={autoFocus}>{content}</DefaultFocus>` maintains tree stability.

---

## 5. TV Focus Visual Feedback & AGENTS.md Compliance Audit

### 5.1 Standards Compliance Checklist

| AGENTS.md Requirement | Codebase Implementation | Compliance | Notes / Observations |
|---|---|---|---|
| **No Touch / Mouse assumptions** | Spatial navigation + D-Pad key handlers | **PASS** | Interface is completely keyboard/remote driven |
| **Clear focus feedback at 3m distance** | `scale: 1.05` spring + `theme.colors.focusRing` | **PASS** | Spring scale and high contrast border |
| **Pure OLED Black (#000000)** | `oledTheme.colors.background = '#000000'` | **PASS** | True black for OLED pixels off |
| **Pure White Theme (#FFFFFF)** | `lightTheme.colors.background = '#FFFFFF'` | **PASS** | Clean white background |
| **Focus ring contrast ratio** | Pure white (`#FFFFFF`) on OLED (`#000000`), Pure black (`#000000`) on Light (`#FFFFFF`) | **PASS** | 21:1 contrast ratio (exceeds WCAG AAA) |
| **OSD Auto-hide on TV** | 4-second timer in `PlayerScreen` | **PASS** | Auto-hides after inactivity and wakes on D-Pad |
| **Focus ring uniqueness** | Nested borders in `AnimeCard` and `episodeCard` | **WARN** | Double focus border bug detected |

### 5.2 Double Focus Ring Anti-Pattern
In `src/components/tv-focusable.tsx`:
```tsx
const styles = StyleSheet.create((theme) => ({
  container: {
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  focused: {
    borderColor: theme.colors.focusRing,
    backgroundColor: theme.colors.focusCard,
    ...
  },
}));
```
And inside `src/components/anime-card.tsx`:
```tsx
  innerContainer: {
    ...
    borderWidth: 2,
    borderColor: 'transparent',
  },
  innerContainerFocused: {
    borderColor: theme.colors.focusRing,
  },
```
Both outer `TVFocusable` and inner `AnimeCard` render a 2px `focusRing` border. This causes double borders, visual thickness variations, and border clipping.

---

## 6. Recommended Fix Strategy for R2

### Fix 1: Carousel Horizontal Layout (`src/screens/home/index.tsx`)
In `styles.carouselContent` and `styles.continueStrip`, add:
```ts
flexDirection: 'row',
```
This ensures cards are laid out side-by-side in rows, aligning visual layout with LRUD's horizontal spatial expectations.

### Fix 2: Deterministic Remote D-Pad Event Processing (`src/app/_layout.tsx`)
1. Extend `nativeKeyMapping` to include long-press and alternative key names:
   ```ts
   const nativeKeyMapping: Record<string, Directions> = {
     right: Directions.RIGHT,
     left: Directions.LEFT,
     up: Directions.UP,
     down: Directions.DOWN,
     select: Directions.ENTER,
     enter: Directions.ENTER,
     dpadRight: Directions.RIGHT,
     dpadLeft: Directions.LEFT,
     dpadUp: Directions.UP,
     dpadDown: Directions.DOWN,
     dpadCenter: Directions.ENTER,
     longUp: Directions.UP,
     longDown: Directions.DOWN,
     longLeft: Directions.LEFT,
     longRight: Directions.RIGHT,
     longSelect: Directions.ENTER,
   };
   ```
2. Handle `ACTION_DOWN` (0) and deduplicate against `ACTION_UP` (1) with a timestamp or action filter:
   - Accept `eventKeyAction === 0` (ACTION_DOWN) for immediate zero-latency directional movement.
   - For `eventKeyAction === 1` (ACTION_UP), ignore directional arrows to prevent double movement, or debounce repeated identical events within 80ms.
   - Accept long-press events (`event.eventType.startsWith('long')`) to ensure smooth continuous scrolling when holding arrows.

### Fix 3: Eliminate Duplicate Subscriber in Player (`src/screens/player/index.tsx`)
Remove `DeviceEventEmitter.addListener('onHWKeyEvent')` from lines 518-525, keeping only `useTVEventHandler` (or vice versa), and ensure BackHandler remains for back navigation.

### Fix 4: 2D Spatial Rows for Search Screen (`src/screens/search/index.tsx`)
Chunk `items` into rows of 4 or 5:
```tsx
const searchRows = useMemo(() => {
  const rows: AnimeItem[][] = [];
  for (let i = 0; i < items.length; i += 4) {
    rows.push(items.slice(i, i + 4));
  }
  return rows;
}, [items]);
```
Render each row wrapped in `<SpatialNavigationView direction="horizontal">`, exactly as done in `FavoritesScreen` and `DetailScreen`.

### Fix 5: Ensure Reachable Focusable Element on Empty Collection States
In `FavoritesScreen` and `HistoryScreen`, when empty, render a focusable CTA button (e.g. `<TVFocusable onSelect={() => router.replace('/')} style={styles.emptyButton}><Text>Esplora il Catalogo</Text></TVFocusable>`) so focus is never trapped in the sidebar.

### Fix 6: Resolve Double Focus Rings
Remove redundant `borderColor: theme.colors.focusRing` from inner containers of `AnimeCard`, `continueCardInner`, and `episodeCardInner`, letting `TVFocusable` handle the 2px focus ring uniformly.

---
*End of Analysis Report.*
