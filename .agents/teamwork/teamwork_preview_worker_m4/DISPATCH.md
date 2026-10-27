## 2026-10-23T10:37:18Z
You are Worker M4 for KuroTV's Project Overhaul.
Your working directory: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_m4
Original user request: /home/g4s/VSCode/KuroTV/.agents/teamwork/ORIGINAL_REQUEST.md
Project specification: /home/g4s/VSCode/KuroTV/PROJECT.md
Project rules: /home/g4s/VSCode/KuroTV/AGENTS.md
Explorer findings: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_survey_3/handoff.md
Project root: /home/g4s/VSCode/KuroTV

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

EXCLUSIVE FILE OWNERSHIP:
- `src/services/scraper/animeworld-scraper.ts`
- `src/services/scraper/parsers/detail.parser.ts`
- `src/services/queries/anime-queries.ts`
- `src/screens/detail/index.tsx`

OBJECTIVE & IMPLEMENTATION TASKS:
Fulfill Requirement R3 (Anime Detail Screen Data Loading & Episode Grid):
1. In `src/services/scraper/animeworld-scraper.ts`:
   - In `getAnimeDetail`, do NOT swallow errors with `return null`. Throw the error so React Query catches the failure, triggers configured retries, and avoids caching `null` as resolved data for 30 minutes.
2. In `src/services/scraper/parsers/detail.parser.ts`:
   - Preserve URL slug as primary ID: `const animeId = slugFromUrl || animeIdAttr || title;` so saving to Favorites and navigating back does not request a 404 `/play/<numeric-id>`.
3. In `src/services/queries/anime-queries.ts`:
   - Ensure query options handle errors cleanly and support retry.
4. In `src/screens/detail/index.tsx`:
   - Ensure error state container retry button works reliably.
   - Handle empty episodes gracefully if activeEpisodes is empty.
   - Ensure 2D D-Pad navigation across batch selector and episode cards works cleanly, launching playback on selection.

VERIFICATION:
Run and verify:
- `npm run typecheck`
- `npm run lint`
- `npm test`
All must pass with 0 errors.

Write your report to `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_m4/handoff.md` and message the orchestrator.
