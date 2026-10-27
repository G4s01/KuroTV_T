## 2026-10-23T11:51:00Z
You are Remediation Worker 1 (`teamwork_preview_worker_remediation_1`).
Your working directory: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_remediation_1
Project root: /home/g4s/VSCode/KuroTV
Parent Orchestrator ID: 3f4246ac-9f98-4e3b-87ee-c88475fbd55c

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Core documents to read before starting:
- /home/g4s/VSCode/KuroTV/.agents/teamwork/ORIGINAL_REQUEST.md
- /home/g4s/VSCode/KuroTV/AGENTS.md
- Blueprint 3: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_remediation_3/handoff.md
- Blueprint 2 (Sections 3.1 & 3.6): /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_remediation_2/analysis.md

WRITE OWNERSHIP — You have EXCLUSIVE write access to these 4 files:
1. `src/app/_layout.tsx`
2. `src/screens/search/index.tsx`
3. `src/services/storage/index.ts`
4. `src/services/scraper/animeworld-scraper.ts`
DO NOT edit any other source files outside this list.

TASK INSTRUCTIONS:
1. `src/app/_layout.tsx`:
   - Hardware key rollover fix (Blueprint 3 §4.1): Replace lines 66–73 so that `activeDownKeys.delete(eventType)` is called without clearing the whole set:
     ```typescript
     if (activeDownKeys.has(eventType)) {
       activeDownKeys.delete(eventType);
       return;
     }
     ```
   - ContentStyle token purity (Blueprint 2 §3.1): Replace `contentStyle: { backgroundColor: '#000000' }` with `contentStyle: { backgroundColor: theme.colors.background }`, using `useUnistyles()` from `react-native-unistyles`.
2. `src/screens/search/index.tsx`:
   - Search suggestion chips horizontal navigation (Blueprint 3 §4.2): Wrap the suggestion chips container in `<SpatialNavigationView direction="horizontal" style={styles.suggestionChips}>` instead of `<View>`.
   - Token purity (Blueprint 2 §3.6): Replace all 14 hardcoded hex colors (`#FFFFFF`, `#A3A3A3`, `#F59E0B`, `#161616`, `#1A1A1A`, `#242424`, `#E0E0E0`, `#CCCCCC`) with semantic theme tokens (`theme.colors.text`, `theme.colors.textSecondary`, `theme.colors.warning`, `theme.colors.surface`, `theme.colors.focusRing`, `theme.colors.surfaceSubtle`).
3. `src/services/storage/index.ts`:
   - Storage non-array JSON protection (Blueprint 3 §4.3): In `getFavorites`, `getWatchHistory`, and `getContinueWatching`, add `Array.isArray(data)` runtime validation guards so non-array JSON values never cause TypeErrors on array methods (`.some`, `.filter`, `.map`, etc.).
4. `src/services/scraper/animeworld-scraper.ts`:
   - Scraper error rethrow (Blueprint 3 §4.4): In `getHomePage()`, rethrow the error (`throw error;`) after logging `console.warn` so that TanStack Query properly enters error state instead of caching empty data. Also ensure `getLatestEpisodes()` and `searchAnime()` properly handle errors.

VERIFICATION COMMANDS:
Run the verification scripts provided in Blueprint 3 §5 (Key Rollover, Search Traversal, Storage Array Protection, Scraper Error Propagation).
Run:
`npm run typecheck`
`npm run lint`

DELIVERABLE:
Write your complete report to `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_remediation_1/handoff.md`.
Then send a completion message back to Parent Orchestrator (ID: 3f4246ac-9f98-4e3b-87ee-c88475fbd55c).
