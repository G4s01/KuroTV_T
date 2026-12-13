# E2E Test Infra: KuroTV Android TV Overhaul

## Test Philosophy
- **Requirement-Driven & Opaque-Box**: Tests are derived strictly from `ORIGINAL_REQUEST.md` and user-facing acceptance criteria, independent of internal implementation mechanics.
- **Methodology**: Category-Partition + Boundary Value Analysis (BVA) + Pairwise Combinatorial Testing + Real-World Workload Testing.
- **TV Leanback Standards**: Validates 2D D-Pad directional navigation, spatial boundary conditions, theme token conformance, data error recovery, and asset integrity.

---

## Feature Inventory & Test Coverage Goals
| # | Feature | Source (Requirement) | Tier 1 (Features) | Tier 2 (Boundaries) | Tier 3 (Cross-Feature) |
|---|---------|----------------------|:-----------------:|:-------------------:|:----------------------:|
| 1 | R1 Home Carousels Layout | ORIGINAL_REQUEST §R1 | ≥5 tests | ≥5 tests | ✓ |
| 2 | R2 2D Spatial Nav & D-Pad | ORIGINAL_REQUEST §R2 | ≥5 tests | ≥5 tests | ✓ |
| 3 | R3 Detail Data & Episodes | ORIGINAL_REQUEST §R3 | ≥5 tests | ≥5 tests | ✓ |
| 4 | R4 Settings UI & Theming | ORIGINAL_REQUEST §R4 | ≥5 tests | ≥5 tests | ✓ |
| 5 | R5 Native Branding & Splash | ORIGINAL_REQUEST §R5 | ≥5 tests | ≥5 tests | ✓ |

---

## Test Architecture
- **Runner**: Node.js Native Test Runner (`node --test`), invoked via `npm test`.
- **Loader & Mocks**: `scripts/register-loader.mjs`, `scripts/test-loader.mjs`, and native mocks in `scripts/mocks/`.
- **Test Location**: `tests/e2e-requirements/` and `tests/`.
- **Pass/Fail Semantics**: All test suites must exit with code 0. Zero failing tests, zero unhandled rejections.

---

## Real-World Application Scenarios (Tier 4)
| # | Scenario | Features Exercised | Complexity |
|---|----------|--------------------|------------|
| 1 | Cold Boot to Home Carousel Navigation | R1, R2, R5 | High |
| 2 | Catalog Browse -> Detail -> Episode Selection -> Playback | R1, R2, R3 | High |
| 3 | Error State Recovery: Offline -> Retry -> Successful Load | R3, R2 | Medium |
| 4 | Settings Theme Switch & Persistence (OLED <-> Light) | R4, R2 | Medium |
| 5 | Empty Library (Favorites & History) Sidebar Escape | R2, R1 | Medium |

---

## Coverage Thresholds
- **Tier 1 (Feature Coverage)**: ≥5 test cases per feature (25+ tests total).
- **Tier 2 (Boundary & Corner Cases)**: ≥5 test cases per feature (25+ tests total).
- **Tier 3 (Cross-Feature Interactions)**: Pairwise interaction tests across Navigation, Theming, Data, and Layout (5+ tests).
- **Tier 4 (Real-World Scenarios)**: 5 realistic end-to-end user workflow simulations.
- **Total Target**: 558 tests total across modular screen contracts, unit, parser, service, theme, player drawer optimization, AniSkip, Cloudflare Worker, and requirement-driven test suites (100% passing across 147 suites).
