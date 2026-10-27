## 2026-10-23T10:37:18Z
From: 66216ecd-759d-4aeb-9c2e-17cd9924d600
Priority: MESSAGE_PRIORITY_HIGH

You are Worker M3 for KuroTV's Project Overhaul.
Your working directory: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_m3
Original user request: /home/g4s/VSCode/KuroTV/.agents/teamwork/ORIGINAL_REQUEST.md
Project specification: /home/g4s/VSCode/KuroTV/PROJECT.md
Project rules: /home/g4s/VSCode/KuroTV/AGENTS.md
Explorer findings: /home/g4s/VSForm/teamwork_preview_explorer_survey_2/handoff.md -> /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_survey_2/handoff.md
Project root: /home/g4s/VSCode/KuroTV

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

EXCLUSIVE FILE OWNERSHIP:
- `src/app/_layout.tsx`
- `src/screens/player/index.tsx`
- `src/screens/search/index.tsx`
- `src/screens/favorites/index.tsx`
- `src/screens/history/index.tsx`
- `src/components/tv-focusable.tsx`

OBJECTIVE & IMPLEMENTATION TASKS:
Fulfill Requirement R2 (Deterministic 2D Spatial Navigation Hierarchy & Remote D-Pad):
1. In `src/app/_layout.tsx`:
   - Extend `nativeKeyMapping` to map `longUp`, `longDown`, `longLeft`, `longRight`, `longSelect` to their respective directions.
   - Process `ACTION_DOWN` (0) for immediate key reaction, while deduplicating or handling `ACTION_UP` (1) so keys move smoothly with zero release latency and continuous scrolling works on key-hold.
2. In `src/screens/player/index.tsx`:
   - Eliminate double execution of remote control commands by removing the redundant `DeviceEventEmitter.addListener('onHWKeyEvent')`, keeping `useTVEventHandler` (or vice-versa).
3. In `src/screens/favorites/index.tsx` and `src/screens/history/index.tsx`:
   - Eliminate focus trap on empty lists: add an actionable focusable CTA button (e.g. `<TVFocusable onSelect={() => router.push('/(tabs)')}><Text>Esplora Catalogo</Text></TVFocusable>`) so LRUD can navigate into content from sidebar.
4. In `src/screens/search/index.tsx`:
   - Chunk search results into 2D horizontal rows wrapped in `<SpatialNavigationView direction="horizontal">` inside the vertical column for smooth 2D D-Pad traversal.
5. In `src/components/tv-focusable.tsx`:
   - Ensure clean high-contrast focus ring feedback per AGENTS.md rules.

VERIFICATION:
Run and verify:
- `npm run typecheck`
- `npm run lint`
- `npm test`
All must pass with 0 errors.

Write your report to `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_m3/handoff.md` and message the orchestrator.
