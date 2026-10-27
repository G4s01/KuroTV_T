# Original User Request

## 2026-10-23T10:19:34Z

Full multi-agent team overhaul and stabilization of KuroTV's Android TV UI, 2D D-Pad spatial navigation, and visual identity: restore horizontal category carousels, eliminate erratic focus jumps and skipped buttons, ensure flawless anime detail data loading, stabilize the settings screen, and replace placeholder splash and sidebar branding with official app assets.

Working directory: /home/g4s/VSCode/KuroTV
Integrity mode: development

## Requirements

### R1. Home Screen Horizontal Carousels & Layout Fix
- Category rows on the Home screen (Novità della Settimana, Sub ITA, Doppiati, Anime in Corso, Top Anime, Continua a Guardare) must scroll horizontally with cards laid out side-by-side in rows, never collapsing into vertical single columns.
- Ensure correct spacing, image aspect ratio, smooth scroll tracking, and high-contrast TV focus feedback for couch viewing.

### R2. Deterministic 2D Spatial Navigation Hierarchy
- Establish a seamless 2D spatial navigation tree:
  - Sidebar (vertical) ⟷ Main Content area (horizontal).
  - Main Content rows (vertical) ⟷ Cards within rows (horizontal).
  - Detail screen: Left metadata panel ⟷ Right episode batches/grid.
- Eliminate skipped buttons and focus trap issues: ensure remote control event subscribers properly process D-Pad events across Android TV (`ACTION_DOWN` and `ACTION_UP`) via `TVEventHandler` and `DeviceEventEmitter`.
- Default focus (`autoFocus`) must reliably highlight the primary screen element upon navigation without requiring touch or mouse interaction.

### R3. Anime Detail Screen Data Loading & Episode Grid
- When opening an anime from Home, Search, Favorites, or History, its details (title, synopsis, genres, score, studio, release year, backdrop, poster) and episode list must load reliably without getting stuck in infinite loading or error states.
- The episode list must support smooth 2D D-Pad navigation across batches and episode cards, launching playback upon selection.

### R4. Settings Screen UI & Functional Stability
- Restructure the settings screen with a clean, stable layout avoiding 0-width collapsing cards.
- Provide a responsive theme toggle (OLED Black #000000 ⟷ Pure White #FFFFFF) using Unistyles tokens with immediate visual feedback.
- Format all other setting blocks (Ending threshold, Preferred Quality, AnimeWorld TLD selector, Cache/History clearing, OTA update checker) with consistent TV card styles and clear D-Pad focus indicators.

### R5. Native Branding & Visual Identity
- Replace default Expo placeholder icons in Android native splash screen drawables (`android/app/src/main/res/drawable-*/splashscreen_logo.png`) with the official KuroTV brand logo (`assets/images/icon.png`).
- Update the sidebar header to replace the plain colored dot (`brandDot`) with the official KuroTV brand icon (`assets/images/icon.png`) alongside the "KUROTV" title.

## Acceptance Criteria

### Carousel & Visual Layout
- [ ] Category rows on Home scroll horizontally without wrapping into vertical single columns.
- [ ] High-contrast focus ring and elevation/scale are clearly visible on focused cards at 3 meters viewing distance.
- [ ] Native splash screen displays the official KuroTV logo during cold boot.
- [ ] Sidebar header displays the KuroTV brand logo instead of a generic dot.

### Spatial Navigation & D-Pad
- [ ] Up/Down arrows traverse strictly between vertical rows or sections without skipping any row or heading.
- [ ] Left/Right arrows traverse smoothly across cards inside the active carousel row.
- [ ] Moving left from the first card in any row focuses the navigation sidebar; moving right from the sidebar returns focus to the last active content card.
- [ ] All interactive elements (buttons, pills, tabs, episode cards, settings toggles) are reachable and operable using only the D-Pad and Select (OK).

### Detail & Playback
- [ ] Opening any anime from Home immediately loads and displays its details, poster, synopsis, servers, and episode list.
- [ ] Episodes can be selected to launch the video player directly.

### Verification & Quality Gates
- [ ] `npm run typecheck` passes with 0 errors.
- [ ] `npm run lint` passes with 0 errors and 0 warnings.
- [ ] `npm test` passes with 100% of unit tests succeeding.
