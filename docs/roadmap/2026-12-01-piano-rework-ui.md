# Piano Operativo Esecutivo UI Rework (`KuroTV_T`)

- **Data aggiornamento**: `2026-12-01` *(confermati audio demuxato HLS `#EXT-X-MEDIA`, doppia retention `searchHistoryRetentionDays` in Impostazioni e verifiche visive `960×540 dp` + `AGENTS.md` aggiornato)*
- **Documento collegato**: [Analisi Completa UI Rework](./2026-12-01-analisi-ui-rework.md)
- **Target**: `KuroTV_T` (`960×540 dp` logici su Android TV / Google TV / Fire TV)
- **Vincoli globali**:
  - Tutto **CAPS LOCK** (`textTransform: 'uppercase'` su tutti i `<Text>`, esclusi i `<TextInput>` per URL/credenziali/HEX) + **font monospace** (`FONT_MONO` allineato a `_KuroTV_M_ref`).
  - Trasparenze solo tramite **token semantici** in `src/theme/unistyles.ts` (zero `rgba` sparsi nei componenti, compatibili con tutti i 6 temi `oled`, `light`, `pikachu`, `orchid`, `rainbow`, `custom`, purezza `#000000` OLED e `#FFFFFF` Light, nessun `BlurView` aggiuntivo).
  - Ogni step (0–8) è **autosufficiente** e deve chiudere con **`npm run typecheck` = exit 0**, **`npm run lint` = exit 0** e **`npm test` = 100% pass**.

---

## Step 0 — Fondamenta Design System (`src/theme/unistyles.ts` + Font Monospace + Token Trasparenze)

### File Coinvolti
- `src/theme/unistyles.ts`
- `docs/design-system.md`
- `tests/theme.test.ts`
- `tests/e2e-requirements/tier1-features.test.ts` *(verifica invarianza `focusRing` / `focusCard`)*

### Cambiamenti Puntuali
1. **Esportare `FONT_MONO`** (nessuna nuova dipendenza `expo-font` né file `.ttf`, identico a `_KuroTV_M_ref/src/theme/unistyles.ts`):
   ```ts
   export const FONT_MONO = Platform.select({
     ios: 'Menlo',
     android: 'monospace',
     default: 'monospace',
   });
   ```
2. **Ricalibrare `typography` in `oledTheme`** (ereditata da `lightTheme` e `customTheme`):
   - Aggiungere `fontFamily: FONT_MONO` a livello root (`typography.fontFamily`) e su tutte le 5 varianti insieme a `textTransform: 'uppercase'`:
     - `hero`: `fontSize: 30, lineHeight: 36, fontWeight: 'bold', letterSpacing: -0.4` *(era `48/56`)*
     - `title`: `fontSize: 22, lineHeight: 28, fontWeight: 'bold', letterSpacing: -0.2` *(era `32/40`)*
     - `subtitle`: `fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: 0.2` *(era `24/32`)*
     - `body`: `fontSize: 13, lineHeight: 18, fontWeight: 'normal', letterSpacing: 0.2` *(era `18/26`)*
     - `caption`: `fontSize: 11, lineHeight: 15, fontWeight: '500', letterSpacing: 0.4` *(era `14/20`)*
3. **Ricalibrare `spacing` e `radius`**:
   - `spacing`: `xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, screenHorizontal: 32, screenVertical: 24` *(era `md: 16, lg: 24, xl: 32, xxl: 48, screenHorizontal: 56, screenVertical: 40`)*.
   - `radius`: `xs: 4, sm: 6, md: 10, lg: 14, xl: 20, full: 9999`.
4. **Aggiungere token trasparenze e scrim a `ThemeColors`**:
   - Su temi dark (`oled`, `PIKACHU_DARK`, `ORCHID_DARK`, `RAINBOW_DARK`):
     - `surfaceGlass: 'rgba(255, 255, 255, 0.05)'`
     - `surfaceGlassElevated: 'rgba(255, 255, 255, 0.09)'`
     - `borderSubtle: 'rgba(255, 255, 255, 0.12)'`
     - `scrimStart: 'rgba(0, 0, 0, 0.45)'`, `scrimMid: 'rgba(0, 0, 0, 0.78)'`, `scrimEnd: 'rgba(0, 0, 0, 0.96)'`, `scrimStrong: 'rgba(0, 0, 0, 0.92)'`
   - Su temi light (`light`, `PIKACHU_LIGHT`, `ORCHID_LIGHT`, `RAINBOW_LIGHT`):
     - `surfaceGlass: 'rgba(0, 0, 0, 0.04)'`
     - `surfaceGlassElevated: 'rgba(0, 0, 0, 0.08)'`
     - `borderSubtle: 'rgba(0, 0, 0, 0.10)'`
     - `scrimStart: 'rgba(255, 255, 255, 0.50)'`, `scrimMid: 'rgba(255, 255, 255, 0.85)'`, `scrimEnd: 'rgba(255, 255, 255, 0.96)'`, `scrimStrong: 'rgba(255, 255, 255, 0.92)'`
   - Token comuni e dinamici:
     - `primaryTint`: calcolato dinamicamente tramite `hexToRgba(primary, 0.15)` nei preset statici e dentro `applyThemeColors()`, `applyCustomColors()` e `resetThemeToDefaults()` (compatibile con `ColorCustomizerModal`).
     - `textOnPrimary` (contrasto calcolato o `'#FFFFFF'`/`'#000000'`), più `chapterOpening`, `chapterRecap`, `chapterEnding`, `chapterPostCredits` (e relative versioni tinted `0.12`/`0.28`/`0.45` o helper basato su token tema).
5. **Documentazione & Test**: aggiornare `docs/design-system.md` con la nuova tabella tipografica/spacing e aggiungere test in `tests/theme.test.ts` per verificare `FONT_MONO`, `primaryTint` dinamico su `customTheme`, e presenza dei token `surfaceGlass`/`borderSubtle` su `oledTheme` e `lightTheme`.

### Vincoli TV / LRUD Critici
- Preservare `oledTheme.colors.background = '#000000'`, `lightTheme.colors.background = '#FFFFFF'`, `focusRing` e `focusCard` invariati (`tier1-features.test.ts:215-218`, `theme.test.ts:583-597`).
- Zero cambi alle `key` statiche e zero reintroduzione di `themeRevision` (Regola 16).

### Criteri di Accettazione & Verifica
```bash
npm run typecheck && npm run lint && npm test
```
*Verifica visiva obbligatoria (post-Step 0)*: controllo su emulatore Android TV (`960×540 dp`) del contrasto di `surfaceGlass` / `borderSubtle` sugli sfondi chiari (`light`, `PIKACHU_LIGHT`, `ORCHID_LIGHT`, `RAINBOW_LIGHT`).

---

## Step 1 — Rimozione Qualità Video & Rework Impostazioni Stile Mobile

### Sotto-step 1A — Rimozione Qualità Video & "Sempre Massima Qualità Offerta"

#### File Coinvolti
- **Eliminare**: `src/screens/settings/components/QualitySection.tsx`
- **Modificare**:
  - `src/screens/settings/components/index.ts`, `src/screens/settings/index.tsx`
  - `src/types/scraper.ts`, `src/services/scraper/parsers/video.parser.ts`
  - `src/screens/player/helpers.ts`, `src/screens/player/index.tsx`, `src/screens/player/components/PlayerQuickControls.tsx`, `src/screens/player/player.styles.ts`
  - `src/services/storage/index.ts` *(solo commento `@deprecated` su `getPreferredQuality`/`setPreferredQuality`)*
  - `tests/settings-modular.test.ts`, `tests/theme.test.ts`, `tests/e2e-requirements/tier1-features.test.ts`, `tests/player.test.ts`, `tests/player-exit-enhancements.test.ts`, `tests/video-parser.test.ts`

#### Cambiamenti Puntuali
1. **Rimozione UI Settings**: eliminare `QualitySection.tsx`, togliere export da `src/screens/settings/components/index.ts:7`, rimuovere import, `handleSelectQuality` e `<QualitySection>` da `src/screens/settings/index.tsx`.
2. **Retrocompatibilità `AppStorage` & `SyncManager`**:
   - Mantenere `preferredQuality: 'auto'` in `AppSettings`, `DEFAULT_SETTINGS`, `sharedKeys` e `SharedSettings` (`src/services/storage/index.ts`, `src/services/sync/types.ts`, `src/services/sync/sync-manager.ts`), allineato a `_KuroTV_M_ref` e `_KuroTV_S_ref` D1. Il player non legge più `AppStorage.getPreferredQuality()`.
3. **Logica "Sempre Massima Qualità" + Protezione Audio Demuxato (`video.parser.ts` + `player/helpers.ts`)**:
   - In `src/types/scraper.ts`: aggiungere `hasDemuxedAudio?: boolean` opzionale a `DirectVideoSource`.
   - In `src/services/scraper/parsers/video.parser.ts`:
     - In `parseHlsMasterPlaylist`: estrarre anche `BANDWIDTH=(\d+)` come tie-breaker secondario nell'ordinamento decrescente (preservando `.quality = "Auto"` quando `RESOLUTION=` manca, per non rompere `tests/video-parser.test.ts`).
     - In `resolveVideoSource`: impostare `hasDemuxedAudio: /#EXT-X-MEDIA:/i.test(response)` sul ritorno HLS quando il master manifest dichiara tracce audio/media separate.
   - In `src/screens/player/helpers.ts`: esportare `resolveBestStreamUrl(videoSource)`:
     - Se `videoSource?.hasDemuxedAudio` è `true`, restituisce sempre `videoSource.url` (master playlist) affinché ExoPlayer preservi tutte le tracce audio separate;
     - Altrimenti filtra `videoSource?.qualities` per URL HTTP(S) validi (`/^https?:\/\//i`): se esistono `>= 2` varianti valide, ordina per risoluzione numerica decrescente (`4K` $\rightarrow$ `2160`, `1080p60` $\rightarrow$ `1080`) e seleziona **sempre la massima offerta** (`validQualities[0].url`);
     - In caso contrario fallback sicuro su `videoSource?.url || null`.
4. **Pulizia Player & `PlayerQuickControls`**:
   - In `src/screens/player/index.tsx`: eliminare `selectedQualityUrl` (`L131, 729, 1030`), `handleSelectQuality` (`L1042-1055`), sostituire `activeStreamUrl` con `useMemo(() => resolveBestStreamUrl(videoSource), [videoSource])`, e rimuovere da `<PlayerQuickControls>` tutte le prop obsolete/morte (`prevEpisode`, `nextEpisode`, `detailServers`, `activeServerId`, `videoSource`, `selectedQualityUrl`, `audioTracks`, `selectedAudioTrackIndex`, `onSwitchEpisode`, `onSelectServer`, `onSelectQuality`, `onSelectAudioTrack`).
   - In `PlayerQuickControls.tsx` e `player.styles.ts`: mantenere esclusivamente la riga singola velocità (`[0.75, 1.0, 1.25, 1.5, 2.0]`) + hint GIÙ; rinominare `quickQualityBtn` $\rightarrow$ `quickRateBtn` ed eliminare gli stili morti `quickActionBtn`/`quickServerBtn` (`L712-727`).
5. **Test**: aggiornare `tests/settings-modular.test.ts` (`L7-28, 317`), `tests/theme.test.ts` (`L27, 424-530, 737-754, 934, 945`), `tests/e2e-requirements/tier1-features.test.ts` (`L93`), `tests/player.test.ts` (`L905-906`), `tests/player-exit-enhancements.test.ts` (`L75`), aggiungendo unit test dedicati a `resolveBestStreamUrl` (multi-variante, single-variante fallback, audio demuxato `#EXT-X-MEDIA`) e `BANDWIDTH` fallback in `tests/video-parser.test.ts`.

---

### Sotto-step 1B — Rework Impostazioni Raggruppate Stile Mobile (`src/screens/settings/`)

#### File Coinvolti
- `src/screens/settings/index.tsx`
- `src/screens/settings/settings.styles.ts`
- `src/screens/settings/color-customizer-modal.tsx`
- `src/screens/settings/components/{AppearanceSection, KuroSyncSection, MalSection, AniSkipSection, SearchSection, MirrorSection, RetentionSection, StorageSection, UpdaterSection, TvPairingModal, SyncMasterLoginModal, SyncProfileSwitcherModal}.tsx`
- `tests/settings-modular.test.ts`, `tests/theme.test.ts`, `tests/p1-3-mal.test.ts`, `tests/user-features-new.test.ts`

#### Cambiamenti Puntuali
1. **Struttura compatta a 5 Gruppi Glass nella schermata unica** (zero sub-route `/settings/*` per `AGENTS.md` R21/R31):
   - **Gruppo 1 — `SINCRONIA & ACCOUNT`**: banner profilo compatto stile Mobile `hubHeroCard` (avatar `44×44`, stato/profilo/server inline, bottoni compatti `height: 38, minWidth: 156`) + divider `1px borderSubtle` + `<MalSection key="mal" />` compattato nello stesso pannello (mantenendo il nome `<MalSection key="mal"` per `tests/p1-3-mal.test.ts:436`).
   - **Gruppo 2 — `ASPETTO`**: `themeButton: 42×42` (`themeToggleRow.minHeight: 54`, `themeGridRow.minHeight: 54`), `customThemeCellWrapper.height: 44`, 6 `roleCard` con `height: 62` (`rolesRow.minHeight: 72 >= 62*1.05+6=71.1`), `hexActionsRow.minHeight: 52`, `ColorCustomizerModal` con `swatchButton: 42×42` (`paletteRow.minHeight: 52 >= 50.1`).
   - **Gruppo 3 — `PLAYER & RICERCA`**: `<AniSkipSection />` + divider `1px borderSubtle` + `<SearchSection />` con `stepperRow.minHeight: 62`, `stepperItemInner` compatto (`minHeight: 50`), `pillButton.height: 36` (`pillsRow.minHeight: 46`).
   - **Gruppo 4 — `SORGENTE, CRONOLOGIA & ARCHIVIO`**: `<MirrorSection />` + divider + `<RetentionSection />` (**con doppia timeline `CRONOLOGIA VISIONI` (`historyRetentionDays`) e `CRONOLOGIA RICERCHE` (`searchHistoryRetentionDays`, passi `OFF/-1`, `30GG`, `60GG`, `90GG`, `ILLIMITATA/0`) + rispettivi pulsanti cestino `clearHistory` e `clearSearchHistory` gestiti da `CONFIRM_MODAL_COPY` in `<TVConfirmModal>`**) + divider + `<StorageSection />` su righe sottili `height: 40`.
   - **Gruppo 5 — `APPLICAZIONE & AGGIORNAMENTI`**: eliminato doppio box (`cardSection` esterno rimosso $\rightarrow$ pannello singolo glass `borderSubtle`) con testata compatta `vX.Y • BUILD N`, bottone `height: 40, minWidth: 156` e `changelogContainer.maxHeight: 130`.
2. **Stile, Trasparenze, Monospace & CAPS**:
   - Pannelli raggruppati su `theme.colors.surfaceGlass` con `borderWidth: 1, borderColor: theme.colors.borderSubtle`, `padding: 14`, rimozione `iconCircle: 42×42` sostituito da icona inline `20px` nel titolo sezione.
   - Rimozione stile morto `manifestUrl*` (`settings.styles.ts:987-1031`).
   - Aggiunta `fontFamily: theme.typography.fontFamily` su tutti gli stili testuali (e sui modali `TvPairingModal`, `SyncMasterLoginModal`, `SyncProfileSwitcherModal`, `ColorCustomizerModal`), `textTransform: 'uppercase'` sui 6 `<Text>` mancanti (`L1065, 1077, 1170, 1255, 1578, 1611`), lasciando case libero sugli input `customDomainTextInput` e `kuroSyncTextInput`.
3. **Test**: aggiornare regex rigide in `tests/theme.test.ts:391-396, 703, 991-997`, `tests/user-features-new.test.ts:474, 524` e `tests/settings-modular.test.ts`.

### Vincoli TV / LRUD Critici
- Zero sub-route `/settings/*`; `<TVFocusable>` mantiene `borderWidth: 2` in idle sull'inner container con `focusedStyle={styles.noOuterBorderFocused}`; tutte le righe orizzontali rispettano `minHeight >= itemHeight * 1.05 + 6` e `overflow: 'visible'`.
- In `AppearanceSection` & `ColorCustomizerModal` preservare l'aggiornamento in-place senza `key` dinamiche (Regola 16).

### Criteri di Accettazione & Verifica
```bash
npm run typecheck && npm run lint && npm test
```

---

## Step 2 — Componenti Condivisi (`src/components/` + `src/app/_layout.tsx`)

### File Coinvolti
- `src/components/{tv-focusable, tv-button, tv-badge, header, tv-sidebar, anime-card, tv-confirm-modal, exit-modal, update-modal, tv-empty-state}.tsx`
- `src/app/_layout.tsx`
- `tests/ui-components.test.ts`, `tests/spatial-navigation.test.ts`, `tests/e2e-requirements/tier1-features.test.ts`

### Cambiamenti Puntuali
1. **`TVFocusable`**: aggiungere prop opzionale `focusScale?: number` (default `1.05`).
2. **`TVButton`**: `fontFamily: theme.typography.fontFamily`; `wrapperSm` (`minWidth: 92, minHeight: 32, fontSize: 11`), `wrapperMd` (`minWidth: 136, minHeight: 38, fontSize: 12`), `wrapperLg` (`minWidth: 160, minHeight: 42, fontSize: 13`), `sizeIcon` (`40×40`). Aggiornare `tests/ui-components.test.ts:95` se scende sotto `160`.
3. **`TVBadge`**: `fontFamily`, `textSm: 9.5`, `textMd: 11`, padding `6×2` / `8×3`, varianti default/subtle su `surfaceGlass` + `borderSubtle`.
4. **`ScreenHeader`**: `marginBottom: theme.spacing.md` (`12`), propagare `fontFamily` e `letterSpacing` da `theme.typography`.
5. **`TVSidebar`**: `COLLAPSED_WIDTH = 72`, `EXPANDED_WIDTH = 216`, `brandHeight: 44 → 108` (`brandWrapper` sempre `#000000` in OLED), `navItem.height: 42`, `navLabel: 12.5` monospace. Allineare `tests/spatial-navigation.test.ts:281-305` e `tests/e2e-requirements/tier1-features.test.ts:715`.
6. **`AnimeCard`**: applicare `focusedStyle={styles.noOuterBorderFocused}` e `borderWidth: 0` sull'outer container; dimensioni default `155×230` (`title: 11.5/15lh`, `badge: 9`, `fontFamily` monospace); sostituire le 9 `rgba` e il hex-sniffing light (`background === '#ffffff'...`) con `theme.colors.scrim*`. Aggiornare `tests/e2e-requirements/tier1-features.test.ts:192`.
7. **`TVConfirmModal`, `ExitModal`, `UpdateModal`, `TVEmptyState`, `_layout.tsx`**:
   - Aggiungere `textTransform: 'uppercase'` su `ExitModal` (`L102, 109`), `TVConfirmModal` (`L131, 138`), `_layout.tsx` `syncHudText` (`L346`) e `fontFamily` monospace su tutti.
   - Snellire modali (`TVConfirmModal maxWidth: 440`, `ExitModal maxWidth: 420`, `iconCircle: 46×46`, `padding: 20`, `borderWidth: 1 borderSubtle`, `UpdateModal maxWidth: 600, padding: 20, changelog maxHeight: 140`); `TVEmptyState` `paddingVertical: 44`; `syncHudBanner` su `surfaceGlassElevated` + `borderSubtle`.

### Vincoli TV / LRUD Critici
- Preservare `brandWrapper` `#000000` in OLED (Regola 18), `cleanPath` + `index === activeIndex` in `TVSidebar` (Regola 19), `debounce 70ms` espansione sidebar (Regola 20), unico `BackHandler` in `tv-screen.tsx` (Regola 5).

### Criteri di Accettazione & Verifica
```bash
npm run typecheck && npm run lint && npm test
```

---

## Step 3 — Home (`src/screens/home/`)

### File Coinvolti
- `src/screens/home/{index.tsx, home.styles.ts, components/{HomeHero, HomeCarouselRow, HomeContinueWatchingRow, HomeSkeleton}.tsx}`
- `tests/home-modular.test.ts`, `tests/theme.test.ts`, `tests/user-fixes-four-points.test.ts`, `tests/e2e-requirements/tier1-features.test.ts`, `tests/startup-sidebar-search-fixes.test.ts`

### Cambiamenti Puntuali
1. **`HomeHero`**: `adaptedCoverContainer` `height: 295, maxHeight: 310`; scala dinamica `heroTitleFontSize` `26→23→20→17→15→13`; `heroSynopsis: 12/17lh`; bottoni Hero `minWidth: 148, height: 38, fontSize: 12` (`focusScale={1.03}`); `sliderMiniCard: 118×66` (`sliderScrollView.height: 80 >= 66*1.05+6=75.3`); sostituire `rgba(...)` in `HomeHero.tsx` e `home.styles.ts` con `theme.colors.scrim*` (mantenendo `blurRadius={28}` sull'ambient layer).
2. **`HomeCarouselRow`**: card `150×220` (`carouselRow.height: 238 >= 220*1.05+6=237`, `carouselSection.minHeight: 268`, `carouselTitle: 15` monospace).
3. **`HomeContinueWatchingRow`**: card `206×116` (`continueRow.height: 130 >= 116*1.05+6=127.8`, `continueSection.minHeight: 176`, badge `"IN PARI"` compatto).
4. **`HomeSkeleton`**: aggiornare placeholder per combaciare 1:1 (`buttons: 148×38`, `sliders: 118×66`, `cards: 150×220`).
5. **Test**: aggiornare `tests/home-modular.test.ts:151, 272, 276`, `tests/e2e-requirements/tier1-features.test.ts:180, 186, 435` e `tests/user-fixes-four-points.test.ts:171-182`.

### Vincoli TV / LRUD Critici
- Preservare la `key` dinamica `home-rows-container-${cw/nocw}` (Regola 3), `additionalOffset={1000}` su Hero (Regola 7), zero virtualizzazione caroselli (`.slice(0, 25)` in `SpatialNavigationScrollView`, Regola 2) e `loadingContainerFocused` `scale: 1, borderWidth: 0` (Regola 20).

### Criteri di Accettazione & Verifica
```bash
npm run typecheck && npm run lint && npm test
```

---

## Step 4 — Dettaglio (`src/screens/detail/`)

### File Coinvolti
- `src/screens/detail/{index.tsx, detail.styles.ts, helpers.ts, components/{DetailHeroPanel, DetailEpisodesGrid, DetailEpisodeCard, DetailCoverModal, DetailScreenSkeleton, DetailEpisodesSkeleton}.tsx}`
- `tests/detail-modular.test.ts`, `tests/p2-1-upcoming-trailer.test.ts`, `tests/skeleton.test.ts`, `tests/ui-components.test.ts`

### Cambiamenti Puntuali
1. **`DetailHeroPanel`**: `leftPanel: width '40%'`, `posterContainer: 108×154`, `getDetailTitleFontSize: 26→22→19→17→15→13`, `getEpisodeTitleFontSize: 18→16→14→13→11→10`, `synopsisText: 12/17lh`, bottoni azione `42×42` (`actionButtonsRow.minHeight: 52`), aggiungere `textTransform: 'uppercase'` a `trailerNoticeText` (`L365`) e `fontFamily` monospace a tutti i testi.
2. **`DetailEpisodesGrid` & `DetailEpisodeCard`**: `rightPanelTitle: 18` monospace, `serversRow.minHeight: 42`, `batchTabsScrollView` (`flex: 0, minHeight: 38, overflow: 'visible'`), `batchSideButtonInner` su `theme.colors.surfaceGlass` / `surfaceGlassElevated` + `borderSubtle`, gradienti di `DetailEpisodeCard` e `helpers.ts` (`getDetailBackdropColors`) su token `scrim*`.
3. **`DetailScreenSkeleton`, `DetailEpisodesSkeleton`, `DetailCoverModal`**: sincronizzati su `leftPanel: 40%`, `poster: 108×154`, bottoni `42×42`, griglia target `156+10`, `fontFamily` monospace e modale copertina con `borderSubtle`.
4. **Test**: aggiornare `tests/detail-modular.test.ts:458-515, 783`, `tests/p2-1-upcoming-trailer.test.ts:213-218` e `tests/skeleton.test.ts:145`.

### Vincoli TV / LRUD Critici
- Preservare `key={`episodes-grid-${activeBatchIndex}-outer`}`, `sideButtonsOffset = 96`, placeholder invisibile `batchSidePlaceholder` simmetrico, `batchTabsScrollView` `flex: 0`, fallback copertina serie su episodi e `minimumFontScale={0.4}` su titolo singolo (Regole 9–10).

### Criteri di Accettazione & Verifica
```bash
npm run typecheck && npm run lint && npm test
```

---

## Step 5 — Palinsesto & In Arrivo (`src/screens/schedule/`, `src/screens/upcoming/`)

### File Coinvolti
- `src/screens/schedule/{index.tsx, schedule.styles.ts, components/*}`
- `src/screens/upcoming/{index.tsx, upcoming.styles.ts, helpers.ts, components/*}`
- `tests/p1-3-p1-4-review-lrud.test.ts`, `tests/p2-1-upcoming-trailer.test.ts`

### Cambiamenti Puntuali
1. **`ScheduleScreen`**: `heroFocusable.height: 142` (`heroContainer.minHeight: 158 >= 155.1`), `heroPosterBox.width: 98`, `heroTitle: 18`, `heroSubtitle: 11` **+ `textTransform: 'uppercase'`**, `dayPillFocusable: minWidth 112, height 46` (`daysRow.minHeight: 66 >= 46*1.05+10+6=64.3`), `centerStateSubtitle: 11` **+ `textTransform: 'uppercase'`**, `cardTitle: 11.5`, `fontFamily` monospace ovunque, superficie pannelli glass con `borderSubtle`.
2. **`UpcomingScreen`**: `TARGET_CARD_WIDTH = 148`, `GRID_GAP = 14` (5 colonne su `960 dp` con `screenHorizontal: 32`), `paginationButton.minWidth: 156`, `pageIndicatorText: 12`, `centerStateSubtitle: 11` **+ `textTransform: 'uppercase'`**, `fontFamily` monospace.
3. **Test**: aggiornare eventuali controlli headroom numerici in `tests/p1-3-p1-4-review-lrud.test.ts` e `tests/p2-1-upcoming-trailer.test.ts`.

### Vincoli TV / LRUD Critici
- Preservare le `key` dinamiche del container verticale al cambio giorno (`Schedule`) o pagina (`Upcoming`), `autoFocus` sul giorno corrente e `minRowHeight >= cardHeight * 1.05 + 6`.

### Criteri di Accettazione & Verifica
```bash
npm run typecheck && npm run lint && npm test
```

---

## Step 6 — Ricerca Essenziale senza Filtri TV (`src/screens/search/`)

### File Coinvolti
- **Eliminare**: `src/screens/search/components/SearchFiltersModal.tsx`, `src/screens/search/components/search-filter-options.ts`
- **Modificare**:
  - `src/screens/search/{index.tsx, search.styles.ts, components/{index.ts, SearchVirtualKeyboard.tsx, SearchResultsGrid.tsx, SearchSuggestions.tsx, SearchHistoryChips.tsx, SearchResultsSkeleton.tsx}}`
  - `tests/search-modular.test.ts`, `tests/p1-3-p1-4-review-lrud.test.ts`, `tests/p1-4-schedule-search-removal.test.ts`, `tests/user-features-new.test.ts`, `tests/skeleton.test.ts`, `tests/theme.test.ts`

### Cambiamenti Puntuali
1. **Rimozione completa dei Filtri TV dalla UI**:
   - Eliminare `SearchFiltersModal.tsx` e `search-filter-options.ts` e rimuoverne gli export da `src/screens/search/components/index.ts`.
   - In `SearchVirtualKeyboard.tsx`: rimuovere `activeFiltersCount`, `onOpenFilters` e il pulsante `"FILTRI"`, lasciando la barra di ricerca centrata a piena larghezza sopra la tastiera (con `searchBarTrigger` in modalità manuale).
   - In `src/screens/search/index.tsx`: rimuovere `activeFilters`, `filtersModalVisible`, `activeFiltersCount`, `hasActiveFilters`, `countActiveSearchFilters`, `<SearchFiltersModal>` e il ramo `filtersModalVisible` in `onBack`, passando direttamente `activeSearchQuery` a `useAnimeSearch` (lasciando intatto `search.parser.ts`).
   - In `src/screens/search/search.styles.ts`: rimuovere tutti gli stili inutilizzati `filterButton*`, `filterModal*`, `filterChips*`, `filterGenres*` e `filterReset*`/`filterApply*`.
2. **Ribilanciamento colonne (`+92 dp` alla griglia risultati)**:
   - `keyboardColumn.width: 380 → 340` (`paddingH: 14`), `resultsColumn.paddingLeft: 32 → 20`, `screenHorizontal: 32` (in `SearchResultsGrid`: offset `72 + 340 + 20 + 32 + 16 = 480 dp` $\rightarrow$ `480 dp` utili su `960 dp`, ovvero card `~105×155 dp` a 4 col o `~150×222 dp` a 3 col).
3. **Tastiera, Search Bar, Suggerimenti & History**:
   - `SearchVirtualKeyboard`: calibrare i 4 profili verticali (`480/540/720/1080`) con tasti più snelli (`30/34/38/40`) mantenendo `rowHeight >= keyHeight * 1.05 + 6` (`38/42/46/48`) e font monospace `13–14pt`; centrare `searchBarRow`/`keyboardContainer`/`actionKeysRow` (`width: 280`–`304`).
   - `searchBarButton.minWidth: 160` + `searchBarTrigger` unito in manuale preservato; `resultsTitle: 18` monospace; `suggestionChip.height: 40` (`suggestionRow.minHeight: 48`); `historyChip.height: 34` (`historyStripRow.minHeight: 44`); `fontFamily` monospace e `borderSubtle` / `surfaceGlass` su chip e barra.
4. **`SearchResultsSkeleton`**: aggiornare offset (`72 + 340 + 20 + 32 + 16`) e dimensioni colonne per match 1:1 senza CLS.
5. **Test**: aggiornare `tests/search-modular.test.ts`, `tests/p1-3-p1-4-review-lrud.test.ts` (rimuovendo le suite su `SearchFiltersModal` / `filtersModalVisible`), `tests/p1-4-schedule-search-removal.test.ts` (rimuovendo le asserzioni su `FILTRI` / `SearchFiltersModal`, preservando `SearchHistoryChips`), `tests/user-features-new.test.ts:540-580`, `tests/skeleton.test.ts:200-202` e `tests/theme.test.ts:1003`.

### Vincoli TV / LRUD Critici
- Preservare centramento tastiera/barra, `alignInGrid` sulla griglia tasti, `searchBarTrigger` unito, `SearchHistoryChips` con `TVConfirmModal` e bypass debounce/minChars in modalità manuale (Regola 17 + Regola 30).

### Criteri di Accettazione & Verifica
```bash
npm run typecheck && npm run lint && npm test
```

---

## Step 7 — Preferiti & Cronologia (`src/screens/favorites/`, `src/screens/history/`)

### File Coinvolti
- `src/screens/favorites/index.tsx`
- `src/screens/history/index.tsx`
- `tests/user-fixes-four-points.test.ts`, `tests/ui-components.test.ts`, `tests/history.test.ts`

### Cambiamenti Puntuali
1. **`FavoritesScreen`**: `TARGET_CARD_WIDTH = 148`, `GAP = 14` (5 colonne su `960 dp` con `screenHorizontal: 32`), `fontFamily` monospace; rimuovere il blocco custom `emptyContainer`/`emptyCta` (affetto dal bug doppio anello focus) sostituendolo con `<TVEmptyState>` condiviso.
2. **`HistoryScreen`**: snellire card lista 1D (`card.height: 86 → 66`, `thumbnailContainer: 90×58 → 74×46`, `animeTitle: 13`, `episodeText: 11`, `dateText: 10`, `progressBarContainer.width: 200 → 150`, tutto `fontFamily` monospace, `borderColor: borderSubtle` su thumb); rimuovere stato vuoto custom sostituendolo con `<TVEmptyState>`.
3. **Test**: aggiornare `tests/user-fixes-four-points.test.ts:241-280`.

### Vincoli TV / LRUD Critici
- Preservare `key="favorites-grid"` con `alignInGrid` in `FavoritesScreen` e `key="history-list"` statica in `HistoryScreen` (Regola 16), oltre a `onLongSelect` + `<TVConfirmModal>`.

### Criteri di Accettazione & Verifica
```bash
npm run typecheck && npm run lint && npm test
```

---

## Step 8 — Player OSD, Quick Controls, Drawer & Overlay (`src/screens/player/`)

### File Coinvolti
- `src/screens/player/{index.tsx, helpers.ts, player.styles.ts}`
- `src/screens/player/components/{PlayerOSDControls, PlayerEpisodesDrawer, PlayerEpisodeCard, PlayerQuickControls, PlayerErrorOverlay, PlayerEndingModal, PlayerSkipPrompt}.tsx`
- `tests/player-modular.test.ts`, `tests/player-drawer-optimization.test.ts`, `tests/player-exit-enhancements.test.ts`, `tests/player.test.ts`

### Cambiamenti Puntuali
1. **`PlayerOSDControls`**: `topHeaderGradient.height: 110 → 84`, `animeTitleText: 20→14` monospace, `episodeSubtitleText: 12`, `playPauseButton: 44×44`, `iconButton: 36×36`, gradienti e badge capitoli su token semantici (`scrim*`, `chapter*`).
2. **`PlayerEpisodesDrawer` & `PlayerEpisodeCard`**: `drawerInner.minHeight: 440 → 315` (`~58%` viewport), `drawerPreviewSection.height: 88`, `drawerPreviewThumbContainer: 152×86`, `drawerEpCard: 184×104`, **`CARD_SLOT = 196`** (`184 + 12` gap), `drawerEpisodesRow.minHeight: 116 >= 104*1.05+6=115.2`, `drawerScrollView.height: 122`, `fontFamily` monospace su badge/titoli/sinossi.
3. **`PlayerQuickControls`**: `quickRateBtn` (`minWidth: 104, paddingH: 16, paddingV: 10`), font monospace `13`, overlay compatto su `surfaceGlass` / `scrimStrong`.
4. **`PlayerEndingModal`, `PlayerErrorOverlay`, `PlayerSkipPrompt` & `helpers.ts`**: `countdownModal` (`minWidth: 380, padding: 24`, `borderWidth: 1 borderSubtle`), `smartEndingBanner` (`maxWidth: 360, padding: 16`), sostituzione completa delle 14 `rgba` e dei codici hex in `helpers.ts` (`computeTimelineChapters`, `getAniSkipChapterBadge`) e di `skipPromptPill` (`L783, 796, 810`) con token semantici del tema, `fontFamily` monospace e `uppercase` su tutti i testi.
5. **Test**: aggiornare `tests/player-modular.test.ts:320-356` e `tests/player-exit-enhancements.test.ts:71-82`.

### Vincoli TV / LRUD Critici
- Preservare lazy persistent mount, `key="drawer-vertical-container"` statica, finestra copertine `±4` e cache `<= 50` (Regola 12), single-row speed quick controls con `setOsdVisible(false)` e hint D-Pad GIÙ (Regola 15), `PlayerErrorOverlay` con wrapper verticale+orizzontale e `handleRetry` atomico (Regola 13).

### Criteri di Accettazione & Verifica Finale
```bash
npm run typecheck && npm run lint && npm test
```
*Verifica visiva obbligatoria (post-Step 8)*: smoke test su emulatore Android TV / Fire TV (`960×540 dp`) su tutti i 6 temi (`oled`, `light`, `pikachu`, `orchid`, `rainbow`, `custom`), verificando leggibilità monospace uppercase a 3 metri, contrasto `surfaceGlass` su light themes e navigazione D-Pad continua su tutte le schermate.
