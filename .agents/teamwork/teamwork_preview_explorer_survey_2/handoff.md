# Handoff Report: Survey Explorer 2 (R2 Investigation)

**Agent:** Survey Explorer 2  
**Target:** Orchestrator & Implementer Agents  
**Date:** 2026-10-23  
**Artifact Location:** `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_survey_2/handoff.md`  
**Reference Report:** `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_survey_2/analysis.md`  

---

## 1. Observation

1. **Missing `flexDirection: 'row'` on Carousels**:
   - `src/screens/home/index.tsx`, lines 738-740:
     ```ts
     carouselContent: {
       paddingRight: theme.spacing.screenHorizontal,
     },
     ```
   - `src/screens/home/index.tsx`, lines 741-744:
     ```ts
     continueStrip: {
       paddingRight: theme.spacing.screenHorizontal,
       gap: theme.spacing.md,
     },
     ```
   - In contrast, `sliderStrip` (`src/screens/home/index.tsx`, line 690) includes `flexDirection: 'row'`.
   - `node_modules/react-tv-space-navigation/src/spatial-navigation/components/ScrollView/CustomScrollView/CustomScrollView.tsx`, line 85 renders:
     ```tsx
     <Animated.View
       onLayout={onContentContainerLayout}
       style={[contentContainerStyle, animationStyle]}
       ref={updateRef}
     >
       {children}
     </Animated.View>
     ```
     `Animated.View` defaults to `flexDirection: 'column'`.

2. **D-Pad Hardware Key Event Filtering**:
   - `src/app/_layout.tsx`, lines 51-66:
     ```ts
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
   - In `nativeKeyMapping` (`src/app/_layout.tsx`, lines 26-38), keys `longUp`, `longDown`, `longLeft`, `longRight`, and `longSelect` are absent.
   - In `node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/modules/core/ReactAndroidHWInputDeviceHelper.java`, line 163-170, long presses are emitted with `eventKeyAction = KeyEvent.ACTION_DOWN` (0) and `eventType` from `KEY_EVENTS_LONG_PRESS_ACTIONS`. Line 55 in `_layout.tsx` discards all of them.

3. **Double Remote Control Subscriber in Video Player**:
   - `src/screens/player/index.tsx`, lines 518-530:
     ```tsx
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
   - Both listeners subscribe to the same underlying Android `onHWKeyEvent` emission from `RCTDeviceEventEmitter`, invoking `handleRemoteKeyEvent` twice for every keypress.

4. **Focus Traps in Empty Collection States**:
   - `src/screens/favorites/index.tsx`, lines 50-59:
     ```tsx
     {favorites.length === 0 ? (
       <View style={styles.emptyContainer}>
         <Heart size={64} color="#333333" weight="duotone" />
         <Text style={styles.emptyTitle}>Nessun anime nei preferiti</Text>
         <Text style={styles.emptySubtitle}>...</Text>
       </View>
     ) : (
     ```
   - `src/screens/history/index.tsx`, lines 43-52: renders only static Text and Icon when `history.length === 0`.
   - Zero focusable elements exist in `contentWithSidebar`. Once focus enters `TVSidebar`, pressing RIGHT fails to exit the sidebar because LRUD has no target node to focus.

5. **Search Results 1D Flat Hierarchy**:
   - `src/screens/search/index.tsx`, lines 298-310:
     ```tsx
     {items.length > 0 && (
       <View style={styles.resultsGrid}>
         {items.map((item) => (
           <AnimeCard
             key={item.id}
             item={item}
             onSelect={handleSelectAnime}
             width={180}
             height={270}
           />
         ))}
       </View>
     )}
     ```
     `resultsGrid` is a plain `View` inside `resultsColumn` (`direction="vertical"`). It lacks row chunking with `SpatialNavigationView direction="horizontal"`.

6. **Nested Double Focus Rings**:
   - `src/components/tv-focusable.tsx`, lines 107-115:
     ```tsx
     focused: {
       borderColor: theme.colors.focusRing,
       backgroundColor: theme.colors.focusCard,
       ...
     }
     ```
   - `src/components/anime-card.tsx`, lines 127-129:
     ```tsx
     innerContainerFocused: {
       borderColor: theme.colors.focusRing,
     }
     ```
     Both outer `TVFocusable` and inner `AnimeCard` render 2px solid focus rings.

---

## 2. Logic Chain

1. **From Observation 1**: In `HomeScreen`, `CustomScrollView` renders an inner `Animated.View` wrapping all cards. Since React Native default layout direction is `flexDirection: 'column'`, omitting `flexDirection: 'row'` on `styles.carouselContent` forces cards to stack vertically. Because the parent spatial node is configured as `direction="horizontal"`, LRUD attempts horizontal spatial traversal across items that are physically laid out vertically. This creates severe spatial coordinate mismatch, causing skipped cards and erratic focus jumps between rows.
2. **From Observation 2**: In `_layout.tsx`, line 55 strictly filters for `eventKeyAction === 1` (`ACTION_UP`). When holding down a D-Pad key on Android TV, `ReactAndroidHWInputDeviceHelper` emits long-press key repeats as `ACTION_DOWN` (0). Because `_layout.tsx` discards all `ACTION_DOWN` events, holding down a directional arrow produces zero navigation events. In addition, awaiting `ACTION_UP` introduces key release latency on every single tap.
3. **From Observation 3**: In `PlayerScreen`, both `DeviceEventEmitter.addListener('onHWKeyEvent')` and `useTVEventHandler` are active simultaneously. Because `useTVEventHandler` on Android delegates to `NativeEventEmitter` which forwards from `RCTDeviceEventEmitter`, every remote key press fires `handleRemoteKeyEvent` twice. Consequently, pressing select toggles pause and immediately unpauses, while pressing Left or Right seeks by 20 seconds instead of 10 seconds.
4. **From Observation 4**: In `FavoritesScreen` and `HistoryScreen`, when the collection is empty, zero focusable elements are rendered in `contentWithSidebar`. In `TVScreen`, `layoutWrapper` is `direction="horizontal"`. When focus is in `TVSidebar` and the user presses RIGHT, LRUD queries `contentWithSidebar` for focusable candidates. Finding none, LRUD does nothing. Focus is permanently trapped in the sidebar.
5. **From Observation 5**: In `SearchScreen`, search result cards are rendered in a CSS flex-wrap container without horizontal `SpatialNavigationView` rows. LRUD registers them all as direct children of the vertical `resultsColumn`. Moving Left/Right across result cards fails or acts as vertical stepping.
6. **From Observation 6**: Concentric focus borders on both `TVFocusable` and child `innerContainer` components cause double focus rings, clipping, and visual jitter on 1080p/4K TV displays.

---

## 3. Caveats

1. **Native TV Remote Hardware Variations**: Different Android TV OEM remotes (e.g. Shield TV, Fire TV, Chromecast with Google TV) emit varying combinations of `eventType` strings (e.g. `dpadCenter` vs `select` vs `enter`). The key mapping in `_layout.tsx` should remain tolerant of all variants.
2. **Hardware Back Press**: `BackHandler.addEventListener('hardwareBackPress')` operates independently of `onHWKeyEvent`. In video playback, handling both `back` event type and `hardwareBackPress` must ensure single-invocation dismissals.

---

## 4. Conclusion

The spatial navigation and D-Pad issues in KuroTV (R2) stem from four specific bugs:
1. Missing `flexDirection: 'row'` on category carousels causing spatial coordinate mismatch between visual layout (column) and LRUD logic (row).
2. Dropping `ACTION_DOWN` events in `src/app/_layout.tsx` while missing long-press key mappings, breaking continuous scroll and causing key release latency.
3. Dual registration of `onHWKeyEvent` in `PlayerScreen` resulting in double event triggers.
4. Absence of focusable empty-state elements trapping focus in the sidebar, and missing 2D row grouping in search results.

Addressing these four areas will establish a deterministic, fluid, and robust 2D Leanback TV navigation experience.

---

## 5. Recommended Fix Strategy for R2

1. **Fix Carousel Row Direction (`src/screens/home/index.tsx`)**:
   Add `flexDirection: 'row'` to `styles.carouselContent` and `styles.continueStrip`.
2. **Update Hardware Key Subscriber (`src/app/_layout.tsx`)**:
   - Add `longUp`, `longDown`, `longLeft`, `longRight`, `longSelect` to `nativeKeyMapping`.
   - Process `ACTION_DOWN` (0) for instant navigation, and deduplicate against `ACTION_UP` (1) so each button stroke moves focus once with zero latency.
3. **Deduplicate Player Subscribers (`src/screens/player/index.tsx`)**:
   Remove the redundant `DeviceEventEmitter.addListener('onHWKeyEvent')`, keeping `useTVEventHandler` (or vice-versa).
4. **Implement 2D Row Chunking for Search Results (`src/screens/search/index.tsx`)**:
   Chunk `items` into rows of 4 or 5 and render each row inside `<SpatialNavigationView direction="horizontal">`.
5. **Add Focusable CTA in Empty States (`favorites/index.tsx`, `history/index.tsx`)**:
   Render an actionable `<TVFocusable>` button (e.g. "Esplora Catalogo") so focus never gets trapped when a list is empty.
6. **Harmonize Focus Ring Borders**:
   Remove redundant `borderColor: theme.colors.focusRing` from inner containers of `AnimeCard` and `episodeCard`, keeping `TVFocusable` as the single source of truth for the focus ring.

---

## 6. Verification Method

Independent verification commands:
```bash
# 1. Typecheck
npm run typecheck

# 2. Linter
npm run lint

# 3. Unit Tests
npm test
```

Verification inspection:
1. Verify `styles.carouselContent` in `src/screens/home/index.tsx` contains `flexDirection: 'row'`.
2. Verify `_layout.tsx` maps `longUp`, `longDown`, `longLeft`, `longRight`, `longSelect` and correctly processes `ACTION_DOWN`.
3. Verify `src/screens/player/index.tsx` does not duplicate `onHWKeyEvent` subscriptions.
4. Verify `src/screens/search/index.tsx` chunks cards into horizontal `SpatialNavigationView` rows.
5. Invalidate if: any D-Pad button press triggers twice, long-pressing an arrow fails to scroll, or moving into the sidebar gets trapped on empty screens.
