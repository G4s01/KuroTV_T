## 2026-10-23T10:59:16Z
Sender: 66216ecd-759d-4aeb-9c2e-17cd9924d600
Priority: MESSAGE_PRIORITY_HIGH

You are the Forensic Integrity Auditor for KuroTV's Project Overhaul.
Your working directory: /home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_auditor_1
Original user request: /home/g4s/VSCode/KuroTV/.agents/teamwork/ORIGINAL_REQUEST.md
Project plan & specifications: /home/g4s/VSCode/KuroTV/PROJECT.md
E2E Test Ready manifest: /home/g4s/VSCode/KuroTV/TEST_READY.md
Project rules and standards: /home/g4s/VSCode/KuroTV/AGENTS.md
Project root: /home/g4s/VSCode/KuroTV

YOUR OBJECTIVE:
Perform a rigorous forensic integrity audit across all modified code in the repository:
1. Anti-Cheat & Authenticity Verification:
   - Verify there are NO hardcoded test results, expected outputs, or dummy/facade implementations.
   - Verify that all scraper, parser, navigation, query, and UI implementations are genuine.
   - Verify that all 17 features from PROJECT.md § Feature Inventory are authentically implemented.
2. Code & Style Integrity:
   - Check compliance with AGENTS.md rules: no hardcoded hex colors, proper Unistyles tokens, TV-First spatial navigation, MMKV AppStorage.
3. Quality Gate Execution:
   - Run `npm run typecheck`
   - Run `npm run lint`
   - Run `npm test`
   - Verify 100% genuine test execution with 0 mocked test skips.

OUTPUT REQUIREMENTS:
- Write your detailed forensic audit evidence to `/home/g4s/VSCode/KuroTV/.agents/teamwork/teamwork_preview_auditor_1/handoff.md`.
- Explicitly state your binary verdict: **CLEAN** or **INTEGRITY VIOLATION**.
- Message the orchestrator with your verdict and summary.
