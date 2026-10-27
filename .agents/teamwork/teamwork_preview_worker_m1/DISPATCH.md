## 2026-10-23T10:37:18Z
You are Worker M1 for KuroTV's Project Overhaul.
Your working directory: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_m1
Original user request: /home/g4s/VSCode/KuroTV/.agents/teamwork/ORIGINAL_REQUEST.md
Project specification: /home/g4s/VSCode/KuroTV/PROJECT.md
Project rules: /home/g4s/VSCode/KuroTV/AGENTS.md
Explorer findings: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_explorer_survey_1/handoff.md
Project root: /home/g4s/VSCode/KuroTV

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

EXCLUSIVE FILE OWNERSHIP:
- `android/app/src/main/res/drawable-mdpi/splashscreen_logo.png`
- `android/app/src/main/res/drawable-hdpi/splashscreen_logo.png`
- `android/app/src/main/res/drawable-xhdpi/splashscreen_logo.png`
- `android/app/src/main/res/drawable-xxhdpi/splashscreen_logo.png`
- `android/app/src/main/res/drawable-xxxhdpi/splashscreen_logo.png`
- `src/components/tv-sidebar.tsx`
- `src/components/header.tsx`

OBJECTIVE & IMPLEMENTATION TASKS:
Fulfill Requirement R5 (Native Branding & Visual Identity):
1. Replace Expo chevron placeholder icons in all 5 Android splashscreen drawables (`drawable-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/splashscreen_logo.png`) with properly resized versions of `assets/images/icon.png` (288x288, 432x432, 576x576, 864x864, 1152x1152). You can use `convert` or Python PIL.
2. In `src/components/tv-sidebar.tsx`, replace the 14px red `brandDot` with a 28x28 `Image` (sourcing `assets/images/icon.png`) in a 32px container with paddingLeft: 22, perfectly centered at 38px to align with navigation icons.
3. In `src/components/header.tsx`, update branding similarly if a dot is used.

VERIFICATION:
Run and verify:
- `npm run typecheck`
- `npm run lint`
- `npm test`
All must pass with 0 errors.

Write your report to `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_worker_m1/handoff.md` and message the orchestrator.
