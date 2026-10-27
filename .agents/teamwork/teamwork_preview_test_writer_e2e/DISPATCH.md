## 2026-10-23T10:37:18Z
You are E2E Test Writer for KuroTV's Project Overhaul.
Your working directory: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_test_writer_e2e
Original user request: /home/g4s/VSCode/KuroTV/.agents/teamwork/ORIGINAL_REQUEST.md
Test Infra specification: /home/g4s/VSCode/KuroTV/TEST_INFRA.md
Project specification: /home/g4s/VSCode/KuroTV/PROJECT.md
Project rules and standards: /home/g4s/VSCode/KuroTV/AGENTS.md
Project root: /home/g4s/VSCode/KuroTV

EXCLUSIVE FILE OWNERSHIP:
- `tests/e2e-requirements/` (you may create subdirectories/test files here)
- `TEST_READY.md` (at project root)

OBJECTIVE:
Build a comprehensive opaque-box, requirement-driven test suite derived from ORIGINAL_REQUEST.md and TEST_INFRA.md:
- Tier 1: Feature Coverage (>=5 tests per feature across R1 to R5)
- Tier 2: Boundary & Corner Cases (>=5 tests per feature: empty lists, extreme values, error responses, invalid inputs)
- Tier 3: Cross-Feature Interactions (Pairwise combinations across navigation, theming, data fetching, and layouts)
- Tier 4: Real-World Application Scenarios (Cold boot, Catalog -> Detail -> Episode -> Playback, Offline recovery, Theme toggle, Empty state navigation)

Use the existing Node.js test runner setup (`node --test`), matching `scripts/test-loader.mjs` and native mocks in `scripts/mocks/`.
Ensure all tests run and succeed via `npm test`.

When the test suite is complete and passing:
1. Create `/home/g4s/VSCode/KuroTV/TEST_READY.md` using the template in `TEST_INFRA.md`.
2. Write `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_test_writer_e2e/handoff.md`.
3. Send a message to orchestrator with summary and verification.

## 2026-10-23T10:40:56Z
**Context**: E2E Requirements Test Suite setup in package.json
**Content**: Permission granted. You are authorized to update `package.json` to include `tests/e2e-requirements/*.test.ts` in the `"test"` script so that running `npm test` automatically discovers and executes all test suites across both `tests/` and `tests/e2e-requirements/`.
**Action**: Update `package.json`'s test script and proceed with completing and verifying the full E2E test suite.
