# 🤖 AGENTS.md — Regole & Standard di Progetto per Agenti AI

Questo documento stabilisce le regole architetturali, i vincoli e le convenzioni inderogabili per qualsiasi agente AI o sviluppatore che lavora sul codebase **KuroTV**.

---

## 🎯 1. Filosofia di Progetto: TV-First & Leanback

KuroTV è un'applicazione concepita **esclusivamente per Android TV e schermi da salotto**. Non è un'app mobile adattata.

### Regole Tassative di UX & Navigazione TV
1. **Nessun Touch o Cursore**:
   - L'interfaccia risponde **solo** agli eventi del telecomando TV (Frecce Direzionali D-Pad, OK/Select, Back, Play/Pause) o tastiera equivalente su emulatore/PC (Frecce, Enter, Esc).
   - Non introdurre gesti touch, swipe o assunzioni su puntatori mouse.
2. **Navigazione Spaziale Bidimensionale & Divieto Virtualizzazione su Caroselli**:
   - Ogni componente interattivo deve essere incapsulato in `<TVFocusable>` o registrato con `react-tv-space-navigation`.
   - Raggruppare sempre gli elementi in righe (`SpatialNavigationView direction="horizontal"`) o colonne (`direction="vertical"`).
   - **Mai virtualizzare caroselli o righe orizzontali TV con `FlashList` o `FlatList`**: i nodi virtualizzati fuori schermo non esistono nello spatial graph, impedendo a `react-tv-space-navigation` di calcolare i movimenti e bloccando la navigazione orizzontale. Usare sempre `SpatialNavigationScrollView horizontal` + `SpatialNavigationView direction="horizontal"` con rendering diretto (es. `.slice(0, 25)`).
   - Ogni schermata deve essere racchiusa nel wrapper radice `<TVScreen>` per gestire l'attivazione automatica del focus root.
3. **Registrazione Nodi LRUD & Gestione Contenitori Dinamici**:
   - In `@bam.tech/lrud` / `react-tv-space-navigation`, i nodi registrati dinamicamente senza un contenitore esplicito vengono accodati in fondo all'albero di navigazione.
   - Quando una riga o sezione orizzontale è condizionale (es. "Continua a guardare" o cronologia), racchiudere **tutte le righe della schermata** all'interno di un contenitore verticale esplicito `<SpatialNavigationView direction="vertical">` dotato di una `key` dinamica che ne rifletta lo stato (es. `key={`home-rows-container-${continueWatching.length > 0 ? "cw" : "nocw"}`}`).
   - Questo forza la rimozione e re-inizializzazione del sotto-albero LRUD nell'esatto ordine visivo dall'alto verso il basso, impedendo al cursore D-Pad di saltare sezioni dinamiche durante lo scorrimento verticale.
4. **Headroom, Focus Scaling (1.05x) & Clearance di Taglio Bordi**:
   - **Headroom per Caroselli Orizzontali**: I componenti con animazione di focus scaling (`scale: 1.05`) aumentano le dimensioni fisiche al focus. Nei caroselli orizzontali (`SpatialNavigationScrollView horizontal`), l'altezza o `minHeight` del contenitore (`carouselScrollView`, `carouselRow`) deve soddisfare rigorosamente la formula:
     $$\text{minHeight} \ge \text{itemHeight} \times 1.05 + 6\text{px}$$
     *(Es. card da 280px $\rightarrow$ 294px al focus $\rightarrow$ contenitore `minHeight: 300px`)*. Un contenitore troppo basso (es. 255px) forza ricalcoli di layout ad ogni pressione orizzontale D-Pad, provocando salti verticali incontrollati della visuale della schermata.
   - **Clearance ai Bordi dello Schermo**: Mantenere sempre `overflow: 'visible'` nei contenitori di scorrimento orizzontale e un padding laterale di sicurezza (almeno `12-16px`), evitando che la prima card a sinistra o l'ultima a destra subiscano il taglio del focus ring o dell'ombra.
5. **Gestione Centralizzata Tasto Back & Esc (`<TVScreen onBack={...}>`)**:
   - La gestione dell'uscita/ritorno deve essere unificata e a sorgente singola.
   - **Mai registrare listener `BackHandler.addEventListener` o `window.addEventListener('keydown')` autonomi nei singoli componenti o schermate** quando sono avvolti in `<TVScreen>`.
   - Utilizzare sempre la prop `onBack={handleBack}` di `<TVScreen>`. `<TVScreen>` unifica `hardwareBackPress` (Android) e tasto `Escape` (Web/Desktop), deduplica gli eventi ed evita chiamate multiple contemporanee (come chiudere il video player e uscire involontariamente da due schermate contemporaneamente).
6. **Gestione Eventi Hardware Telecomando (`MainActivity.kt` & `_layout.tsx`)**:
   - **Deduplicazione Keyevent**: I telecomandi Android TV emettono eventi hardware `ACTION_DOWN` e `ACTION_UP`. In `_layout.tsx` gli eventi devono essere deduplicati in un unico listener globale `DeviceEventEmitter.addListener('onHWKeyEvent')` che inoltra all'abbonato attivo in cima allo stack (`subscribers[subscribers.length - 1]`). Mai registrare contemporaneamente `TVEventHandler` e `DeviceEventEmitter` per evitare salti multipli (es. da 1 a 4 posizioni).
   - **Integrità Tasti di Sistema**: In `MainActivity.kt`, i tasti D-pad e multimediali consumano l'evento sulla root view (`return true`), mentre `KEYCODE_BACK`, `KEYCODE_VOLUME_UP`, `KEYCODE_VOLUME_DOWN` e `KEYCODE_VOLUME_MUTE` devono sempre essere delegati a `super.dispatchKeyEvent(event)`.
   - **Back Handler su Tab Secondarie**: Poiché `TVSidebar` naviga via `router.replace(route)`, `<TVScreen withSidebar>` intercetta il tasto Back quando `pathname !== '/'` reindirizzando alla Home (`/`) per impedire l'uscita accidentale dall'app.
7. **Offsets di Scorrimento e Titoli di Sezione**:
   - Configurare sempre `offsetFromStart` sufficientemente ampio (minimo `110-120px` in schermate con scroll verticale come Home e Impostazioni) per garantire che i titoli di sezione non vengano tagliati o scorrano fuori dallo schermo quando una card prende il focus.
   - Sull'Hero in testata, usare `additionalOffset={1000}` su `<TVFocusable>` per ancorare la vista a `y = 0` ed evitare scroll indesiderati verso il basso.
8. **Focus Feedback Evidente, Bordo Focus 2px & Prevenzione Doppi Anelli**:
   - Lo stato `:focused` deve essere chiaramente distinguibile a 3 metri di distanza dallo schermo:
     - Scala aumentata (es. `scale: 1.05` con Reanimated spring).
     - Bordo focus ring ad alto contrasto da 2px (`theme.colors.focusRing`).
     - Elevazione/ombra netta `#000000` (shadowOpacity 0.35, shadowRadius 4) e background differenziato (`theme.colors.focusCard`). Mai usare bagliori sfocati o `focusGlow`/`focusRing` come `shadowColor`.
   - **Prevenzione Salti di Layout (Sub-pixel Jitter)**: Gli elementi interattivi devono avere `borderWidth: 2` anche nello stato non a fuoco (con `borderColor: 'transparent'` o colore bordo base) per mantenere costante il box-model ed evitare micro-spostamenti (0.5px - 1px) all'acquisizione del focus.
   - **Divieto Anelli Concentrici Sdoppiati (`noOuterBorderFocused`)**: Se un pulsante o elemento figlio renderizza già il proprio bordo o background evidenziato al focus (es. `roleCardInner`, `wrenchButtonInner`, tasti virtuali della tastiera a schermo o schede con padding interno), passare `focusedStyle={styles.noOuterBorderFocused}` (`borderWidth: 0, backgroundColor: 'transparent'`) a `<TVFocusable>` e impostare `borderWidth: 0, borderColor: 'transparent'` sul contenitore esterno per evitare l'antiestetico sdoppiamento del bordo focus.
   - **Larghezza Minima Pulsanti in TVFocusable**: L'inner container di `<TVFocusable>` imposta `width: '100%'`. Nei layout orizzontali flex, i bottoni di azione (es. "RIPRODUCI", "PREFERITI") devono specificare un `minWidth` sufficiente (almeno `190px`) e padding orizzontale adeguato per impedire il troncamento dei testi o il clipping dell'anello di focus al momento della selezione.
9. **Griglie Intelligenti 2D per Dati Densi (Episodi)**:
   - Mai renderizzare liste dense o estese (come decine o centinaia di episodi) su una singola riga orizzontale infinita.
   - Utilizzare un layout a griglia 2D reattivo: calcolare le colonne dinamicamente tramite `useWindowDimensions()` (es. da 2 a 6 colonne in base alla larghezza effettiva dello schermo), suddividere la lista in righe (chunking) e comporre righe orizzontali `<SpatialNavigationView direction="horizontal">` nidificate in una colonna verticale.
   - **Uniformazione Batching a 20 Episodi**: Raggruppare sempre gli episodi in scaglioni uniformi da 20 (`chunkEpisodes(..., 20)`), garantendo corrispondenza 1:1 con i tetti di paginazione delle API dei metadati e ottimale divisione in righe e colonne.
10. **Card Episodi 16:9, Showcase Dinamico & Fallback Copertina**:
    - **Griglia Episodi con Anteprima 16:9**: Ogni card episodio nella griglia deve renderizzare un'anteprima 16:9 (`thumbnail` da Kitsu o AnimeWorld). Se la miniatura specifica della puntata è assente, applicare sempre il fallback sulla copertina o banner della serie (`backdropUrl || posterUrl`), evitando riquadri grigi o box vuoti.
    - **Showcase Dinamico al Focus nel Pannello Sinistro**: Al focus D-Pad su una card episodio a destra, il pannello sinistro sostituisce dinamicamente la panoramica con l'ingrandimento della copertina dell'episodio, il titolo canonico **su singola riga completa senza troncamenti** (`numberOfLines={1}`, `adjustsFontSizeToFit`, `minimumFontScale={0.4}` e scaglioni font-size dinamici) e la descrizione/sinossi completa non interrotta (senza clamp di righe, scrollabile nel pannello).
    - **Persistenza Azioni Rapide per Navigazione LRUD**: La barra delle azioni rapide (`actionButtonsRow`) a sinistra deve rimanere costantemente montata e raggiungibile premendo D-Pad `LEFT` dalla griglia episodi; quando riceve il focus, ripristina la panoramica generale dell'anime (`setFocusedEpisode(null)`).
11. **Auto-Hide & OSD TV**:
    - I controlli a schermo (OSD nel video player) devono nascondersi automaticamente dopo un breve timeout di inattività (es. 4 secondi) e riapparire alla prima interazione D-Pad.
12. **Drawer Episodi nel Player con Inspector Superiore**:
    - Nel cassetto episodi del player, posizionare sopra il carosello orizzontale una sezione inspector (`drawerPreviewSection`) con fermo-immagine 16:9, badge, titolo e sinossi dell'episodio attualmente a fuoco o in riproduzione.
    - Le query dei metadati devono essere abilitate solo quando il cassetto è aperto (`enabled: activeOverlay === 'episodesDrawer'`) e limitate a finestre adiacenti di 20 episodi per azzerare il carico di rete durante la riproduzione del flusso video.
13. **Overlay di Errore nel Player & Ripristino Robusto ("Riprova")**:
    - L'overlay di errore deve essere racchiuso in un contenitore verticale esplicito `<SpatialNavigationView direction="vertical">` contenente la riga `<SpatialNavigationView direction="horizontal">` per garantire la corretta navigazione orizzontale D-Pad tra "Riprova", "Prova Server Alternativo" e "Torna Indietro".
    - L'azione di riprova (`handleRetry`) deve invalidare la cache di React Query (`queryClient.invalidateQueries`), azzerare le forzature di qualità (`selectedQualityUrl(null)`), smontare il componente `<Video>` durante la fase di retry (`!isRetrying`), ri-risolvere lo stream da zero e rimontare il player con `playerRetryKey` solo a risoluzione completata per prevenire crash a catena di ExoPlayer.
14. **Pulizia UI & Controlli Condizionali (Zero Elementi Fantasma)**:
    - Componenti di selezione o controlli secondari (es. il selettore del server video) devono essere renderizzati **solo ed esclusivamente se esistono alternative concrete** (`servers.length > 1`). Non lasciare elementi fantasma non operativi nell'albero di navigazione.

---

## 🎨 2. Design System con Unistyles

Il progetto utilizza **esclusivamente** `react-native-unistyles` per la gestione di stili e temi.

### Regole per lo Styling
1. **Nessun Colore Hardcoded**:
   - È vietato l'uso di codici esadecimali diretti nei componenti (`#000`, `#FFF`, `#3B82F6`). Utilizzare sempre i token:
     ```ts
     const styles = StyleSheet.create((theme) => ({
       container: {
         backgroundColor: theme.colors.background,
         padding: theme.spacing.lg,
         borderRadius: theme.radius.md,
       },
     }));
     ```
2. **Purezza del Tema OLED & Temi ad Alto Contrasto**:
   - Il tema `oled` deve rimanere **Nero Puro (#000000)** per garantire spegnimento dei pixel, zero backlight bleed e contrasto infinito su display TV OLED.
   - Il tema `light` adotta **Pure White (#FFFFFF)** per l'uso in ambienti fortemente illuminati.
   - Il tema `pikachu` offre una variante ad alto contrasto (versione Dark OLED e versione Light Vanilla) con accenti elettrici (`#FFCC00`), dettagli rosso fuoco (`#EE1515`) e focus ring a massima visibilità.
3. **Motore di Personalizzazione Dinamica & Immutabilità dei Default**:
   - Il sistema espone 6 ruoli cromatici completi: `primary` (Accento), `background` (Sfondo), `card` (Schede/Superfici), `text` (Testo), `focusRing` (Bordo Focus) e `focusCard` (Scheda Focus).
   - I valori base di fabbrica devono essere rigorosamente immutabili (`DEFAULT_OLED_COLORS` e `DEFAULT_LIGHT_COLORS` congelati con `Object.freeze`).
   - Il reset di un singolo ruolo o dell'intero tema deve ripristinare i valori predefiniti immutabili e ripulire gli override corrispondenti memorizzati in MMKV (`AppStorage`), senza mutare lo stato di memoria condiviso dei temi statici.
   - Nel selettore dei ruoli cromatici TV (`rolesRow`), distribuire i 6 riquadri in modo proporzionale (`width: '100%'`, `flex: 1`, `minWidth: 0`), mantenendo swatch e testi HEX compatti per prevenire troncamenti di testo o overflow laterale su schermi 960dp.
4. **Larghezza e Allineamento nei Contenitori Scrollabili**:
   - Nei contenitori verticali a scorrimento (es. `SettingsScreen`), applicare sempre `width: '100%'` o `alignSelf: 'stretch'` alle righe interne (`rowInner`, card wrapper) per impedire il restringimento o collasso visivo dei testi descrittivi.
5. **Tipografia TV & Iconografia Vettoriale**:
   - Usare i token `theme.typography` (`hero`, `title`, `subtitle`, `body`, `caption`) dimensionati per la visione da divano (1080p/4K TV scale).
   - Le icone vettoriali SVG personalizzate (es. `<SunMoon />`) devono definire geometrie matematicamente valide: negli archi ellittici/circolari il raggio $r$ deve rispettare la disuguaglianza $r \ge \frac{D}{2}$ (dove $D$ è la distanza cordale tra i punti) per scongiurare archi degeneri a linea zero su motori SVG nativi.

### Componenti UI TV Condivisi & Riutilizzabili (`src/components/`)
Per garantire uniformità visiva, coerenza di interazione D-Pad ed eliminare duplicazioni verbose in tutta l'applicazione:
1. **Pulsanti Interattivi TV (`<TVButton>` in `src/components/tv-button.tsx`)**:
   - Usare sempre `<TVButton>` per pulsanti d'azione, conferme, navigazione secondaria o pulsanti solo icona.
   - Incapsula internamente `<TVFocusable>` con bordo da 2px costante in idle (`borderWidth: 2, borderColor: 'transparent'`), prevenendo jitter sub-pixel al focus.
   - Imposta `focusedStyle={styles.noOuterBorderFocused}` su `<TVFocusable>` e delega lo stile di focus all'inner container per evitare doppi anelli di focus concentrici.
   - Varianti supportate: `variant="primary" | "secondary" | "danger" | "ghost"`.
   - Dimensioni supportate: `size="sm" | "md" | "lg" | "icon"`. Per bottoni con etichetta testo rispetta sempre `minWidth: 160px` (o `190px` in Hero); per bottoni solo icona (`size="icon"`) adotta dimensioni fisse compatte `52x52px` senza forzare layout rettangolari sproporzionati.
2. **Badge & Chip Semantici (`<TVBadge>` in `src/components/tv-badge.tsx`)**:
   - Usare sempre `<TVBadge>` per metadati, punteggi di gradimento, chip dei generi, stato della serie (In corso / Finito), anno di uscita e disponibilità server.
   - Varianti semantiche rigorosamente legate ai token Unistyles: `variant="default" | "primary" | "secondary" | "success" | "warning" | "error" | "subtle"`.
   - È vietato l'uso di stringhe `rgba(...)` o codici colore esadecimali hardcoded: associare sempre i token del tema (`theme.colors.success`, `theme.colors.warning`, `theme.colors.error`, `theme.colors.surfaceSubtle`, `theme.colors.border`).
   - Applica automaticamente `textTransform: 'uppercase'` e supporta un'icona opzionale con spaziatura integrata (`icon`).
3. **Stati Vuoti Standardizzati (`<TVEmptyState>` in `src/components/tv-empty-state.tsx`)**:
   - Per schermate o liste prive di dati (ricerca senza risultati, preferiti o cronologia vuoti), utilizzare `<TVEmptyState>`.
   - Espone `icon`, `title`, `subtitle`, `actionLabel` e `onAction`, integrando internamente un `<TVButton>` configurato con `autoFocus` per non intrappolare il focus D-Pad.
4. **Header di Schermata (`<ScreenHeader>` / `<TVHeader>` in `src/components/header.tsx`)**:
   - Usare `<ScreenHeader title="..." subtitle="..." size="hero" | "title" | "subtitle" />` per le intestazioni delle pagine.
   - Non introdurre timer, orologi `setInterval` o logiche di navigazione hardcoded non conformi all'interno dei componenti header.

---

## 🏛️ 3. Architettura Modulare delle Schermate & Standard di Decomposizione

Tutte le 5 schermate principali di KuroTV adottano una struttura modulare standardizzata e scalabile articolata in tre livelli gerarchici rigorosamente separati:

```
src/screens/<screen>/
├── index.tsx                # File orchestratore compatto (stato, data fetching, spatial root)
├── components/              # Sotto-componenti e sezioni isolate
│   ├── ComponentA.tsx
│   └── ComponentB.tsx
└── <screen>.styles.ts       # Foglio di stile unico Unistyles per l'intero dominio
```

### Regole Tassative di Decomposizione & Sviluppo Modulare
1. **Orchestratore Snello (`index.tsx`)**:
   - Ha l'**esclusiva responsabilità** di gestire l'orchestrazione: integrazione con React Query hooks, parametri di navigazione (`useLocalSearchParams`), stato locale principale, montaggio del wrapper radice `<TVScreen onBack={...}>` e coordinamento dei callback tra sotto-componenti.
   - **Divieto di Inflazione Monolitica**: Non inserire mai centinaia di righe di JSX in linea o logiche di rendering secondarie complesse direttamente in `index.tsx`. Se un blocco UI supera 40-50 righe di JSX o possiede un proprio sotto-albero D-Pad, estrarlo immediatamente in `components/`.
2. **Sotto-Componenti Isolati (`components/*.tsx`)**:
   - Ogni componente figlio deve risiedere in un file autonomo sotto `src/screens/<screen>/components/`.
   - Riceve i dati e le funzioni di callback tramite interfaccia TypeScript esplicita e tipizzata (`<ComponentName>Props`).
   - Gestisce internamente solo il proprio layout e la registrazione dei nodi D-Pad locali (tramite `<SpatialNavigationView>` o `<TVFocusable>`).
3. **Foglio di Stile Centralizzato Unico (`<screen>.styles.ts`)**:
   - Tutti gli stili della schermata e dei relativi sotto-componenti devono essere definiti **esclusivamente** nel file `<screen>.styles.ts` condiviso tramite `StyleSheet.create((theme) => ({ ... }))`.
   - È vietata la creazione di stili dispersi o inline `StyleSheet.create` multipli dentro i file dei sotto-componenti. Questa convenzione unificata evita la frammentazione stilistica, garantisce coerenza nei token del tema Unistyles e accelera la manutenzione del design system.
4. **Mappa dei Moduli Schermata Esistenti**:
   - `src/screens/home/`: `index.tsx` (orchestratore 287 righe), `home.styles.ts`, `components/` (`HomeHero.tsx`, `HomeCarouselRow.tsx`, `HomeContinueWatchingRow.tsx`).
   - `src/screens/detail/`: `index.tsx` (orchestratore 494 righe), `detail.styles.ts`, `helpers.ts`, `components/` (`DetailHeroPanel.tsx`, `DetailEpisodesGrid.tsx`, `DetailEpisodeCard.tsx`).
   - `src/screens/player/`: `index.tsx` (orchestratore 966 righe), `player.styles.ts`, `helpers.ts`, `components/` (`PlayerOSDControls.tsx`, `PlayerEpisodesDrawer.tsx`, `PlayerQuickControls.tsx`, `PlayerEndingModal.tsx`, `PlayerErrorOverlay.tsx`).
   - `src/screens/search/`: `index.tsx` (orchestratore 343 righe), `search.styles.ts`, `components/` (`SearchVirtualKeyboard.tsx`, `SearchResultsGrid.tsx`, `SearchSuggestions.tsx`).
   - `src/screens/settings/`: `index.tsx` (orchestratore 565 righe), `settings.styles.ts`, `color-customizer-modal.tsx`, `components/` (`AppearanceSection.tsx`, `QualitySection.tsx`, `MirrorSection.tsx`, `SearchSection.tsx`, `RetentionSection.tsx`, `StorageSection.tsx`, `UpdaterSection.tsx`).
   - `src/screens/favorites/`: `index.tsx` (orchestratore compatto per lista preferiti con `ScreenHeader` e `AnimeCard`).
   - `src/screens/history/`: `index.tsx` (orchestratore per cronologia con `ScreenHeader`, card widescreen e progressi), `helpers.ts`.
5. **Procedura per Nuove Feature & Modifiche**:
   - Se una modifica introduce un nuovo elemento UI o una nuova sezione funzionale:
     1. Creare o aggiornare il sotto-componente in `src/screens/<screen>/components/`.
     2. Aggiungere le regole di stile corrispondenti in `src/screens/<screen>/<screen>.styles.ts` usando esclusivamente i token semantici `theme.colors.*` (zero colori esadecimali o rgba non conformi).
     3. Integrare il componente in `src/screens/<screen>/index.tsx` fornendo le props necessarie.
     4. Rispettare i vincoli di navigazione spaziale (wrap in `<SpatialNavigationView>`, container verticali LRUD stabili con key dinamica).
     5. Aggiornare o estendere la suite di test contrattuale (`tests/<screen>-modular.test.ts` e `tests/theme.test.ts`) per validare exports, stili e assenza di valori hardcoded.

---

## 💾 4. Gestione Dati, Cache & Servizi

1. **Storage Nativo MMKV (`AppStorage`)**:
   - Utilizzare `src/services/storage/index.ts` per tutte le operazioni di persistenza locale (impostazioni utente, preferiti, cronologia e progressi video).
   - Non istanziare AsyncStorage o storages lenti. MMKV garantisce letture/scritture sincrone in C++ a zero latenza.
2. **Data Fetching con React Query**:
   - Tutte le chiamate di rete asincrone (catalogo AnimeWorld, dettaglio, video streaming) passano per `@tanstack/react-query`.
   - Configurare `staleTime` elevati (minimo 5 minuti per catalogo, 7 giorni per metadati statici Kitsu) per prevenire ricaricamenti continui durante la navigazione D-Pad.
   - Sfruttare le funzioni di prefetching (`prefetchAnimeDetail`, `prefetchEpisodeVideo`) al focus degli elementi.
3. **Resilienza dello Scraper & Integrità ID/Slug**:
   - Gestire sempre graceful degradation, fallback sui mirror TLD ufficiali (`.ac`, `.so`, `.tv`) e sanitizzazione robusta dell'HTML tramite Cheerio.
   - Preservare sempre lo slug dell'URL come `id` primario per garantire deep-linking e navigazione corretta verso i dettagli.
   - Non ingoiare gli errori di rete nel scraper (`return null`), ma propagare l'errore per permettere i retry automatici di React Query e la visualizzazione dello stato di errore nell'UI.
4. **Kitsu Edge API & Metadati Episodi (`src/services/kitsu/index.ts`)**:
   - **Risoluzione Deterministica a 3 Livelli**: Lookup del Kitsu Anime ID via `malId` (`/mappings?filter[externalSite]=myanimelist/anime`) $\rightarrow$ `anilistId` (`/mappings?filter[externalSite]=anilist/anime`) $\rightarrow$ fallback su ricerca per titolo sanitizzato.
   - **Tetto Invalicabile `page[limit]=20`**: Suddividere sempre le richieste episodi in blocchi massimi di 20 numeri (superare 20 genera HTTP 400).
   - **Negative Caching**: Memorizzare in MMKV gli episodi non catalogati come `{ episodeNumber: n }` per impedire cicli infiniti di ri-richiesta di rete.
   - Supporto completo per Episodio 0 (`n >= 0`) e sanitizzazione case-insensitive delle chiavi di cache.
5. **Gestione Dipendenze Expo SDK 58 & Prebuild (`expo-overview`)**:
   - Installare sempre nuovi pacchetti e librerie native con `npx expo install <package>`, mai con `npm install` diretto, garantendo versioni verificate e compatibili con Expo SDK 58 e React Native 0.88.
   - Il progetto Android Leanback è gestito tramite prebuild Expo: per qualsiasi modifica a manifest, permessi o orientamento, aggiornare `app.json` o i plugin in `plugins/` e risincronizzare tramite `npx expo prebuild --platform android --no-clean --no-install`. Non effettuare modifiche isolate a mano che verrebbero sovrascritte dai comandi di compilazione o rilascio.

---

## 🚀 5. OTA In-App Updater & Release Pipeline

1. **Architettura Updater**:
   - Servizio centralizzato in `src/services/updater/`.
   - Manifest `UpdateManifest` con `version`, `versionCode`, `apkUrl`, `releaseNotes`, `sha256`, `mandatory`, `publishedAt`.
   - Precedenza URL manifest:
     1. Personalizzato in `AppStorage` (`settings.updateManifestUrl`).
     2. Variabile d'ambiente `EXPO_PUBLIC_UPDATE_MANIFEST_URL`.
     3. Fallback predefinito `https://r2.kurotv.app/manifest.json`.
2. **Installazione Nativa Android Leanback**:
   - Download in cache tramite `expo-file-system/legacy`.
   - Invocazione dell'intent nativo Android:
     - Action: `android.intent.action.VIEW`
     - Type: `application/vnd.android.package-archive`
     - Flags: `FLAG_ACTIVITY_NEW_TASK` (0x10000000) e `FLAG_GRANT_READ_URI_PERMISSION` (0x00000001).
3. **Regola di Storage R2 (Semplicità & Zero Spreco)**:
   - Su Cloudflare R2 viene mantenuta **sempre e solo l'ultima build** (`latest.apk` e `manifest.json`).
   - Gli upload dello script di release sovrascrivono sempre questi file per azzerare i costi di archiviazione R2.
4. **Automazione Release & Integrità Dati di Compilazione (`scripts/build-release.sh`)**:
   - **Single Source of Truth (`app.json`)**:
     - `app.json` (`expo.version` e `expo.android.versionCode`) è la sorgente unica e autoritativa per versioning e metadati applicativi.
     - Tutte le compilazioni devono allineare `package.json`, `package-lock.json` e i sorgenti nativi Android direttamente da `app.json`.
   - **Sincronizzazione Nativa Obbligatoria Pre-Compilazione**:
     - Prima di invocare Gradle (`./gradlew assembleRelease`), lo script deve sincronizzare i metadati di `app.json` nel progetto nativo:
       - Se la cartella `android/` non esiste: esegue `npx expo prebuild --platform android --no-install`.
       - Se la cartella `android/` esiste già: esegue tassativamente `npx expo prebuild --platform android --no-clean --no-install` e garantisce che `versionCode` e `versionName` in `android/app/build.gradle` corrispondano fedelmente ad `app.json`.
       - Passare sempre `-PversionCode` e `-PversionName` a Gradle come salvaguardia aggiuntiva.
       - Pulire sempre gli output APK precedenti in `android/app/build/outputs/apk/release/` per evitare l'utilizzo accidentale di artefatti obsoleti.
   - **Verifica Binaria Post-Compilazione dell'APK**:
     - Dopo la generazione dell'APK e prima di qualsiasi commit, tag Git o caricamento (GitHub/R2), lo script verifica che i metadati binari (`output-metadata.json` e/o `aapt dump badging` rilevato da PATH o Android SDK `build-tools`) corrispondano rigorosamente alla versione e al `versionCode` dichiarati in `app.json`.
     - In caso di discrepanza, l'esecuzione fallisce immediatamente con errore fatale bloccando il rilascio.
   - **Scelta Versione SemVer Guidata**: Lo script offre la selezione tra:
     0. Mantenimento versione corrente da `app.json` (`vX.Y.Z`, Build N) per consentire ricompilazioni senza forzare bump incrementali.
     1. Incremento Patch (`+0.0.1`, predefinito premendo semplicemente Invio a vuoto).
     2. Incremento Minor (`+0.1.0`).
     3. Inserimento manuale di una versione valida (`x.y.z`).
   - **Idempotenza Git, Tagging & Changelog**:
     - Quando si ricompila la versione corrente (opzione 0) o si riesegue la procedura:
       - Lo script non fallisce su `git commit` se i file di metadati non presentano modifiche (working tree pulito).
       - Verifica l'esistenza del tag Git prima della creazione: se il tag esiste già e punta a HEAD viene preservato senza errori, oppure aggiornato/forzato se HEAD è avanzato.
       - `CHANGELOG.md` aggiorna la sezione della versione se già esistente senza duplicare intestazioni o accumulare righe vuote.
   - **Gestione Flessibile Release Notes**:
     - *Invio a vuoto*: aggiorna solo la testata con versione e data odierna.
     - *Tasto 'n'*: apre l'editor terminale `nano` per personalizzare o riscrivere l'intero testo delle note.
     - *Testo libero*: inserisce direttamente il testo digitato sotto la testata di versione e data.
   - **Pubblicazione Snella a Due Passaggi**:
     1. *Pubblicazione Release GitHub + commit/push* (default `Y`).
     2. *Caricamento OTA su Cloudflare R2* (default `Y`).
5. **Barre di Progresso Stream Byte-Level (`scripts/upload-r2.mjs` & `scripts/upload-github-release.mjs`)**:
   - Per upload di file voluminosi (APK), sia verso Cloudflare R2 che verso le GitHub Releases, utilizzare sempre barre di caricamento interattive in tempo reale (`[████░░░] % | MB/Totale | MB/s | ETA`) tramite `Transform` stream di Node.js e flag `--progress` su AWS CLI/Git, garantendo visibilità sull'avanzamento senza blocchi del terminale.

---

## 🧪 6. Testing & Linee Guida per il Test Runner

1. **Node.js Native Test Runner**:
   - I test unitari risiedono in `tests/*.test.ts` e `tests/e2e-requirements/*.test.ts` e vengono eseguiti con:
     ```bash
     npm test
     ```
   - L'ambiente sfrutta `scripts/register-loader.mjs` e `scripts/test-loader.mjs`.
2. **Mocks per Moduli Nativi & Navigazione Spaziale**:
   - I moduli nativi Expo, React Native e spatial navigation (`react-native-mmkv`, `expo-constants`, `expo-file-system`, `expo-intent-launcher`, `react-native`, `react-tv-space-navigation`) sono mockati in `scripts/mocks/*.mjs`.
   - Quando si introduce una nuova dipendenza nativa utilizzata dai servizi core o componenti UI, aggiungere il mock corrispondente in `scripts/mocks/` e registrarlo nel loader.
3. **Contratti Architetturali E2E & Validazione Grafo LRUD**:
   - I test in `tests/e2e-requirements/` validano l'integrità dei contratti TV (presenza del wrapper `<TVScreen>`, delega di `onBack`, configurazione focus ring e assenza di listener hardware concorrenti).
   - I contratti dei componenti UI condivisi e del design system (`ScreenHeader`, `TVBadge`, `TVButton`, `TVEmptyState`) risiedono in `tests/ui-components.test.ts`, assicurando l'assenza di stringhe colore hardcoded, il corretto box-model a 2px e la corretta adozione dei token semantici.
   - Quando si introducono nuovi nodi interattivi, pulsanti o modali (es. selettori tema, palette, tasti di azione, sezioni episodi e player drawer), aggiornare e testare il rispettivo sottoalbero di navigazione LRUD (`tests/theme.test.ts`, `tests/spatial-navigation.test.ts`, `tests/kitsu.test.ts` o `tests/player.test.ts`), verificando le sequenze di attraversamento direzionale D-Pad (Up, Down, Left, Right).
4. **Nessuna Riduzione della Qualità dei Test**:
   - Non modificare, saltare (`skip`) o indebolire i test esistenti per far passare modifiche imprecise.
   - Risolvere il problema alla radice garantendo che tutti i test passino al 100%.

---

## 📋 7. Pipeline di Verifica Pre-Conclusione

Prima di considerare completata qualsiasi modifica, l'agente deve verificare che i seguenti comandi terminino con **zero errori**:

```bash
# 1. Controllo tipi TypeScript
npm run typecheck

# 2. Linter ESLint Expo
npm run lint

# 3. Test unitari
npm test
```
