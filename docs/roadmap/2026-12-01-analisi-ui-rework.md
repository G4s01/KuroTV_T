# Analisi Completa UI Rework: `KuroTV_T` vs `_KuroTV_M_ref`

- **Data analisi**: `2026-12-01`
- **Target**: `KuroTV_T` (Android TV / Google TV / Fire TV — viewport logico `960×540 dp` su `1080p` @ `2.0x`, visione a ~3 metri / 10-foot UI)
- **Riferimento locale**: `_KuroTV_M_ref` (client Mobile allineato, tipografia monospace + tutto uppercase + Impostazioni Hub & righe compatte)
- **Baseline verificata su `KuroTV_T`**:
  - `npm run typecheck` (`tsc --noEmit`): **exit 0**
  - `npm run lint` (`expo lint`): **exit 0**
  - `npm test`: **757/757 test passati su 205 suite** (`0` falliti, `0` skipped)
- **Stato documentale**: Report di analisi UI pre-implementazione. Nessun file di codice, test o configurazione è stato modificato. Le azioni operative step-by-step sono definite in [Piano Operativo UI Rework](./2026-12-01-piano-rework-ui.md).

---

## 1. Confronto Diretto `KuroTV_T` vs `_KuroTV_M_ref`

### 1.1 Sistema Font & Tipografia Monospace

Dalla verifica diretta su `_KuroTV_M_ref`:
- Nessun file `.ttf`/`.otf` personalizzato è presente in `_KuroTV_M_ref/assets/` (`expo-font` è elencato in `_KuroTV_M_ref/package.json` ma non è importato in alcun file sorgente).
- In [`_KuroTV_M_ref/src/theme/unistyles.ts`](file:///home/g4s/VSCode/KuroTV_T/_KuroTV_M_ref/src/theme/unistyles.ts#L4-L81), Mobile definisce e applica esclusivamente il font di sistema monospace nativo:
  ```ts
  export const FONT_MONO = Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
  });
  ```
- Questo `FONT_MONO` è assegnato sia a `oledTheme.typography.fontFamily`, sia a ciascuna delle 5 varianti (`hero`, `title`, `subtitle`, `body`, `caption`), insieme a `textTransform: 'uppercase'`. Gli stylesheet dedicati (es. `_KuroTV_M_ref/src/components/settings/settings.styles.ts`) impostano esplicitamente `fontFamily: 'monospace'` e combinano `letterSpacing` negativo (`-0.3` / `-0.5`) su titoli grandi e positivo (`0.3`–`0.8`) su label e caption.
- In `KuroTV_T`, [`src/theme/unistyles.ts`](file:///home/g4s/VSCode/KuroTV_T/src/theme/unistyles.ts#L36-L67) **non esporta `FONT_MONO`** né definisce `fontFamily` nei token `typography`. L'unico stile in tutta l'app con monospace è `quickQualityBtnText` in [`src/screens/player/player.styles.ts`](file:///home/g4s/VSCode/KuroTV_T/src/screens/player/player.styles.ts#L752).

> [!IMPORTANT]
> **Impatto critico della propagazione `fontFamily`**: In `KuroTV_T` tutti i consumatori di `theme.typography` (`header.tsx`, `tv-empty-state.tsx`, `update-modal.tsx`, `home.styles.ts`, `detail.styles.ts`, `player.styles.ts`, `settings.styles.ts`, `favorites/index.tsx`, `history/index.tsx`) leggono oggi solo `.fontSize`, `.fontWeight`, `.lineHeight` e talvolta `.textTransform` — **mai** `.fontFamily` o `.letterSpacing`. Aggiungere `FONT_MONO` in `src/theme/unistyles.ts` da solo **non modifica alcun carattere a schermo**: occorre propagare `fontFamily: theme.typography.fontFamily` (o spread `...theme.typography.<variant>`) in ogni stylesheet di schermata e componente.

#### Tabella Comparativa Esatta: Tipografia, Spacing e Radius

I glifi monospace in maiuscolo (`UPPERCASE`) hanno un avanzamento orizzontale fisso medio di `~0.60em` per carattere (circa il 20–30% più larghi di un font sans-serif proporzionale). Su un viewport Android TV da **`960×540 dp`**, le taglie attuali di `KuroTV_T` risultano sproporzionate sia rispetto a `_KuroTV_M_ref` sia rispetto al riferimento storico di [`docs/design-system.md`](file:///home/g4s/VSCode/KuroTV_T/docs/design-system.md#L69-L81):

| Token / Proprietà | `_KuroTV_M_ref` | `docs/design-system.md` | `KuroTV_T` Attuale | Proposta Rework `KuroTV_T` (`960×540 dp`) | Delta vs Attuale |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `typography.fontFamily` | `FONT_MONO` (`Menlo`/`monospace`) | Assente | Assente | **`FONT_MONO`** (`Menlo`/`monospace`) | Allineato |
| `typography.hero` | `28` / LH `34` / `bold` / `UPPER` | `36` / LH `44` / `700` | `48` / LH `56` / `bold` / `UPPER` | **`30`** / LH `36` / `bold` / `UPPER` / `ls: -0.4` | `-37.5%` |
| `typography.title` | `22` / LH `28` / `bold` / `UPPER` | `24` / LH `32` / `700` | `32` / LH `40` / `bold` / `UPPER` | **`22`** / LH `28` / `bold` / `UPPER` / `ls: -0.2` | `-31.2%` |
| `typography.subtitle` | `18` / LH `24` / `600` / `UPPER` | `18` / LH `26` / `600` | `24` / LH `32` / `600` / `UPPER` | **`16`** / LH `22` / `600` / `UPPER` / `ls: 0.2` | `-33.3%` |
| `typography.body` | `15` / LH `22` / `normal` / `UPPER` | `15` / LH `22` / `400` | `18` / LH `26` / `normal` / `UPPER` | **`13`** / LH `18` / `normal` / `UPPER` / `ls: 0.2` | `-27.8%` |
| `typography.caption` | `13` / LH `18` / `500` / `UPPER` | `12` / LH `16` / `500` | `14` / LH `20` / `500` / `UPPER` | **`11`** / LH `15` / `500` / `UPPER` / `ls: 0.4` | `-21.4%` |
| `spacing.xs / sm / md` | `4 / 8 / 16` | `4 / 8 / 12` | `4 / 8 / 16` | **`4 / 8 / 12`** | `md -25.0%` |
| `spacing.lg / xl / xxl` | `20 / 24 / 32` | `16 / 24 / 32` | `24 / 32 / 48` | **`16 / 24 / 32`** (pari a `design-system.md`) | `-33.3%` |
| `spacing.screenHorizontal` | `16` | N/D | **`56`** | **`32`** (`+48 dp` orizzontali utili) | `-42.8%` |
| `spacing.screenVertical` | `12` | N/D | **`40`** | **`24`** (`+32 dp` verticali utili) | `-40.0%` |
| `radius` | `xs:4, sm:8, md:12, lg:16, xl:24, full:9999` | `xs:4, sm:8, md:12, lg:16, full:9999` | `sm:6, md:10, lg:16, full:9999` | **`xs:4, sm:6, md:10, lg:14, xl:20, full:9999`** | +`xs`/`xl` |

---

### 1.2 Perché `KuroTV_T` Appare "Pesante, Grassa e Troppo Ingrandita" su `960×540 dp`

1. **Erosione severa del budget spaziale orizzontale e verticale**:
   - `TVSidebar` (`76 dp`) + `screenHorizontal` (`56 × 2 = 112 dp`) consumano **`188 dp` (19.6% dei `960 dp`)** prima ancora di disegnare un contenuto.
   - Su `SearchScreen` ([`SearchResultsGrid.tsx`](file:///home/g4s/VSCode/KuroTV_T/src/screens/search/components/SearchResultsGrid.tsx#L25-L27)), `76 (sidebar) + 380 (keyboardColumn) + 32 (resultsColumn.paddingLeft) + 56 (screenHorizontal) + 16 (clearance) = 560 dp` sottratti: restano solo **`400 dp`** per 4 colonne (`cardWidth = 85 dp`, `cardHeight = 126 dp`).
   - Verticalmente, `ScreenHeader` (`marginBottom: 32`, titolo `32–48 pt`) brucia `~100–120 dp`, `HomeHero` (`height: 430, maxHeight: 450`) occupa l'**80–83%** dei `540 dp`, e `PlayerEpisodesDrawer` (`drawerInner.minHeight: 440`) copre l'**81%** dell'altezza visibile del player.
2. **Contenitori pesanti, bordi opachi e padding doppi**:
   - `SettingsScreen` impila 10 card indipendenti con `padding: 24` (`theme.spacing.lg`), `iconCircle: 42×42`, `stepperRow.minHeight: 88`, `actionButtonPrimary: minWidth 220, height 48`.
   - `UpdaterSection` annida `versionCard` (`borderWidth: 2, padding: 24`) dentro `cardSection` (`borderWidth: 1, padding: 24`), creando un **doppio bordo opaco con `48 dp` di padding cumulato**.
   - I pannelli non focusabili (card raggruppate, modali, chip) usano `borderWidth: 1`–`2` con `#333333` / `#262626` opachi invece di superfici `surfaceGlass` e bordi `1px` `borderSubtle` come su Mobile (`_KuroTV_M_ref` usa `borderWidth: 1` / `1.5`).
3. **Componenti sovradimensionati & bug doppio focus ring**:
   - `TVButton` impone `wrapperLg` `minWidth: 190, minHeight: 54`, `sizeIcon: 52×52`, portando 3 pulsanti affiancati (`190 × 3 + gap`) oltre `600 dp` e costringendo l'Hero a occupare quasi tutta la larghezza utile.
   - `TVFocusable` fissa `scale: 1.05` indistintamente per qualsiasi elemento: su card grandi (`250×145`) o banner interi (`schedule.heroFocusable`), un `+5%` genera rigonfiamenti di `15–30 dp` che impongono `minHeight` gigantesche per la formula headroom.
   - Tre elementi interattivi oggi omettono `focusedStyle={styles.noOuterBorderFocused}` pur avendo `borderWidth: 2` sul contenitore interno, causando il **doppio anello concentrico** vietato da `AGENTS.md` R8: [`AnimeCard`](file:///home/g4s/VSCode/KuroTV_T/src/components/anime-card.tsx#L194-L233), lo stato vuoto di [`FavoritesScreen`](file:///home/g4s/VSCode/KuroTV_T/src/screens/favorites/index.tsx#L118-L135) (`emptyCta` + `emptyCtaInner`) e lo stato vuoto di [`HistoryScreen`](file:///home/g4s/VSCode/KuroTV_T/src/screens/history/index.tsx#L133-L150).

---

### 1.3 Audit Conformità `textTransform: 'uppercase'` e Occorrenze `rgba(` Hardcoded

#### A. Stili `<Text>` che oggi non applicano `textTransform: 'uppercase'`
Dalla scansione statica su tutto `src/` (escludendo i `<TextInput>` come `customDomainTextInput:906` e `kuroSyncTextInput:1491`, che su Mobile omettono intenzionalmente `textTransform` per non alterare URL/email/password, e i `...Focused`/`...Selected` che ereditano dallo stile base):
- **Componenti condivisi & Layout**:
  1. `src/components/exit-modal.tsx:102` (`title`) e `:109` (`subtitle`)
  2. `src/components/tv-confirm-modal.tsx:131` (`title`) e `:138` (`subtitle`)
  3. `src/app/_layout.tsx:346` (`syncHudText`)
- **Schermate (`Detail`, `Schedule`, `Upcoming`, `Settings`)**:
  4. `src/screens/detail/detail.styles.ts:365` (`trailerNoticeText`)
  5. `src/screens/schedule/schedule.styles.ts:77` (`heroSubtitle`) e `:339` (`centerStateSubtitle`)
  6. `src/screens/upcoming/upcoming.styles.ts:90` (`centerStateSubtitle`)
  7. `src/screens/settings/settings.styles.ts:1065` (`versionAppTitle`), `:1077` (`versionStatusText`), `:1170` (`changelogText`), `:1255` (`kuroSyncInfoValue`), `:1578` (`kuroSyncCountdownText`), `:1611` (`kuroSyncVerifyUrlText` — da valutare leggibilità URL breve in maiuscolo).
- *Nota di verifica*: `anime-card.tsx:315-330` (`title`), `tv-badge.tsx:114` (`textBase`), `tv-button.tsx:195` (`textBase`) e `update-modal.tsx` applicano già `textTransform: 'uppercase'`.

#### B. Occorrenze `rgba(` Hardcoded e Token Trasparenze Semantici
Una scansione su tutto `src/` rileva esattamente **70 occorrenze di `rgba(` su 58 righe**: **4** dentro `src/theme/unistyles.ts` (`focusGlow` e `overlay`) e **66 hardcoded fuori tema** su 54 righe:
- `src/components/anime-card.tsx` (9 `rgba` + fragile euristica `background === '#ffffff' || card === '#f5f5f5' || card === '#fffbeb'` alle righe `L320-327`, che **fallisce su `ORCHID_LIGHT_COLORS`** dove `background: '#E9EDF0'`)
- `src/screens/home/home.styles.ts` (2), `src/screens/home/components/HomeHero.tsx` (9)
- `src/screens/detail/detail.styles.ts` (5 — tra cui `batchSideButtonInner` a `L597-608`, verificato esplicitamente da `tests/detail-modular.test.ts:783`), `src/screens/detail/helpers.ts` (10), `src/screens/detail/components/DetailEpisodeCard.tsx` (4)
- `src/screens/player/player.styles.ts` (3 — incluse `skipPromptPill` `'rgba(15, 15, 18, 0.92)'` a `L783` e `skipPromptPillPressed` a `L796`, più `skipPromptText: '#FFFFFF'` a `L810`), `src/screens/player/helpers.ts` (14 `rgba` + 10 codici hex capitoli), `src/screens/player/components/PlayerOSDControls.tsx` (8)

**Soluzione Tokenizzata Compatibile con Tutti i 6 Temi + Fire TV GPU**:
- **Zero `BlurView` aggiuntivi** (si conserva unicamente `blurRadius={28}` sull'ambient layer opzionale di `HomeHero` per Regola 27).
- **Nuovi token semantici in `ThemeColors` (`src/theme/unistyles.ts`)**:
  - `surfaceGlass`: `'rgba(255, 255, 255, 0.05)'` (temi dark) / `'rgba(0, 0, 0, 0.04)'` (temi light)
  - `surfaceGlassElevated`: `'rgba(255, 255, 255, 0.09)'` (dark) / `'rgba(0, 0, 0, 0.08)'` (light)
  - `borderSubtle`: `'rgba(255, 255, 255, 0.12)'` (dark) / `'rgba(0, 0, 0, 0.10)'` (light)
  - `primaryTint`: calcolato dinamicamente tramite helper `hexToRgba(primary, 0.15)` nei preset statici e dentro `applyThemeColors()`, `applyCustomColors()` e `resetThemeToDefaults()` (mantenendo intatti i 6 ruoli di `ColorCustomizerModal`)
  - `scrimStart` / `scrimMid` / `scrimEnd` / `scrimStrong` / `textOnPrimary` / `chapterOpening` / `chapterRecap` / `chapterEnding` / `chapterPostCredits` (per azzerare le 66 `rgba` hardcoded e risolvere il bug `ORCHID_LIGHT_COLORS` in `AnimeCard`)
- **Invarianza obbligatoria**: `oledTheme.colors.background = '#000000'`, `lightTheme.colors.background = '#FFFFFF'`, `focusRing` (`#FFFFFF` su OLED, `#000000` su Light) e `focusCard` (`#1C1C1C` / `#E2E2E2`) restano **inalterati** come richiesto da `AGENTS.md` e dai contract test.

---

## 2. Audit Impostazioni (`KuroTV_T` vs `_KuroTV_M_ref`) & Rimozione Qualità Video

### 2.1 Confronto Strutturale: Hub & Spoke Mobile vs Schermata Unica TV

`_KuroTV_M_ref` ([`app/(tabs)/settings.tsx`](file:///home/g4s/VSCode/KuroTV_T/_KuroTV_M_ref/app/(tabs)/settings.tsx#L253-L489)) adotta un modello **Hub & Spoke**:
1. Una `hubHeroCard` inline in testata (avatar circolare `48×48` in [`settings.styles.ts`](file:///home/g4s/VSCode/KuroTV_T/_KuroTV_M_ref/src/components/settings/settings.styles.ts#L1006-L1014), stato sync, pulsante rapido `ACCEDI`/`CAMBIA`, banner update inline se presente).
2. Un elenco verticale compatto di righe `SettingsCategoryRow` (`APPARENZA`, `PLAYER`, `SINCRONIA`, `MYANIMELIST`, `DOWNLOAD`, `SORGENTE`, `CRONOLOGIA`, `APPLICAZIONE`) che aprono sub-route dedicate (`/settings/appearance`, `/settings/playback`, `/settings/sync`, `/settings/source`, `/settings/history`, `/settings/about`, `/settings/downloads`).

Su `KuroTV_T`, **`AGENTS.md` (Regola 21 / Regola 31 e Architettura 3-Tier) vieta esplicitamente di frammentare `src/screens/settings/` in sub-route `/settings/*`**. Tuttavia è possibile importare tutta l'eleganza e la compattezza visiva di Mobile **raggruppando le 10 card attuali in 5 pannelli glass compatti** nella pagina unica, con controlli più snelli e separatori `1px` `borderSubtle`:

| # | `KuroTV_T` Attuale (10 Card Piatte) | `_KuroTV_M_ref` | Proposta Rework Compatta TV (5 Gruppi Glass, zero `/settings/*`) |
|---|---|---|---|
| **1** | `KuroSyncSection` (card grande 4 `infoCell` + bottoni `minWidth: 210`) | `hubHeroCard` (`avatar 48×48`) + `settings/sync.tsx` (`SyncSettingsCard`) | **GRUPPO 1 — `SINCRONIA & ACCOUNT`**: banner profilo compatto stile `hubHeroCard` (avatar `44×44`, stato/profilo/server su una riga, pulsanti compatti `height: 38, minWidth: 156`) + divider `1px borderSubtle` + `<MalSection key="mal" />` compattato nello stesso contenitore. |
| **2** | `MalSection` (card intera separata) | `MalSyncSummaryCard` dentro `settings/sync.tsx` | Accorpata nel **GRUPPO 1 (`SINCRONIA & ACCOUNT`)**. |
| **3** | `AppearanceSection` (`52×52` bottoni tema + 6 `roleCard` alte `78px` + input HEX) | `settings/appearance.tsx` (`ThemeSettingsCard`: preset `54×54` + inverti) | **GRUPPO 2 — `ASPETTO`**: bottoni preset compatti `42×42` (`minHeight: 54`), `customThemeCellWrapper` alto `44px`, 6 `roleCard` alte `62px` (`rolesRow.minHeight: 72`) solo quando `Custom` è aperto. |
| **4** | `QualitySection` (`Auto/360p/480p/720p/1080p`) | **Assente su Mobile** (`settings/playback.tsx` ha solo AniSkip + TapDelay) | **RIMOSSA COMPLETAMENTE** da Settings e Player. |
| **5** | `AniSkipSection` (2 `stepperRow` alti `88px` + toggle) | `settings/playback.tsx` (`AniSkip` + `buttonDuration` + toggle; niente `TapDelay` su TV) | **GRUPPO 3 — `PLAYER & RICERCA`**: `<AniSkipSection />` (stepper `minHeight: 62`, item `minHeight: 50`) + divider `1px borderSubtle` + `<SearchSection />` compattata nello stesso pannello. |
| **6** | `SearchSection` (3 `stepperRow` alti `88px`) | Integrata in `HomeSearchHeader` su Mobile | Accorpata nel **GRUPPO 3 (`PLAYER & RICERCA`)**. |
| **7** | `MirrorSection` (pillole + input dominio custom) | `settings/source.tsx` (`SourceSettingsCard`) | **GRUPPO 4 — `SORGENTE, CRONOLOGIA & ARCHIVIO`**: pannello unico stile righe Mobile con `<MirrorSection />` (pillole `height: 36`) + divider + `<RetentionSection />` + divider + `<StorageSection />` su righe `height: 40`. |
| **8** | `RetentionSection` (timeline `88px` + cestino) | `settings/history.tsx` (2 slider `RETENTION_STEPS` + `SEARCH_RETENTION_STEPS` + 2 clear) | Accorpata nel **GRUPPO 4 — CONFERMATA doppia timeline**: espone sia `CRONOLOGIA VISIONI` (`historyRetentionDays`) sia `CRONOLOGIA RICERCHE` (`searchHistoryRetentionDays`, con `SEARCH_RETENTION_STEPS`: `OFF/-1`, `30GG`, `60GG`, `90GG`, `ILLIMITATA/0`) e relativi clear protetti da `<TVConfirmModal>`. |
| **9** | `StorageSection` (`Svuota Cache` / `Reset Dati App`) | `settings/history.tsx` / `about.tsx` | Accorpata nel **GRUPPO 4**. |
| **10** | `UpdaterSection` (`cardSection` > `versionCard` con doppia cornice!) | Banner in `settings.tsx` + `settings/about.tsx` *(nessun toggle canale OTA)* | **GRUPPO 5 — `APPLICAZIONE & AGGIORNAMENTI`**: eliminato doppio contenitore (`cardSection` esterno rimosso $\rightarrow$ singola card glass `borderSubtle`, header `vX.Y • BUILD N` + bottone `height: 40, minWidth: 156`, changelog `maxHeight: 130`; nessun toggle OTA inesistente). |
| — | *Esclusa* | `settings/downloads.tsx` | **Non presente su TV** (`AGENTS.md` Regola 29). |

*Guadagno stimato*: riduzione di ~**42%** dell'altezza verticale totale di `SettingsScreen`, passaggio da `padding: 24` + `iconCircle: 42` + `stepperRow: 88` a pannelli glass con `padding: 14`, icone inline `20px` e righe `38–62px`. Va inoltre eliminato lo stile morto `manifestUrl*` (`settings.styles.ts:987-1031`).

---

### 2.2 Analisi d'Impatto: Rimozione Qualità Video

1. **UI Settings**:
   - Eliminare [`src/screens/settings/components/QualitySection.tsx`](file:///home/g4s/VSCode/KuroTV_T/src/screens/settings/components/QualitySection.tsx) e rimuovere l'export in [`src/screens/settings/components/index.ts`](file:///home/g4s/VSCode/KuroTV_T/src/screens/settings/components/index.ts#L7).
   - Rimuovere import, `handleSelectQuality` e `<QualitySection>` in [`src/screens/settings/index.tsx`](file:///home/g4s/VSCode/KuroTV_T/src/screens/settings/index.tsx#L16-L705).
2. **Player (`src/screens/player/`) & Scraper (`video.parser.ts`)**:
   - In [`src/screens/player/helpers.ts`](file:///home/g4s/VSCode/KuroTV_T/src/screens/player/helpers.ts): aggiungere la funzione pura `resolveBestStreamUrl(videoSource: DirectVideoSource | null | undefined): string | null`:
     - Filtra `videoSource.qualities` mantenendo solo URL validi (`/^https?:\/\//i`).
     - Se esistono **più varianti valide** ($\ge 2$, es. HLS multi-risoluzione o MP4 multi-variante), seleziona **sempre la massima offerta** (ordinando per risoluzione numerica decrescente, gestendo `4K` $\rightarrow$ `2160` e `1080p60` $\rightarrow$ `1080`, con tie-breaker su `BANDWIDTH`).
     - Altrimenti (0 o 1 variante valida, o URL non validi) esegue il fallback sicuro su `videoSource.url`.
   - In [`src/services/scraper/parsers/video.parser.ts`](file:///home/g4s/VSCode/KuroTV_T/src/services/scraper/parsers/video.parser.ts#L55-L86): estendere `parseHlsMasterPlaylist` per estrarre `BANDWIDTH=(\d+)` come tie-breaker secondario nell'ordinamento decrescente (preservando `.quality = "Auto"` quando manca `RESOLUTION=`, per compatibilità con `tests/video-parser.test.ts`).
   - **Gestione Audio Demuxato HLS (`#EXT-X-MEDIA:TYPE=AUDIO`) — CONFERMATA**: in `resolveVideoSource` (`video.parser.ts`) rilevare la presenza di `#EXT-X-MEDIA` nel master manifest (`hasDemuxedAudio: /#EXT-X-MEDIA:/i.test(response)` su `DirectVideoSource` in [`src/types/scraper.ts`](file:///home/g4s/VSCode/KuroTV_T/src/types/scraper.ts#L28)): quando `hasDemuxedAudio === true`, `resolveBestStreamUrl()` restituisce sempre `videoSource.url` (master playlist) affinché ExoPlayer mantenga le tracce audio separate; negli altri casi con $\ge 2$ varianti valide restituisce sempre la variante massima offerta.
   - In [`src/screens/player/index.tsx`](file:///home/g4s/VSCode/KuroTV_T/src/screens/player/index.tsx): rimuovere `selectedQualityUrl` (`L131, 729, 1030`), `handleSelectQuality` (`L1042-1055`), sostituire `activeStreamUrl` (`L797-806`) con `resolveBestStreamUrl(videoSource)`, e rimuovere tutte le 12 prop morte passate a `<PlayerQuickControls>` (`L2034-2055`), portando [`PlayerQuickControls.tsx`](file:///home/g4s/VSCode/KuroTV_T/src/screens/player/components/PlayerQuickControls.tsx#L17-L34) alla sola interfaccia `{ visible, playbackRate, onClose, onSelectPlaybackRate }` e rinominando `quickQualityBtn` $\rightarrow$ `quickRateBtn` (con pulizia degli stili morti `quickActionBtn`/`quickServerBtn` in `player.styles.ts:712-727`).
3. **`AppStorage` & `SyncManager` (Compatibilità Cloud & Mobile)**:
   - Verifica diretta: **anche `_KuroTV_M_ref`** ([`_KuroTV_M_ref/src/services/storage/app-storage.ts`](file:///home/g4s/VSCode/KuroTV_T/_KuroTV_M_ref/src/services/storage/app-storage.ts#L183-L731), `sync-manager.ts:1404`, `sync/types.ts:100`) **mantiene `preferredQuality: 'auto'` nello schema `AppSettings`, `DEFAULT_SETTINGS`, `sharedKeys` e `SharedSettings`**, pur non avendo alcuna UI qualità!
   - **Decisione consigliata**: mantenere `preferredQuality: 'auto'` in [`src/services/storage/index.ts`](file:///home/g4s/VSCode/KuroTV_T/src/services/storage/index.ts#L138-L711), [`src/services/sync/types.ts`](file:///home/g4s/VSCode/KuroTV_T/src/services/sync/types.ts#L20) e [`src/services/sync/sync-manager.ts`](file:///home/g4s/VSCode/KuroTV_T/src/services/sync/sync-manager.ts#L1483), marcando `getPreferredQuality`/`setPreferredQuality` `@deprecated` (non letti dal Player). Questo garantisce compatibilità al 100% con `_KuroTV_S_ref` D1, `_KuroTV_M_ref` e i test `storage.test.ts`, `p0-2-kurosync.test.ts`, `tier2-boundaries.test.ts`.
4. **Suite test impattate dalla rimozione**:
   - `tests/settings-modular.test.ts` (`L7-28, 317`)
   - `tests/theme.test.ts` (`L27, 424-530, 737-754, 934, 945`)
   - `tests/e2e-requirements/tier1-features.test.ts` (`L93`)
   - `tests/player.test.ts` (`L905-906`)
   - `tests/player-exit-enhancements.test.ts` (`L75`)

---

## 3. Audit per Componenti Condivisi e Schermate

### 3.1 Componenti Condivisi (`src/components/*` e `src/app/_layout.tsx`)

| Componente | Stato Attuale Sovradimensionato / Bug | Snellimento Proposto (CAPS + Monospace + Glass) |
| :--- | :--- | :--- |
| **`TVFocusable`** (`tv-focusable.tsx`) | `scale: 1.05` fisso (`L110`) per ogni box anche larghi. | Aggiungere prop opzionale `focusScale?: number` (default `1.05` invariato) per usare `1.03` su banner/hero larghi. |
| **`TVButton`** (`tv-button.tsx`) | `wrapperLg` `minWidth: 190, minHeight: 54`; `wrapperMd` `minWidth: 160, minHeight: 46`; `sizeIcon: 52×52`; testi `13/15/16` senza `fontFamily`. | `sm: 32, md: 38 (minW 136), lg: 42 (minW 160), icon: 40×40`; testi `11/12/13` con `fontFamily` monospace (`minWidth: 160` su `lg` preserva `ui-components.test.ts:95`). |
| **`TVBadge`** (`tv-badge.tsx`) | `textSm: 10, textMd: 12`, nessun `fontFamily`, sfondi solidi `surfaceSubtle`. | `fontFamily` monospace, `textSm: 9.5, textMd: 11`, padding `6×2` / `8×3`, variante subtle/default su `surfaceGlass` + `borderSubtle`. |
| **`ScreenHeader`** (`header.tsx`) | `marginBottom: 32` (`theme.spacing.xl`), legge solo `fontSize`/`lineHeight` senza `fontFamily` né `letterSpacing`. | `marginBottom: theme.spacing.md (12)` (`-20 dp` verticali), propagare `fontFamily` e `letterSpacing` da `theme.typography`. |
| **`TVSidebar`** (`tv-sidebar.tsx`) | `COLLAPSED_WIDTH: 76`, `EXPANDED_WIDTH: 260`, `navItem.height: 52`, `brandHeight: 52 → 138`, `navLabel: 16`, 8 voci verticali, stile morto `brandRow` (`L301`). | `COLLAPSED_WIDTH: 72`, `EXPANDED_WIDTH: 216`, `navItem.height: 42`, `brandHeight: 44 → 108` (preservato `#000000` OLED), `navLabel: 12.5` monospace. Tutte le 8 voci stanno comodamente in `540 dp`. |
| **`AnimeCard`** (`anime-card.tsx`) | Default `200×300`; **bug doppio anello** (`innerContainer` con `borderWidth: 2` senza `noOuterBorderFocused`); `title: 15/20lh` senza `fontFamily`; 9 `rgba` + hex-sniffing light rotto su `ORCHID_LIGHT`. | Fix `noOuterBorderFocused` + `borderWidth: 0` outer; default `155×230` (aggiornando `tier1-features.test.ts:192`); `title: 11.5/15lh`, `badge: 9` monospace; gradienti via token `scrim*`. |
| **`TVConfirmModal` & `ExitModal`** | `maxWidth: 520` / `480`, `iconCircle: 64×64`, `padding: 32`, `title: 22`, **manca `textTransform: 'uppercase'` e `fontFamily`**. | Aggiungere `textTransform: 'uppercase'` + `fontFamily`, `maxWidth: 420–440`, `iconCircle: 46×46`, `padding: 20`, `borderWidth: 1` `borderSubtle`. |
| **`UpdateModal`** (`update-modal.tsx`) | `maxWidth: 720`, `borderWidth: 2`, `changelog: maxHeight 180`, manca `fontFamily`. | `maxWidth: 600`, `padding: 20`, `borderWidth: 1` `borderSubtle`, `iconBadge: 40×40`, `changelog: maxHeight 140`, `fontFamily` monospace. |
| **`TVEmptyState` & `_layout.tsx`** | `TVEmptyState`: `paddingVertical: 80`, no `fontFamily`. `syncHudBanner`: no `fontFamily` né `uppercase` su `syncHudText`. | `TVEmptyState`: `paddingVertical: 44`, `fontFamily` monospace (riuso anche in `Favorites` e `History`). `_layout.tsx`: `syncHudText` `11pt` `uppercase` + monospace, banner compatto `surfaceGlassElevated`. |

### 3.2 Schermate (`src/screens/*`) e Skeletons

| Schermata | Criticità Attuali (`960×540 dp`) | Snellimento Proposto |
| :--- | :--- | :--- |
| **`HomeScreen`** (`src/screens/home/`) | `adaptedCoverContainer: height 430 / maxHeight 450` (83% di `540 dp`); titolo Hero `34→16`; `heroSynopsis: 15/22`; 3 bottoni `minWidth: 190`; `sliderMiniCard: 140×80`; `HomeCarouselRow: 190×280` (`minHeight: 335`); `ContinueWatching: 250×145`; `HomeSkeleton` (`210×118`, `180×265`). | `adaptedCoverContainer: height 295 / maxHeight 310`; titolo `26→13`; `heroSynopsis: 12/17`; bottoni `minWidth: 148, height: 38, fontSize: 12`; `sliderMiniCard: 118×66` (`height: 80`); `HomeCarouselRow: 150×220` (`carouselRow.height: 238`, `minHeight: 268`); `ContinueWatching: 206×116` (`continueRow.height: 130`); `HomeSkeleton` sincronizzato 1:1. |
| **`DetailScreen`** (`src/screens/detail/`) | `leftPanel: 42%`; `posterContainer: 130×185`; `getDetailTitleFontSize: 36→16`; `getEpisodeTitleFontSize: 22→12`; `synopsisText: 15/22`; bottoni azione `52×52` (`minHeight: 68`); `trailerNoticeText` senza `uppercase`; `batchSideButtonInner` `rgba`; `DetailScreenSkeleton` hardcoda `68×52` e griglia `180+12`. | `leftPanel: 40%`; `posterContainer: 108×154`; `getDetailTitleFontSize: 26→13`; `getEpisodeTitleFontSize: 18→10`; `synopsisText: 12/17`; bottoni `42×42` (`minHeight: 52`); `rightPanelTitle: 18`; `trailerNoticeText` + `uppercase`; `batchSideButtonInner` su `surfaceGlass`/`surfaceGlassElevated`; `DetailScreenSkeleton` e `DetailCoverModal` allineati + monospace. |
| **`ScheduleScreen`** (`src/screens/schedule/`) | `heroFocusable.height: 196` (`minHeight: 220`); `heroPosterBox: width 146`; `heroTitle: 24`; `heroSubtitle: 13` e `centerStateSubtitle: 13` **no uppercase**; `dayPillFocusable: minWidth 142, height 62` (`daysRow.minHeight: 92`). | `heroFocusable.height: 142` (`minHeight: 158`); `heroPosterBox: 98`; `heroTitle: 18`; `heroSubtitle` & `centerStateSubtitle` **+ `uppercase`** (`11pt`); `dayPillFocusable: minWidth 112, height 46` (`daysRow.minHeight: 66`); `cardTitle: 11.5`; tutto monospace. |
| **`UpcomingScreen`** (`src/screens/upcoming/`) | `TARGET_CARD_WIDTH = 180`, `GRID_GAP = 16` (3–4 colonne su `960 dp`); `paginationButton.minWidth: 200`; `centerStateSubtitle` **no uppercase**. | `TARGET_CARD_WIDTH = 148`, `GRID_GAP = 14` (**5 colonne** su `960 dp` con `screenHorizontal: 32`, ~`149×219 dp`); `paginationButton.minWidth: 156`; `centerStateSubtitle` **+ `uppercase`**; tutto monospace. |
| **`SearchScreen`** (`src/screens/search/`) | `keyboardColumn: width 380` + `paddingLeft: 32` + `screenHorizontal: 56` lasciano solo `400 dp` alla griglia (`cardWidth = 85 dp`!); `searchBarButton.minWidth: 180` affiancato dal pulsante `"FILTRI"` + `SearchFiltersModal` superflui su TV; `resultsTitle: 26`; `suggestionChip.height: 48`; `SearchResultsSkeleton` duplicato con `380, chunkSize=4, GAP=20`. | `keyboardColumn: width 340` (`paddingH: 14`), `resultsColumn.paddingLeft: 20`, `screenHorizontal: 32` (**`+92 dp`** alla griglia risultati!); **rimozione completa filtri UI TV** (`SearchFiltersModal.tsx`, `search-filter-options.ts`, pulsante `"FILTRI"` e stili `filter*`), lasciando la barra di ricerca intera sopra la tastiera; `resultsTitle: 18`; `suggestionChip.height: 40` (`minHeight: 48`); `historyChip.height: 34` (`minHeight: 44`); tutti i 4 profili di `SearchVirtualKeyboard` + `SearchResultsSkeleton` riallineati con formula headroom. |
| **`FavoritesScreen`** (`src/screens/favorites/`) | `TARGET_CARD_WIDTH = 180`; stato vuoto duplicato custom invece di `<TVEmptyState>`, affetto da **bug doppio focus border** su `emptyCta`. | `TARGET_CARD_WIDTH = 148`, `GAP = 14` (**5 colonne** su `960 dp`), sostituzione blocco custom vuoto con `<TVEmptyState>` (chiave statica `favorites-grid` e `alignInGrid` preservati). |
| **`HistoryScreen`** (`src/screens/history/`) | Lista 1D verticale con `card.height: 86`, thumb `90×58`, `animeTitle: 16`, `progressBar: 200`, e stato vuoto duplicato custom con **bug doppio focus border**. | `card.height: 66`, thumb `74×46`, `animeTitle: 13`, `episodeText: 11`, `dateText: 10`, `progressBar.width: 150`, monospace; rimozione stato vuoto custom in favore di `<TVEmptyState>` (chiave statica `key="history-list"` preservata). |
| **`PlayerScreen`** (`src/screens/player/`) | `topHeaderGradient: 110`; `animeTitleText: 32`; `playPauseButton: 52×52`; `PlayerEpisodesDrawer` (`minHeight: 440` = 81% schermo, `drawerEpCard: 220×145`, `CARD_SLOT: 236`, `scrollView: 165`); `PlayerQuickControls` con 12 dead props + `quickQualityBtn`; `countdownModal: minWidth 460, padding 48`; `skipPromptPill` & `helpers.ts` con hex/rgba hardcoded. | `topHeaderGradient: 84`; `animeTitleText: 20→14`; `playPauseButton: 44×44`; `Drawer`: `minHeight: 315` (58% viewport), `previewSection: 88`, `drawerEpCard: 184×104`, **`CARD_SLOT = 196`**, `drawerEpisodesRow.minHeight: 116`, `drawerScrollView.height: 122`; `PlayerQuickControls` ripulito (`quickRateBtn minWidth: 104`); `countdownModal: minWidth 380, padding 24`; token semantici su `skipPromptPill` e capitoli `helpers.ts`. |

---

## 4. Mappa dei Vincoli `AGENTS.md` da Preservare & Contract Tests Impattati

| Regole `AGENTS.md` | Vincolo Architetturale Inviolabile durante il Rework | Contract Test da Preservare o Aggiornare Coerentemente |
| :--- | :--- | :--- |
| **R1–R3 (Navigazione & LRUD)** | Solo D-Pad, `<TVScreen>`, `<TVFocusable>`, zero `FlashList`/`FlatList` su caroselli TV, `key` dinamica sul wrapper verticale condizionale in Home (`cw`/`nocw`) e Schedule (`dayId`). | `tests/spatial-navigation.test.ts`, `tests/home-modular.test.ts:214-219`, `tests/p1-3-p1-4-review-lrud.test.ts:151` |
| **R4 (Formula Headroom & Clearance)** | `minHeight >= itemHeight * focusScale + 6px`, `overflow: 'visible'`, padding laterale sicuro `>= 12px` su ogni riga orizzontale. | `tests/theme.test.ts:391-396,988-1010`, `tests/player-modular.test.ts:319-340`, `tests/detail-modular.test.ts:453-485`, `tests/p1-3-p1-4-review-lrud.test.ts:121-148,275-284`, `tests/p2-1-upcoming-trailer.test.ts:268`, `tests/search-modular.test.ts:302-330`, `tests/user-fixes-four-points.test.ts:171-182,241-280` |
| **R5–R6 (Tasto Back & Keyevent)** | Unico `BackHandler` in `src/components/tv-screen.tsx`; deduplica hardware keyevent in `_layout.tsx` + `MainActivity.kt`. | `tests/p0-1-fixes.test.ts`, `tests/spatial-navigation.test.ts:326-349`, `tests/player-exit-enhancements.test.ts:128-246` |
| **R7–R8 (Anti-Jitter 2px & Doppi Anelli)** | `borderWidth: 2` costante in idle sugli elementi focusabili TV; `noOuterBorderFocused` (`borderWidth: 0, shadowOpacity: 0, elevation: 0`) se l'inner disegna il bordo; `minWidth` sufficiente su bottoni TV. | `tests/ui-components.test.ts:93-100`, `tests/settings-modular.test.ts:270-305`, `tests/theme.test.ts:711-734`, `tests/detail-modular.test.ts:406-425,488-495`, `tests/player-modular.test.ts:341-358`, `tests/home-modular.test.ts:268-286`, `tests/e2e-requirements/tier1-features.test.ts:427-437` |
| **R9–R10 (Griglie 2D & Detail)** | `alignInGrid` su griglie 2D; batching da 20 episodi, `batchTabsScrollView` (`flex: 0, overflow: 'visible'`), `batchSideButton`/`Placeholder` simmetrici (`sideButtonsOffset`), `episodeCardFallback` + `minimumFontScale={0.4}`. | `tests/detail-modular.test.ts:152-263,550-810`, `tests/theme.test.ts:840-925`, `tests/skeleton.test.ts:299-309` |
| **R11–R15 (Player OSD, Drawer & Quick Controls)** | Auto-hide OSD `4s`, Drawer lazy persistent mount con `key="drawer-vertical-container"` statica, finestra copertine `±4`, cache `<= 50`, quick controls **monoriga** sola velocità con chiusura immediata su D-Pad GIÙ. | `tests/player-drawer-optimization.test.ts:1-288`, `tests/player-modular.test.ts:171,320-364`, `tests/player-exit-enhancements.test.ts:19-83`, `tests/player.test.ts:831-912` |
| **R16 (Reattività Temi & Chiavi Statiche)** | Divieto assoluto di `key` dinamiche con `themeRevision` / `rt.themeName`; `useUnistyles()` + `void rt.themeName`. | `tests/theme.test.ts:927-986`, `tests/p2-1-upcoming-trailer.test.ts:318` |
| **R17–R20 (Search Manuale, Brand OLED, Sidebar, Loader)** | `searchBarTrigger` unito in manuale; `brandWrapper` `#000000` OLED; `cleanPath` + `index === activeIndex` in `TVSidebar`; `loadingContainerFocused` `scale: 1, borderWidth: 0`. | `tests/startup-sidebar-search-fixes.test.ts:1-262`, `tests/spatial-navigation.test.ts:252-345`, `tests/e2e-requirements/tier1-features.test.ts:710-724` |
| **R21–R32 & Architettura 3-Tier** | Unico `StyleSheet.create` in `<screen>.styles.ts`, zero `StyleSheet.create` e zero colori hardcoded nei `components/*`, zero `Alert.alert`, zero `node:*`, **nessuna sub-route `/settings/*`**, nessun Download su TV, purezza `#000000` OLED e `#FFFFFF` Light. | `tests/p1-3-mal.test.ts:436-446`, `tests/p1-4-schedule-search-removal.test.ts:176-179`, `tests/ui-components.test.ts:133-168`, `tests/skeleton.test.ts:235-260`, `tests/theme.test.ts:583-597` |

---

## 5. Decisioni Confermate & Gate di Verifica (`2026-12-01`)

Tutte le questioni aperte sono state risolte e recepite sia in [`AGENTS.md`](file:///home/g4s/VSCode/KuroTV_T/AGENTS.md) sia nel [Piano Operativo UI Rework](./2026-12-01-piano-rework-ui.md):

1. **Stream HLS con audio demuxato (`#EXT-X-MEDIA:TYPE=AUDIO`) — CONFERMATA:** `resolveVideoSource()` segnala `hasDemuxedAudio?: boolean` su `DirectVideoSource` quando il master manifest contiene `#EXT-X-MEDIA`. `resolveBestStreamUrl()` preserva sempre il master manifest (`videoSource.url`) se `hasDemuxedAudio === true`, evitando la perdita dell'audio su ExoPlayer; in assenza di audio demuxato e con $\ge 2$ varianti valide, sceglie sempre la variante massima offerta.
2. **Esposizione `searchHistoryRetentionDays` in Impostazioni (Gruppo 4) — CONFERMATA:** `RetentionSection` integrerà entrambi gli slider di conservazione (`CRONOLOGIA VISIONI` + `CRONOLOGIA RICERCHE` con `SEARCH_RETENTION_STEPS`: `OFF/-1`, `30GG`, `60GG`, `90GG`, `ILLIMITATA/0`) e i rispettivi pulsanti di svuotamento protetti da `<TVConfirmModal>`, in piena parità con `_KuroTV_M_ref/app/settings/history.tsx` e `SyncManager`.
3. **Verifica visiva obbligatoria su `960×540 dp` & temi Light — CONFERMATA:** al termine dello **Step 0** e dello **Step 8**, eseguire controllo visivo su emulatore Android TV / dispositivo reale per validare la resa monospace uppercase a 3 metri e il contrasto di `surfaceGlass` / `borderSubtle` sugli sfondi chiari (`light`, `PIKACHU_LIGHT`: `#FFFBEB`, `ORCHID_LIGHT`: `#E9EDF0`, `RAINBOW_LIGHT`: `#FAFEDD`).
4. **Esclusione Filtri di Ricerca su TV — CONFERMATA (`2026-12-01`):** i filtri avanzati UI (`SearchFiltersModal.tsx`, `search-filter-options.ts`, pulsante `"FILTRI"` in `SearchVirtualKeyboard.tsx`) sono eccessivi per Android TV e vanno rimossi nello Step 6, mantenendo solo barra ricerca, tastiera virtuale, `SearchHistoryChips` e `SearchSuggestions` (preservando il parser `search.parser.ts` a livello servizio).
