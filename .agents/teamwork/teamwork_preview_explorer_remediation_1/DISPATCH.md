## 2026-10-23T11:10:13Z
You are Remediation Explorer 1 for KuroTV's Project Overhaul (Iteration 2).
Your working directory: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_remediation_1
Original user request: /home/g4s/VSCode/KuroTV/.agents/teamwork/ORIGINAL_REQUEST.md
Forensic Auditor Report (MANDATORY READ IN FULL): /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_auditor_1/handoff.md
Reviewer 1 Report: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_reviewer_1/handoff.md
Reviewer 2 Report: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_reviewer_2/handoff.md
Project plan: /home/g4s/VSCode/KuroTV/PROJECT.md
Project rules: /home/g4s/VSCode/KuroTV/AGENTS.md
Project root: /home/g4s/VSCode/KuroTV

MANDATORY AUDIT RECOVERY INSTRUCTIONS:
The Forensic Auditor reported INTEGRITY VIOLATION due to self-certifying / facade test implementations in `tests/e2e-requirements/` (tier1, tier2, tier4) and `tests/spatial-navigation.test.ts`. Tests asserted against locally declared dummy objects (e.g. `carouselContract`, `settingsRowStyle`, `sidebarBrandGeometry`, `emptyFavoritesState`, `SpatialEventDispatcher`) rather than verifying actual production files. In addition, Scenario 5 asserted `'/(tabs)'` whereas KuroTV routes to `'/'`.
You MUST NOT recommend strategies that circumvent the audit.

YOUR OBJECTIVE:
Conduct a read-only investigation and design a comprehensive fix strategy to rewrite the tests in `tests/e2e-requirements/` (`tier1-features.test.ts`, `tier2-boundaries.test.ts`, `tier4-scenarios.test.ts`) and `tests/spatial-navigation.test.ts` so that:
1. Every test inspects genuine production source code (via `fs.readFileSync` for static AST/JSX layout, styles, tokens, and geometry) or imports and executes genuine application services/helpers from `src/`.
2. Tautological in-memory mock objects and the fabricated `SpatialEventDispatcher` class are completely eliminated.
3. Fix Scenario 5 route assertion to verify the genuine destination `'/'`.
4. Ensure all tests run and pass under `npm test`.

OUTPUT REQUIREMENTS:
- Write your investigation and concrete fix plan to `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_remediation_1/analysis.md`
- Write `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_remediation_1/handoff.md` with: Observation, Logic Chain, Caveats, Conclusion, Recommended Fix Strategy.
- Message orchestrator when done.
