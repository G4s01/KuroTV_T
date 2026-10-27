# Dispatch for Worker Remediation 3

## 2026-10-23T12:02:18Z
You are Remediation Worker 3 (`teamwork_preview_worker_remediation_3`).
Your working directory: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_remediation_3
Project root: /home/g4s/VSCode/KuroTV
Parent Orchestrator ID: 3f4246ac-9f98-4e3b-87ee-c88475fbd55c

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Core documents to read before starting:
- /home/g4s/VSCode/KuroTV/.agents/teamwork/ORIGINAL_REQUEST.md
- /home/g4s/VSCode/KuroTV/AGENTS.md
- Blueprint 1 Handoff: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_remediation_1/handoff.md
- Blueprint 1 Analysis: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_remediation_1/analysis.md

WRITE OWNERSHIP — You have EXCLUSIVE write access to these 5 test files:
1. `tests/spatial-navigation.test.ts`
2. `tests/e2e-requirements/tier1-features.test.ts`
3. `tests/e2e-requirements/tier2-boundaries.test.ts`
4. `tests/e2e-requirements/tier3-interactions.test.ts`
5. `tests/e2e-requirements/tier4-scenarios.test.ts`
DO NOT edit source code files under `src/`.

TASK INSTRUCTIONS:
Overhaul all facade, self-certifying, and disconnected tests in your owned test files to establish authentic, regression-proof tests:
1. `tests/spatial-navigation.test.ts`:
   - Remove `class SpatialEventDispatcher`, local `Directions`, local `nativeKeyMapping`, and local `chunkArray`.
   - Use `fs.readFileSync` on `src/app/_layout.tsx` to verify:
     - `nativeKeyMapping` maps standard, dpad, and long-press repeat keys to `Directions`.
     - `DeviceEventEmitter.addListener('onHWKeyEvent')` handles `action === 0` immediately and deduplicates `action === 1` with selective `activeDownKeys.delete(eventType)` (no `.clear()`).
     - `SpatialNavigation.configureRemoteControl` registers subscriber callback.
   - Inspect `src/screens/search/index.tsx` via `fs.readFileSync` to verify `chunkSize = 4` and nested vertical/horizontal `SpatialNavigationView` structure.
   - Import and test genuine `chunkEpisodes` from `src/screens/detail/helpers.ts`.

2. `tests/e2e-requirements/tier1-features.test.ts`:
   - Replace in-memory dummy objects (`carouselContract`, `carouselLayoutContract`, `cardSpacing`) with `fs.readFileSync('src/screens/home/index.tsx')` and `fs.readFileSync('src/components/anime-card.tsx')`.
   - Replace local `navigationTree`, `nativeKeyMapping`, `longKeyMapping`, `shouldProcessKeyEvent`, `listeners` with `fs.readFileSync` inspections of `src/components/tv-screen.tsx`, `src/components/tv-sidebar.tsx`, `src/app/_layout.tsx`, and `src/screens/player/index.tsx`.
   - Replace dummy `fetchAnimeDetailWithThrow` with call to genuine `AnimeWorldScraper.getAnimeDetail('')`.
   - Replace dummy slice/sort with calls to genuine `chunkEpisodes` and `getPreferredServerId` from `src/screens/detail/helpers.ts`.
   - Replace local `settingsRowStyle` with `fs.readFileSync('src/screens/settings/index.tsx')`.
   - Replace local `sidebarBrandGeometry` with `fs.readFileSync('src/components/tv-sidebar.tsx')`.

3. `tests/e2e-requirements/tier2-boundaries.test.ts`:
   - Replace empty/single/500 item dummy slices with `fs.readFileSync('src/screens/home/index.tsx')` verifying `{homeData.all?.length > 0 && <CarouselRow` guards and `items.slice(0, 25)`.
   - Replace `maxDisplayLines = 2` with `fs.readFileSync('src/components/anime-card.tsx')` verifying `numberOfLines={2}`.
   - Replace `emptyFavoritesState` with `fs.readFileSync` of `src/screens/favorites/index.tsx` and `src/screens/history/index.tsx`, verifying `autoFocus`, `router.push('/')`, and `"Esplora Catalogo"`.
   - Replace `dispatchKey`, `getNextPosition`, `moveVertical` with `fs.readFileSync` checks of `_layout.tsx`, `search/index.tsx`, and `tv-screen.tsx`.
   - Replace `resilientFetch` with execution of genuine `animeDetailQueryOptions` from `src/services/queries/anime-queries.ts`.
   - Replace local `SIDEBAR_COLLAPSED_WIDTH` with `fs.readFileSync('src/components/tv-sidebar.tsx')`.

4. `tests/e2e-requirements/tier3-interactions.test.ts`:
   - Update line 179 from `destination: '/(tabs)'` to `destination: '/'` and inspect `src/screens/favorites/index.tsx`.
   - Replace local `carouselLayout` object with `fs.readFileSync('src/screens/home/index.tsx')`.

5. `tests/e2e-requirements/tier4-scenarios.test.ts`:
   - In Scenario 1, replace dummy `handleDpad` with `fs.readFileSync` verification of horizontal spatial hierarchy in `src/components/tv-screen.tsx` and `src/screens/home/index.tsx`.
   - In Scenario 3, replace dummy `executeQuery` and `errorViewState` with execution of genuine `animeDetailQueryOptions` and `fs.readFileSync('src/screens/detail/index.tsx')` verifying error state retry button.
   - In Scenario 5, replace dummy `emptyState` and `'/(tabs)'` assertion with `fs.readFileSync` of `favorites/index.tsx`, `history/index.tsx`, and `_layout.tsx` asserting genuine destination `'/'`.

VERIFICATION COMMANDS:
1. Run adversarial invalidation checks (Blueprint 1 §5):
   - Temporarily edit `src/screens/home/index.tsx` to set `flexDirection: 'column'` in `styles.carouselContent`. Run `npm test`. The test suite MUST fail with a descriptive error. Revert change immediately.
   - Temporarily edit `src/screens/settings/index.tsx` to remove `width: '100%'` from `styles.row`. Run `npm test`. The test suite MUST fail with a descriptive error. Revert change immediately.
   - Temporarily edit `src/screens/favorites/index.tsx` to route to `'/(tabs)'`. Run `npm test`. The test suite MUST fail with a descriptive error. Revert change immediately.
2. Standard quality gates:
   `npm run typecheck`
   `npm run lint`
   `npm test`

DELIVERABLE:
Write your complete report to `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_remediation_3/handoff.md`.
Then send a completion message back to Parent Orchestrator (ID: 3f4246ac-9f98-4e3b-87ee-c88475fbd55c).
