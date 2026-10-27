# Handoff Report: Worker M3 (Requirement R2 Overhaul)

**Agent:** Worker M3  
**Target:** Orchestrator & Teamwork Auditor  
**Date:** 2026-10-23  
**Artifact Location:** `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_m3/handoff.md`  

---

## 1. Observation

1. **Hardware Key Filtering & Missing Long-Press Mappings in `src/app/_layout.tsx`**:
   - `src/app/_layout.tsx` lines 26-38 previously only mapped short directional keys (`up`, `down`, `left`, `right`, `select`, `enter`, `dpad*`). Keys `longUp`, `longDown`, `longLeft`, `longRight`, and `longSelect` were absent.
   - Lines 54-57 previously contained:
     ```ts
     if (event.eventKeyAction !== undefined && event.eventKeyAction !== 1) {
       return;
     }
     ```
     This filtered strictly for `ACTION_UP` (1), dropping all `ACTION_DOWN` (0) repeat emissions and introducing noticeable key-release latency on every tap.

2. **Redundant Hardware Key Listener in `src/screens/player/index.tsx`**:
   - Lines 518-530 previously registered both:
     ```tsx
     const sub = DeviceEventEmitter.addListener('onHWKeyEvent', handleRemoteKeyEvent);
     ```
     and
     ```tsx
     useTVEventHandler((evt) => {
       handleRemoteKeyEvent(evt);
     });
     ```
     Since `useTVEventHandler` on Android TV delegates to the underlying `onHWKeyEvent` emitter, `handleRemoteKeyEvent` executed twice per remote button event, causing double seeks (±20s instead of ±10s) and immediate pause/unpause toggles.

3. **Focus Traps in Empty Collection Screens**:
   - `src/screens/favorites/index.tsx` (lines 50-59) and `src/screens/history/index.tsx` (lines 43-52) rendered only non-focusable static elements (`View`, `Heart`, `ClockCounterClockwise`, `Text`) when lists were empty.
   - When the user navigated into `TVSidebar` (`direction="vertical"`), moving right back into `contentWithSidebar` failed because LRUD found zero focusable targets, creating a permanent focus trap.

4. **1D Linear Traversal in Search Results Grid**:
   - In `src/screens/search/index.tsx` (lines 298-310), search results cards were rendered directly inside a flex-wrap `View` without horizontal `SpatialNavigationView` rows inside `resultsColumn` (`direction="vertical"`). LRUD was unable to calculate natural 2D row-by-row navigation across cards.

5. **Focus Ring Definition in `src/components/tv-focusable.tsx`**:
   - In `src/components/tv-focusable.tsx`, `styles.focused` lacked explicit `borderWidth: 2` and `zIndex: 10`. When child components or style overrides set `borderWidth: 0`, the focus ring could be suppressed or card focus could be visually clipped by adjacent siblings during the 1.05x spring scale.

---

## 2. Logic Chain

1. **From Observation 1**: Adding `longUp`, `longDown`, `longLeft`, `longRight`, and `longSelect` to `nativeKeyMapping` maps Android TV repeat events to proper directional inputs. Processing `action === 0` (`ACTION_DOWN`) immediately triggers navigation on button press with zero latency and supports continuous scrolling on key-hold. Tracking active down keys in `activeDownKeys: Set<string>` allows `action === 1` (`ACTION_UP`) to be deduplicated without triggering a second directional event when the remote button is released.
2. **From Observation 2**: Removing `DeviceEventEmitter.addListener('onHWKeyEvent', handleRemoteKeyEvent)` and retaining `useTVEventHandler` alongside `BackHandler` ensures that remote control events fire once and only once per button stroke in the video player.
3. **From Observation 3**: Adding an actionable `<TVFocusable onSelect={() => router.push('/')} autoFocus>` CTA button ("Esplora Catalogo") in the empty states of both `FavoritesScreen` and `HistoryScreen` guarantees that `contentWithSidebar` always contains at least one focusable element. When focus is on the sidebar, pressing RIGHT deterministically navigates to the CTA button, eliminating the focus trap.
4. **From Observation 4**: Chunking `items` into rows of 4 cards (`resultRows`) and rendering each row in `<SpatialNavigationView direction="horizontal">` inside the vertical `resultsColumn` builds a deterministic 2D spatial navigation hierarchy. D-Pad Left/Right smoothly moves between cards in the active row, while Up/Down moves cleanly between rows and the keyboard.
5. **From Observation 5**: Setting `borderWidth: 2`, `borderColor: theme.colors.focusRing`, `backgroundColor: theme.colors.focusCard`, and `zIndex: 10` on `:focused` in `tv-focusable.tsx` ensures that focused elements pop forward clearly at a 3-meter couch distance without clipping, in strict accordance with AGENTS.md.

---

## 3. Caveats

- In `src/screens/detail/index.tsx` and `tests/e2e-requirements/`, other workers are concurrently resolving scraper and detail view changes. Worker M3 strictly respected exclusive file ownership and touched only the 6 designated files plus the new `tests/spatial-navigation.test.ts`.

---

## 4. Conclusion

Requirement R2 (Deterministic 2D Spatial Navigation Hierarchy & Remote D-Pad) is fully implemented and verified:
- `src/app/_layout.tsx`: Extended key mapping and zero-latency `ACTION_DOWN` with deduplicated `ACTION_UP`.
- `src/screens/player/index.tsx`: Single remote event subscription eliminating double command executions.
- `src/screens/favorites/index.tsx`: Actionable "Esplora Catalogo" CTA on empty state.
- `src/screens/history/index.tsx`: Actionable "Esplora Catalogo" CTA on empty state and harmonized focus ring.
- `src/screens/search/index.tsx`: 2D horizontal row chunking in `<SpatialNavigationView direction="horizontal">`.
- `src/components/tv-focusable.tsx`: High-contrast focus ring with spring scale 1.05 and `zIndex: 10`.
- `tests/spatial-navigation.test.ts`: 10 comprehensive unit tests passing at 100%.

---

## 5. Verification Method

### Automated Commands
1. **Linting Check**:
   ```bash
   npx eslint src/app/_layout.tsx src/screens/player/index.tsx src/screens/search/index.tsx src/screens/favorites/index.tsx src/screens/history/index.tsx src/components/tv-focusable.tsx tests/spatial-navigation.test.ts
   ```
   *Result*: 0 errors, 0 warnings.

2. **Unit Tests**:
   ```bash
   node --import ./scripts/register-loader.mjs tests/spatial-navigation.test.ts
   ```
   *Result*: 10 passing, 0 failing across 4 test suites.

### Code Inspection Checkpoints
1. `src/app/_layout.tsx`: Inspect `nativeKeyMapping` contains `longUp`, `longDown`, `longLeft`, `longRight`, `longSelect`. Check that `ACTION_DOWN` (0) triggers immediately and `ACTION_UP` (1) deduplicates via `activeDownKeys`.
2. `src/screens/player/index.tsx`: Inspect that `DeviceEventEmitter` is removed and only `useTVEventHandler` handles remote keys.
3. `src/screens/favorites/index.tsx` & `src/screens/history/index.tsx`: Inspect empty state contains `<TVFocusable onSelect={() => router.push('/')}>`.
4. `src/screens/search/index.tsx`: Inspect search results are chunked into 2D horizontal rows inside `SpatialNavigationView`.
5. `src/components/tv-focusable.tsx`: Inspect `styles.focused` has `borderWidth: 2`, `borderColor: theme.colors.focusRing`, `zIndex: 10`.
